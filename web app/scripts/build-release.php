<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$root = dirname(__DIR__);
require __DIR__ . '/build-documentation.php';
$output = $root . '/dist';
if (!is_dir($output) && !mkdir($output, 0700)) throw new RuntimeException('Cannot create distribution directory.');
$archivePath = $output . '/owner-edition-' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.zip';
$archive = new PharData($archivePath);
$entries = [];
$rootFiles = ['.htaccess','index.php','index.html','router.php','manifest.json','manifest.php','sw.js','composer.json','composer.lock','START-HERE.html','README.md','CHANGELOG.md','VERSION','LICENSE-NOTES.txt','THIRD-PARTY-NOTICES.md'];
$directories = ['api','admin','css','js','setup','vendor','Documentation'];
$count = 0;
$add = static function(string $relative) use ($root, &$entries, &$count): void {
    $path = $root . '/' . $relative;
    if (!is_file($path) || is_link($path)) return;
    // New buyers must never receive seller data, credentials, uploads or app binaries.
    if (preg_match('#(^|/)(config\.local[^/]*|test_session_helper\.php|check_db\.php|database_diagnostics\.php|build-release\.php)$#i', $relative)) return;
    if (str_starts_with($relative, 'api/') && !str_ends_with($relative, '.php')) return;
    if (str_starts_with($relative, 'admin/') && !preg_match('/\.(php|html|js|css)$/i', $relative)) return;
    $entries[$relative] = $path;
    $count++;
};
foreach ($rootFiles as $file) $add($file);
foreach ($directories as $directory) {
    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root . '/' . $directory, FilesystemIterator::SKIP_DOTS));
    foreach ($iterator as $file) {
        if ($file->isLink() || !$file->isFile()) continue;
        $relative = str_replace('\\', '/', substr($file->getPathname(), strlen($root) + 1));
        $add($relative);
    }
}
$add('assets/owner-logo.svg');
$iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root . '/assets/vendor', FilesystemIterator::SKIP_DOTS));
foreach ($iterator as $file) if ($file->isFile()) $add(str_replace('\\', '/', substr($file->getPathname(), strlen($root)+1)));
foreach (['check-requirements.php','prepare-install.php','send-native-push.php','send-result-push.php','setup-native-push.php','setup-result-push.php','queue-status.php'] as $file) $add('scripts/' . $file);
$add('database/schema.sql');
foreach (['buyer-manual.md','developer-guide.md','backend-reliability-and-performance.md'] as $file) $add('docs/' . $file);
$archive->buildFromIterator(new ArrayIterator($entries));
// Use neutral offline shells; server-rendered pages apply the buyer's saved brand.
foreach (['index.html','admin/index.html'] as $template) {
    $html = file_get_contents($root . '/' . $template);
    $html = preg_replace('#CARLO\s*<span[^>]*>567</span>#i', 'Your Business', $html);
    $html = preg_replace('#(?<![a-z0-9:/._-])(?:carlo\s+567|MatkaBooking)(?![a-z0-9._-])#i', 'Your Business', $html);
    $html = str_replace(['assets/logo.jpg','>CARLO</span>','>567</span>'], ['assets/owner-logo.svg','>Your Business</span>','></span>'], $html);
    $archive->addFromString($template, $html);
}
$archive->addFromString('INSTALL.md', file_get_contents($root . '/docs/owner-installation.md'));
$archive->addFromString('OPERATIONS.md', file_get_contents($root . '/docs/backend-reliability-and-performance.md'));
$archive->addFromString('config.local.example.php', file_get_contents($root . '/config.local.example.php'));
$archive->addFromString('RELEASE.json', json_encode(['version'=>trim(file_get_contents($root . '/VERSION')),'edition'=>'independent-owner','billing'=>'none','built_at'=>gmdate(DATE_ATOM),'files'=>$count+4], JSON_PRETTY_PRINT));
echo $archivePath . PHP_EOL . 'SHA256 ' . hash_file('sha256', $archivePath) . PHP_EOL;
