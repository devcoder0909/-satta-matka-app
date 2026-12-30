const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const {spawn, spawnSync} = require('child_process');

const source = path.resolve(__dirname, '..');
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-session-test-'));
const root = path.join(fixture, 'public');
const sessions = path.join(fixture, 'sessions');
fs.mkdirSync(path.join(root, 'api'), {recursive:true});
fs.mkdirSync(sessions);
for (const file of fs.readdirSync(path.join(source, 'api'))) {
    if (file.endsWith('.php') && !file.startsWith('config.local')) {
        fs.copyFileSync(path.join(source, 'api', file), path.join(root, 'api', file));
    }
}
const env = {...process.env, DB_TEST_SQLITE:path.join(fixture,'test.sqlite'),
    ADMIN_USER:'fixture-admin', ADMIN_PASS:'fixture-password-only',
    ADMIN_CREDENTIAL_FILE:path.join(fixture,'admin.json'),
    APP_PRIVATE_CONFIG:path.join(fixture,'no-private-config.php')};
function php(code, args=[]) {
    const result=spawnSync('php',['-d','session.save_path='+sessions,'-r',code,...args],{env,encoding:'utf8',windowsHide:true});
    if(result.status!==0) throw Error(result.stderr||result.stdout);
}
php(`$db=new PDO('sqlite:'.getenv('DB_TEST_SQLITE'));
    $db->exec('CREATE TABLE users(user_id INTEGER PRIMARY KEY,full_name TEXT,mobile TEXT,wallet_balance INTEGER,status TEXT)');
    $db->exec("INSERT INTO users VALUES(1,'Test customer','9999999999',100,'active'),(2,'Blocked customer','8888888888',0,'blocked')");`);
function seed(cookie, phone) {
    const id=cookie.split('=')[1];
    php(`session_id($argv[1]);session_start();$_SESSION['user_phone']=$argv[2];$_SESSION['app_unlock_hash']=hash('sha256','fixture-unlock');session_write_close();`,[id,phone]);
}
let server;
(async()=>{
    server=spawn('php',['-d','session.save_path='+sessions,'-S','127.0.0.1:8299','-t',root],{env,windowsHide:true,stdio:'ignore'});
    let ready=false;
    for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:8299/');ready=true;break;}catch{await new Promise(r=>setTimeout(r,100));}}
    assert(ready,'Local test server started');
    let cookie='';
    async function request(route,body) {
        const response=await fetch('http://127.0.0.1:8299/api/'+route,{
            method:body?'POST':'GET',headers:{'Content-Type':'application/json',Cookie:cookie,'X-App-Unlock':'fixture-unlock'},
            ...(body?{body:JSON.stringify(body)}:{})
        });
        for(const value of response.headers.getSetCookie()) if(value.startsWith('PHPSESSID=')) cookie=value.split(';')[0];
        const text=await response.text();
        try{return {code:response.status,data:JSON.parse(text)};}catch{throw Error('Invalid response: '+text);}
    }
    const denied=await request('setup_native_push.php',{});
    assert.equal(denied.code,403);assert.equal(denied.data.auth_required,true);
    console.log('PASS unauthenticated admin writes denied');
    const login=await request('auth.php',{action:'admin_login',username:env.ADMIN_USER,password:env.ADMIN_PASS});
    assert.equal(login.code,200);assert.equal(login.data.success,true);
    assert.equal((await request('setup_native_push.php',{})).code,200);
    console.log('PASS real admin login authorizes an admin write');
    seed(cookie,'9999999999');
    assert.equal((await request('auth.php',{action:'logout'})).code,200);
    assert.equal((await request('auth.php?action=admin_check')).data.authenticated,true);
    assert.equal((await request('auth.php?action=check_session')).data.authenticated,false);
    assert.equal((await request('setup_native_push.php',{})).code,200);
    console.log('PASS customer logout preserves admin writes but clears customer access');
    seed(cookie,'8888888888');
    const blocked=await request('auth.php?action=check_session');
    assert.equal(blocked.code,403,JSON.stringify(blocked));
    assert.equal((await request('setup_native_push.php',{})).code,200);
    console.log('PASS blocked customer check does not destroy admin session');
    seed(cookie,'7777777777');
    assert.equal((await request('auth.php?action=get_profile')).code,401);
    assert.equal((await request('setup_native_push.php',{})).code,200);
    console.log('PASS missing customer profile does not destroy admin session');
    assert.equal((await request('auth.php',{action:'admin_logout'})).code,200);
    assert.equal((await request('setup_native_push.php',{})).code,403);
    console.log('PASS admin logout still revokes admin writes');
    seed(cookie,'9999999999');
    assert.equal((await request('setup_native_push.php',{})).code,403);
    console.log('PASS customer session cannot gain admin privileges');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server?.kill());
