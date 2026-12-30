const fs = require('node:fs');
const assert = require('node:assert/strict');
const source = fs.readFileSync('js/app.js', 'utf8');
const start = source.indexOf('    function buildDepositUpiLink(');
const end = source.indexOf('    window.openUpiAppIntent', start);
assert(start >= 0 && end > start);
const state = {configReady:true, amount:125.50, minDeposit:100, maxDeposit:500000,
    reqCode:'REQTEST12345', qrConfig:{direct_upi_enabled:true, upi_id:'fixture@bank', account_holder:'Test & Payee'}};
const calls = [], notices = [];
const window = {location:{assign:url=>calls.push(url)}, uiNotice:message=>notices.push(message)};
const navigator = {userAgent:'Android'};
new Function('window','navigator','depositState',source.slice(start,end))(window,navigator,state);
for (const [app,pkg] of [['phonepe','com.phonepe.app'],['gpay','com.google.android.apps.nbu.paisa.user'],['any',null]]) {
    let prevented = 0;
    const before = calls.length;
    window.handleDirectUpiClick({preventDefault(){prevented++;},currentTarget:{}},app);
    assert.equal(calls.length,before+1); assert.equal(prevented,1);
    const uri = new URL(calls.at(-1));
    assert.equal(uri.searchParams.get('pa'),'fixture@bank');
    assert.equal(uri.searchParams.get('pn'),'Test & Payee');
    assert.equal(uri.searchParams.get('am'),'125.50');
    assert.equal(uri.searchParams.get('cu'),'INR');
    assert.equal(uri.searchParams.get('tr'),'REQTEST12345');
    assert.equal(uri.searchParams.has('mc'),false);
    if(pkg) assert.equal(uri.hash,`#Intent;scheme=upi;package=${pkg};end`);
    else assert.equal(uri.protocol,'upi:');
}
const before = calls.length;
state.configReady=false; window.handleDirectUpiClick(null,'phonepe');
assert.equal(calls.length,before); assert.equal(notices.length,1);
console.log('PASS current Android PhonePe/Google Pay/chooser handlers: one launch, exact payee/amount/reference, no fabricated merchant code, unavailable settings blocked');
console.log('LIMIT: This checks website handoff behavior, not installed-app behavior or bank acceptance.');
const nodes=Object.fromEntries(['depPhonePeLink','depGPayLink','depAnyUpiLink','depDirectUpiOptions','depDirectUpiStatus'].map(id=>[id,{hidden:false,setAttribute(){},removeAttribute(){}}]));
const sync=new Function('document','window','navigator','depositState',source.slice(start,end)+'return syncDepositUpiLinks;')({getElementById:id=>nodes[id]},window,navigator,state);
sync();assert.equal(nodes.depDirectUpiOptions.hidden,true);assert.equal(nodes.depDirectUpiStatus.hidden,false);
state.configReady=true;sync();assert.equal(nodes.depDirectUpiOptions.hidden,false);assert.equal(nodes.depDirectUpiStatus.hidden,true);
const html=fs.readFileSync('index.html','utf8');
assert(!html.includes('id="depositQrCodeImg"'));assert(!html.includes('onclick="copyDepositUpi()"'));
console.log('PASS direct-only screen excludes QR/copy actions and shows unavailable status when launches are disabled');
