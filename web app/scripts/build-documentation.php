<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$root = dirname(__DIR__);
require_once $root . '/api/owner_modules.php';
require_once $root . '/api/owner_config.php';
$escape = static fn(string $text): string => htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$inline = static function(string $value) use ($escape): string {
    // Only explicit Markdown formatting is emitted; raw HTML is always escaped.
    $parts = preg_split('/(`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/', $value, -1, PREG_SPLIT_DELIM_CAPTURE);
    $html = '';
    foreach ($parts as $part) {
        if (str_starts_with($part, '`') && str_ends_with($part, '`')) $html .= '<code>' . $escape(substr($part,1,-1)) . '</code>';
        elseif (preg_match('/^\[([^\]]+)\]\(([^)]+)\)$/', $part, $match)) {
            $url = $match[2];
            $html .= preg_match('#^https://#', $url) ? '<a href="' . $escape($url) . '" rel="noreferrer">' . $escape($match[1]) . '</a>' : $escape($part);
        } elseif (str_starts_with($part, '**') && str_ends_with($part, '**')) $html .= '<strong>' . $escape(substr($part,2,-2)) . '</strong>';
        else $html .= $escape($part);
    }
    return $html;
};
$toc = [];
$markdown = static function(string $source, string $prefix) use ($inline, $escape, &$toc): string {
    $lines = preg_split('/\R/', $source);
    $html = ''; $paragraph = []; $list = null; $code = null; $table = []; $chapter = false;
    $flushParagraph = static function() use (&$paragraph, &$html, $inline): void {
        if ($paragraph) { $html .= '<p>' . $inline(implode(' ', $paragraph)) . '</p>'; $paragraph = []; }
    };
    $flushList = static function() use (&$list, &$html): void { if ($list) { $html .= '</' . $list . '>'; $list = null; } };
    $flushTable = static function() use (&$table, &$html, $inline): void {
        if (!$table) return;
        $html .= '<div class="table-scroll" tabindex="0" role="region" aria-label="Reference table"><table>';
        foreach ($table as $index=>$row) {
            if (preg_match('/^\|[ :|\-]+\|$/', trim($row))) continue;
            $cells = explode('|', trim(trim($row), '|'));
            $tag = $index === 0 ? 'th' : 'td';
            $html .= '<tr>';
            foreach ($cells as $cell) $html .= '<' . $tag . ($tag === 'th' ? ' scope="col"' : '') . '>' . $inline(trim($cell)) . '</' . $tag . '>';
            $html .= '</tr>';
        }
        $html .= '</table></div>'; $table = [];
    };
    foreach ($lines as $line) {
        if (str_starts_with($line, '```')) {
            $flushParagraph(); $flushList(); $flushTable();
            if ($code === null) $code = [];
            else { $html .= '<pre><code>' . $escape(implode("\n", $code)) . '</code></pre>'; $code = null; }
            continue;
        }
        if ($code !== null) { $code[] = $line; continue; }
        if (str_starts_with(trim($line), '|')) { $flushParagraph(); $flushList(); $table[] = $line; continue; }
        $flushTable();
        if (preg_match('/^(#{1,6}) (.+)$/', $line, $heading)) {
            $flushParagraph(); $flushList();
            if (strlen($heading[1]) === 1) continue;
            $id = $prefix . '-' . trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($heading[2])), '-');
            $level = min(6, strlen($heading[1]) + 1);
            if ($level === 3) {
                if ($chapter) $html .= '</div></details>';
                $open = $id === 'manual-4-install-on-a-shared-hosting-panel' ? ' open' : '';
                // Keep the target inside details so fragment navigation reveals the chapter.
                $html .= '<details class="chapter"' . $open . '><summary><h3>' . $inline($heading[2]) . '</h3></summary><div class="chapter-body" id="' . $id . '">';
                $chapter = true;
            } else $html .= '<h' . $level . ' id="' . $id . '">' . $inline($heading[2]) . '</h' . $level . '>';
            if ($level === 3) $toc[] = ['id'=>$id,'title'=>$heading[2]];
        } elseif (preg_match('/^\s*(?:([-*])|\d+\.) (.+)$/', $line, $item)) {
            $flushParagraph(); $type = $item[1] !== '' ? 'ul' : 'ol';
            if ($list !== $type) { $flushList(); $html .= '<' . $type . '>'; $list = $type; }
            $html .= '<li>' . $inline($item[2]) . '</li>';
        } elseif (trim($line) === '') { $flushParagraph(); $flushList(); }
        else { $flushList(); $paragraph[] = trim($line); }
    }
    $flushParagraph(); $flushList(); $flushTable();
    if ($chapter) $html .= '</div></details>';
    if ($code !== null) throw new RuntimeException('Unclosed code block in ' . $prefix);
    return $html;
};
$version = trim(file_get_contents($root . '/VERSION'));
$manual = $markdown(file_get_contents($root . '/docs/buyer-manual.md'), 'manual');
$developer = $markdown(file_get_contents($root . '/docs/developer-guide.md'), 'developer');
$modules = '';
foreach (ownerModules() as $id=>$module) {
    $modules .= '<details class="module"><summary><h3>' . $escape($module['title']) . '</h3><span>' . $escape($module['description']) . '</span></summary><div class="chapter-body" id="module-' . $escape($id) . '"><p><strong>After installation:</strong> <code>' . $escape($module['configure']) . '</code></p><ol>';
    foreach ($module['steps'] as $step) $modules .= '<li>' . $escape($step) . '</li>';
    $modules .= '</ol><p><strong>Verify:</strong> ' . $escape($module['verify']) . '</p><p><strong>Troubleshoot:</strong> ' . $escape($module['troubleshoot']) . '</p>';
    foreach ($module['sources'] ?? [] as $title=>$url) $modules .= '<p><a rel="noreferrer" href="' . $escape($url) . '">' . $escape($title) . ' (online)</a></p>';
    $modules .= '</div></details>';
}
$fields = '<div class="table-scroll" tabindex="0" role="region" aria-label="Configuration fields"><table><tr><th scope="col">Key</th><th scope="col">Admin setting</th><th scope="col">Type</th></tr>';
foreach (ownerSettingsFields() as $key=>$field) {
    $label = $key === 'BRAND_LOGO_URL' ? 'Logo file upload (managed local path)' : $field['label'];
    $fields .= '<tr><td><code>' . $escape($key) . '</code></td><td>' . $escape($label) . '</td><td>' . $escape($field['type']) . '</td></tr>';
}
$fields .= '</table></div>';
$installed = json_decode(file_get_contents($root . '/vendor/composer/installed.json'), true, 512, JSON_THROW_ON_ERROR);
$notices = "# Third-party notices\n\nPreserve bundled license files and attribution headers. This inventory is not a license grant for the application itself. Consult each dependency's included license and upstream source for its terms.\n\n";
$credits = '<div class="table-scroll" tabindex="0" role="region" aria-label="Dependencies"><table><tr><th scope="col">Dependency</th><th scope="col">Version</th><th scope="col">Declared license</th></tr>';
foreach ($installed['packages'] as $package) {
    $license = implode(', ', $package['license'] ?? []);
    $source = $package['source']['url'] ?? $package['homepage'] ?? '';
    $notices .= '- ' . $package['name'] . ' ' . $package['version'] . ' — ' . $license . '. Source: ' . $source . "\n";
    $credits .= '<tr><td>' . $escape($package['name']) . '</td><td>' . $escape($package['version']) . '</td><td>' . $escape($license) . '</td></tr>';
}
$credits .= '</table></div><p>Font Awesome Free 6.4.0: icons CC BY 4.0, fonts SIL OFL 1.1, code MIT; copyright 2023 Fonticons, Inc. Preserve its bundled attribution and license. <a href="https://fontawesome.com/license/free" rel="noreferrer">Upstream license information (online)</a>.</p>';
$notices .= "\n## Font Awesome Free 6.4.0\n\nCopyright 2023 Fonticons, Inc. Icons: CC BY 4.0; fonts: SIL OFL 1.1; code: MIT. The original attribution remains in assets/vendor/fontawesome/css/all.min.css. License information: https://fontawesome.com/license/free .\n\n## Application and other assets\n\nApplication usage and support terms are supplied separately by the seller with the purchase. No additional application license is granted by this inventory. The release excludes seller APKs, logos, payment QR files and customer uploads. The neutral owner placeholder is supplied with the application; buyers replace it using their own authorised assets.\n";
$nav = '<a href="#overview">Start here</a><details class="toc-group"><summary>Install &amp; maintain</summary>';
foreach ($toc as $entry) if (str_starts_with($entry['id'], 'manual-')) $nav .= '<a class="sub" href="#' . $entry['id'] . '">' . $escape($entry['title']) . '</a>';
$nav .= '</details><details class="toc-group"><summary>Set up modules</summary>';
foreach (ownerModules() as $id=>$module) $nav .= '<a class="sub" href="#module-' . $escape($id) . '">' . $escape($module['title']) . '</a>';
$nav .= '</details><a href="#configuration">Configuration fields</a><a href="#developer">For developers</a><a href="#credits">Credits &amp; licensing</a>';
$html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>Owner Edition — Installation &amp; Setup Handbook</title><link rel="stylesheet" href="handbook.css"></head><body><a class="skip" href="#content">Skip to handbook</a><header><a href="../START-HERE.html">Owner Edition</a><span>Source package / v' . $escape($version) . '</span></header><div class="layout"><aside aria-label="Handbook contents"><nav>' . $nav . '</nav></aside><main id="content"><details class="mobile-toc"><summary>Handbook contents</summary><nav>' . $nav . '</nav></details><section id="overview"><p class="eyebrow">Independent owner edition · v' . $escape($version) . '</p><h1>Setup handbook</h1><p class="lead">Install the application, configure your business and find help. Open only the section you need.</p><div class="callout"><strong>Start here:</strong> extract <code>Application.zip</code> if you received the outer delivery package. Upload the application contents to your dedicated HTTPS document root. Keep private configuration outside every public directory.</div><p>Works offline. Links to external providers are labelled online.</p><div class="quick"><a href="#manual-4-install-on-a-shared-hosting-panel">Install application →</a><a href="#modules">Configure modules →</a><a href="#manual-13-troubleshoot-installation-and-configuration">Resolve a problem →</a></div></section><section id="installation"><h2>Buyer installation &amp; operations</h2>' . $manual . '</section><section id="modules"><h2>Module setup guides</h2><p>Choose a module for its steps and checks. The same guides are available in your admin panel.</p>' . $modules . '</section><section id="configuration"><h2>Owner configuration reference</h2><p>Use Owner settings to edit these fields. The logo is uploaded from a file. Secrets remain masked in admin. Environment overrides take precedence over saved values; remove an intentional hosting override before expecting an admin change to take effect.</p><details class="chapter"><summary>View configuration fields</summary><div class="chapter-body">' . $fields . '</div></details></section><section id="developer"><h2>Developer reference</h2>' . $developer . '</section><section id="credits"><h2>Credits &amp; licensing</h2><p>Application usage rights, seller support contact and support duration are supplied with your purchase. This source package does not invent or replace those terms. It is not represented as marketplace approved or certified.</p><p>Bundled Composer packages retain their license files in <code>vendor/</code>. The inventory below reflects the supplied lock-file installation.</p><details class="chapter"><summary>View dependency credits</summary><div class="chapter-body">' . $credits . '</div></details></section><footer>Owner Edition v' . $escape($version) . ' · Keep this handbook with your release and backup records.</footer></main></div></body></html>';
$directory = $root . '/Documentation';
if (!is_dir($directory) && !mkdir($directory,0755)) throw new RuntimeException('Cannot create documentation directory.');
file_put_contents($directory . '/index.html', $html);
file_put_contents($root . '/THIRD-PARTY-NOTICES.md', $notices);
foreach (['buyer-manual','developer-guide'] as $file) copy($root . '/docs/' . $file . '.md', $directory . '/' . $file . '.md');
echo 'Built offline handbook v' . $version . ' with ' . count(ownerModules()) . ' module guides and ' . count(ownerSettingsFields()) . ' configuration fields.' . PHP_EOL;
