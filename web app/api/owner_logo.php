<?php
function ownerStoreLogo(array $file): array {
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_string($file['tmp_name'] ?? null) || !is_uploaded_file($file['tmp_name'])) {
        throw new InvalidArgumentException('Logo upload failed. Choose the file again.');
    }
    $size = filesize($file['tmp_name']);
    if ($size === false || $size < 1 || $size > 2 * 1024 * 1024) throw new InvalidArgumentException('Choose a logo smaller than 2 MB.');
    $image = @getimagesize($file['tmp_name']);
    $mime = class_exists('finfo') ? (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']) : ($image['mime'] ?? '');
    $extensions = ['image/png'=>'png','image/jpeg'=>'jpg','image/webp'=>'webp'];
    if (!$image || !isset($extensions[$mime]) || ($image['mime'] ?? '') !== $mime || $image[0] > 4096 || $image[1] > 4096) {
        throw new InvalidArgumentException('Choose a PNG, JPG or WebP image up to 4096 by 4096 pixels. SVG and executable files are not accepted.');
    }
    $directory = dirname(__DIR__) . '/assets/branding';
    if (!is_dir($directory) && !mkdir($directory, 0755)) throw new RuntimeException('Logo storage is not writable.', 503);
    $resolved = realpath($directory);
    if ($resolved === false || strcasecmp(str_replace('\\','/',$resolved), str_replace('\\','/',$directory)) !== 0) throw new RuntimeException('Logo storage must be a local application directory.', 503);
    $filename = 'logo-' . bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
    $path = $directory . '/' . $filename;
    if (!move_uploaded_file($file['tmp_name'], $path)) throw new RuntimeException('Logo upload could not be saved.', 503);
    chmod($path, 0644);
    return ['path'=>$path,'url'=>'/assets/branding/' . $filename];
}
