const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),assert=require('assert/strict');
const {spawn}=require('child_process');const root=path.resolve(__dirname,'..');
const js=fs.readFileSync(path.join(root,'admin/js/admin.js'),'utf8');
const html=fs.readFileSync(path.join(root,'admin/index.html'),'utf8');
const start=html.indexOf('<section class="admin-card-section admin-tab-page" id="markets">');
assert(start>=0);const section=html.slice(start,html.indexOf('</section>',start)+10).replace('admin-tab-page"','admin-tab-page active"');
const functions=js.slice(js.indexOf('    window.filterMarketSection ='),js.indexOf('    window.fetchAdminMarketsFromBackend ='));
const escape=js.slice(0,js.indexOf('/*'));
const fixtures=[['1','KALYAN','Day'],['2','KALYAN NIGHT','Night'],['3','SRIDEVI','Day'],['4','MILAN NIGHT','Night']].map(([id,name,category])=>({id,name,category,openTime:'01:00 PM',closeTime:'02:00 PM',status:'Running',result:'***-**-***'}));
const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/'){
        res.setHeader('Content-Type','text/html');res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/admin/css/admin.css"><body class="admin-app"><main>${section}</main>
            <script>${escape}let adminState={markets:${JSON.stringify(fixtures)}};let currentMarketCategory='ALL',currentAdminMarketSearch='';function getTodayYYYYMMDD(){return '2026-10-25'}function formatDisplayDate(date){return date}${functions}renderAdminMarkets();window.refreshFixture=()=>{adminState.markets.push({...adminState.markets[0],id:'5',name:'KALYAN MORNING'});renderAdminMarkets();};</script><script src="/admin/js/responsive.js"></script>`);return;
    }
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;res.end();return;}
    res.setHeader('Content-Type',file.endsWith('.css')?'text/css':'application/javascript');fs.createReadStream(file).pipe(res);
});
let edge,ws;const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
    await new Promise(r=>server.listen(8302,'127.0.0.1',r));
    edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-port=9302','--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'market-search-')),'about:blank'],{windowsHide:true,stdio:'ignore'});
    let tabs;for(let i=0;i<60;i++){try{tabs=await(await fetch('http://127.0.0.1:9302/json')).json();break;}catch{await delay(100);}}assert(tabs);
    ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
    let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result);}};
    const send=(method,params={})=>new Promise((resolve,reject)=>{const next=++id;pending.set(next,{resolve,reject});ws.send(JSON.stringify({id:next,method,params}));});
    const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
    await send('Page.enable');
    for(const width of [390,1280]){
        await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<600});
        await send('Page.navigate',{url:'http://127.0.0.1:8302/'});await delay(250);
        const search=async value=>evaluate(`(()=>{const input=document.getElementById('adminMarketSearchInput');input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
        await search('  kaLYAN  ');
        assert.equal(await evaluate("document.getElementById('countAllMarkets').textContent"),'2');
        assert.equal(await evaluate("document.querySelector('#adminDayMarketsTableBody').textContent.includes('SRIDEVI')"),false);
        await evaluate("document.getElementById('filterTabNight').click()");
        assert.equal(await evaluate("getComputedStyle(document.getElementById('adminDayMarketsContainer')).display"),'none');
        assert.notEqual(await evaluate("getComputedStyle(document.getElementById('adminNightMarketsContainer')).display"),'none');
        await search('KALYAN   NIGHT');assert.equal(await evaluate("document.getElementById('countAllMarkets').textContent"),'1');
        await search('no matching market');assert.match(await evaluate("document.getElementById('adminMarketSearchStatus').textContent"),/No markets match/);
        await search('');assert.equal(await evaluate("document.getElementById('countAllMarkets').textContent"),'4');
        await evaluate("document.getElementById('filterTabAll').click()");await search('kalyan');await evaluate('window.refreshFixture()');
        assert.equal(await evaluate("document.getElementById('countAllMarkets').textContent"),'3');
        assert.equal(await evaluate("document.querySelector('#adminDayMarketsTableBody').textContent.includes('SRIDEVI')"),false);
        if(width===390){const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'scratch/admin-market-search-fixed.png'),Buffer.from(shot.data,'base64'));}
        console.log('PASS '+width+'px: name matching, case/space normalization, Day/Night tabs, no-results, clear and refresh preservation');
    }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{ws?.close();edge?.kill();server.closeAllConnections();server.close();});
