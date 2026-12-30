<?php
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once dirname(__DIR__).'/vendor/autoload.php';
// Writes outside the public web directory, never prints private key material.
$target=$argv[1]??'';
if (!$target || !is_dir(dirname($target))) {fwrite(STDERR,"Usage: php scripts/setup-result-push.php /private/path/push-config.php\n");exit(1);}
$parent=realpath(dirname($target));$root=realpath(dirname(__DIR__));
$normalize=static fn($p)=>strtolower(str_replace('\\','/',$p));
if ($normalize($parent)===$normalize($root) || str_starts_with($normalize($parent),$normalize($root).'/')) {fwrite(STDERR,"Choose a path outside the public web directory.\n");exit(1);}
$keys=Minishlink\WebPush\VAPID::createVapidKeys();
$values=['VAPID_PUBLIC_KEY'=>$keys['publicKey'],'VAPID_PRIVATE_KEY'=>$keys['privateKey'],'VAPID_SUBJECT'=>$argv[2]??'https://matkabooking.online'];
$handle=fopen($target,'x');if(!$handle){fwrite(STDERR,"Config already exists or cannot be created.\n");exit(1);}
fwrite($handle,"<?php\nreturn ".var_export($values,true).";\n");fclose($handle);chmod($target,0600);
echo "Web Push keys saved to the private config file.\n";
