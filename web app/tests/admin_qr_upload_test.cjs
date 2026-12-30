const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict'),{spawn}=require('child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'admin-qr-upload-'));fs.mkdirSync(path.join(dir,'api'));fs.mkdirSync(path.join(dir,'assets'));
for(const name of ['admin_qr.php','support_contact.php'])fs.copyFileSync('api/'+name,path.join(dir,'api',name));
fs.writeFileSync(path.join(dir,'api/db.php'),`<?php function appConfig($k,$d=''){return $d;}function databaseFailure($e){http_response_code(503);echo json_encode(['status'=>'error']);exit;}$pdo=new PDO('sqlite:'.__DIR__.'/qr.sqlite');$pdo->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$pdo->exec('CREATE TABLE IF NOT EXISTS system_settings(setting_key TEXT PRIMARY KEY,setting_value TEXT)');`);
fs.writeFileSync(path.join(dir,'api/audit_helper.php'),`<?php function requireAdminAuth(){return 'isolated-fixture';}function logAdminAudit(...$args){}`);
fs.writeFileSync(path.join(dir,'api/config.php'),'<?php // Isolated fixture; appConfig is defined in db.php.');
// A bundled image exists, but must never become an implicit payment destination.
fs.writeFileSync(path.join(dir,'assets/payment_qr.jpg'),'old bundled placeholder');
const child=spawn('php',['-S','127.0.0.1:8306','-t',dir],{stdio:'ignore',windowsHide:true});
const endpoint='http://127.0.0.1:8306/api/admin_qr.php',delay=ms=>new Promise(r=>setTimeout(r,ms));
async function upload(bytes,name='qr.png'){
 const body=new FormData();body.set('qr_image',new Blob([bytes],{type:'image/png'}),name);body.set('upi_id','admin@bank');
 const response=await fetch(endpoint,{method:'POST',body});const text=await response.text();let json;try{json=JSON.parse(text)}catch{throw Error(text)}return {response,body:json};
}
(async()=>{
 let response;for(let i=0;i<40;i++){try{response=await fetch(endpoint);break;}catch{await delay(100);}}assert(response);
 const initialText=await response.text();let initial;try{initial=JSON.parse(initialText)}catch{throw Error(initialText)}assert.equal(initial.data.qr_url,'');assert.equal(initial.data.upi_id,'');assert.match(response.headers.get('cache-control'),/no-store/);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64');
 assert.equal(initial.data.direct_upi_enabled,false);
 assert.equal(initial.data.merchant_code,'');
 const setCode=async value=>fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({merchant_code:value})});
 assert.equal((await(await setCode('0742')).json()).data.merchant_code,'0742');
 for(const value of ['0000','123','12345',742,[],null])assert.equal((await setCode(value)).status,422);
 assert.equal((await(await fetch(endpoint)).json()).data.merchant_code,'0742');
 assert.equal((await(await setCode('')).json()).data.merchant_code,'');
 const setDirect=async value=>fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({direct_upi_enabled:value})});
 assert.equal((await(await setDirect(true)).json()).data.direct_upi_enabled,true);
 assert.equal((await(await fetch(endpoint)).json()).data.direct_upi_enabled,true);
 assert.equal((await setDirect('true')).status,422);
 assert.equal((await(await fetch(endpoint)).json()).data.direct_upi_enabled,true);
 assert.equal((await(await setDirect('0')).json()).data.direct_upi_enabled,false);
 const first=await upload(png);assert.equal(first.response.status,200);assert.match(first.body.data.qr_url,/^assets\/payment_qr_[a-f0-9]+\.png$/);assert.equal(first.body.data.upi_id,'admin@bank');
 assert.deepEqual(fs.readFileSync(path.join(dir,first.body.data.qr_url)),png);
 const second=await upload(png);assert.equal(second.response.status,200);assert.notEqual(second.body.data.qr_url,first.body.data.qr_url);assert.notEqual(second.body.data.revision,first.body.data.revision);
 const current=await(await fetch(endpoint)).json();assert.equal(current.data.qr_url,second.body.data.qr_url);
 const invalid=await upload(Buffer.from('not an image'));assert.equal(invalid.response.status,400);
 assert.equal((await(await fetch(endpoint)).json()).data.qr_url,second.body.data.qr_url);
 console.log('PASS actual multipart uploads persist only admin QR; replacement uses new file/revision; no bundled fallback; invalid upload preserves saved configuration');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill());
