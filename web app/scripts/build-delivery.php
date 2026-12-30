<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$root = dirname(__DIR__);
$candidates = glob($root . '/dist/owner-edition-*.zip');
usort($candidates, static fn(string $a, string $b): int => filemtime($b) <=> filemtime($a));
$source = $argv[1] ?? ($candidates[0] ?? '');
if (!is_file($source)) throw new RuntimeException('Build the application release first, or pass its ZIP path.');
$source = realpath($source);
$application = new PharData($source);
foreach (['RELEASE.json','START-HERE.html','Documentation/index.html','Documentation/handbook.css','LICENSE-NOTES.txt','THIRD-PARTY-NOTICES.md'] as $required) {
    if (!isset($application[$required])) throw new RuntimeException('Application ZIP lacks ' . $required . '. Rebuild it first.');
}
$release = json_decode($application['RELEASE.json']->getContent(), true, 512, JSON_THROW_ON_ERROR);
if (empty($release['version'])) throw new RuntimeException('Application ZIP needs a release version.');
$path = $root . '/dist/buyer-package-' . $release['version'] . '-' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.zip';
$delivery = new PharData($path);
// Copy documentation from the exact application archive, never from a newer workspace.
$entries = [];
foreach (new RecursiveIteratorIterator($application) as $file) {
    if (!$file->isFile()) continue;
    $name = str_replace('\\','/',substr($file->getPathname(), strlen('phar://' . $source) + 1));
    if (str_starts_with($name,'Documentation/') || in_array($name,['START-HERE.html','README.md','CHANGELOG.md','LICENSE-NOTES.txt','THIRD-PARTY-NOTICES.md','VERSION'],true)) {
        $entries[$name] = $file->getContent();
    }
}
$entries['README.txt'] = "OPEN START-HERE.html IN YOUR BROWSER BEFORE INSTALLING.\n\nDocumentation/ is a complete offline handbook.\nApplication.zip contains the uploadable source. Extract it, then upload its\ncontents to your dedicated HTTPS document root; do not upload this outer ZIP.\n\nVersion: " . $release['version'] . "\nApplication SHA256: " . hash_file('sha256',$source) . "\n\nCHECKSUMS.sha256 lists the delivered files. Compare their SHA256 hashes\nafter extraction to detect accidental corruption.\nLicense/support terms are supplied by the seller with your purchase.\n";
$entries['PACKAGE.json'] = json_encode(['version'=>$release['version'],'edition'=>$release['edition'],'billing'=>$release['billing'],'packaged_at'=>gmdate(DATE_ATOM),'application'=>['file'=>'Application.zip','sha256'=>hash_file('sha256',$source),'bytes'=>filesize($source)],'start'=>'START-HERE.html','manual'=>'Documentation/index.html'], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
ksort($entries);
$hashes = hash_file('sha256',$source) . "  Application.zip\n";
foreach ($entries as $name=>$content) {
    $delivery->addFromString($name,$content);
    $hashes .= hash('sha256',$content) . '  ' . $name . "\n";
}
$delivery->addFile($source, 'Application.zip');
$delivery->addFromString('CHECKSUMS.sha256',$hashes);
echo $path . PHP_EOL . 'SHA256 ' . hash_file('sha256',$path) . PHP_EOL;
