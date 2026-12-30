const fs=require('fs'),assert=require('assert/strict');
const source=fs.readFileSync(require('path').join(__dirname,'../admin/js/admin.js'),'utf8');
const start=source.indexOf('    const browserFetch =');
const end=source.indexOf('    window.adminApiFetch = fetch;',start)+'    window.adminApiFetch = fetch;'.length;
assert(start>=0 && end>start);
const build=new Function('window','document','showAdminLoginGate',source.slice(start,end)+'\nreturn window.adminApiFetch;');
(async()=>{
    let gate=0,calls=0,options;
    const alert={style:{},textContent:''};
    const make=(status,body)=>build({fetch:async(input,init)=>{calls++;options=init;return new Response(JSON.stringify(body),{status});}},
        {getElementById:()=>alert},()=>gate++);
    const response=await make(403,{auth_required:true,message:'Access denied. Administrator privileges required.'})('/api/declare_result.php',{method:'POST',body:'{}'});
    assert.equal(gate,1);assert.equal(calls,1);assert.equal(options.method,'POST');
    assert.equal((await response.json()).auth_required,true);
    assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');
    assert.match(alert.textContent,/Sign in again/);
    console.log('PASS denied write opens sign-in gate, keeps response readable, and never replays the write');
    await make(403,{message:'Account unavailable.'})('/api/example.php');
    assert.equal(gate,1);
    console.log('PASS unrelated forbidden response does not misidentify session expiry');
    const success=await make(200,{success:true})('/api/example.php');
    assert.equal((await success.json()).success,true);assert.equal(gate,1);
    console.log('PASS successful requests remain unchanged');
})().catch(e=>{console.error(e);process.exitCode=1;});
