<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once 'db.php';
require_once 'audit_helper.php';

$jsonAnnouncements = __DIR__ . '/announcements_db.json';


// -------------------------------------------------------------------------
// GET: Fetch Active Announcements
// -------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $announcements = null;

    if ($pdo) {
        try {
            $stmt = $pdo->query("SELECT id, title, message, created_by, status, created_at FROM announcements WHERE status = 'ACTIVE' ORDER BY created_at DESC LIMIT 50");
            $announcements = $stmt->fetchAll();
        } catch (\PDOException $e) {
            databaseFailure($e);
        }
    }

    if (!$pdo && file_exists($jsonAnnouncements)) {
        $data = json_decode(file_get_contents($jsonAnnouncements), true);
        if (is_array($data)) {
            $announcements = array_filter($data, function($item) {
                return ($item['status'] ?? 'ACTIVE') === 'ACTIVE';
            });
            $announcements = array_values($announcements);
        }
    }

    echo json_encode([
        "status" => "success",
        "announcements" => $announcements ?? []
    ]);
    exit;
}

// -------------------------------------------------------------------------
// POST: Admin Actions (broadcast / delete)
// -------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Allow: GET, POST, OPTIONS'); http_response_code(405); echo json_encode(['status'=>'error','message'=>'Method not allowed.']); exit; }
$adminUser = requireAdminAuth();

$raw = file_get_contents('php://input');
$input = json_decode($raw, true);
if (!$input) {
    $input = $_POST;
}

$action = $input['action'] ?? 'broadcast';
if (!is_string($action)) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Invalid announcement action.']); exit; }

if ($action === 'broadcast' || $action === 'create') {
    foreach (['title','message'] as $key) if (!is_string($input[$key] ?? '')) { http_response_code(422); echo json_encode(['status'=>'error','message'=>'Title and message must be text.']); exit; }
    $title = strip_tags(trim((string)($input['title'] ?? '')));
    $message = strip_tags(trim((string)($input['message'] ?? '')));

    if (empty($title) || empty($message)) {
        http_response_code(400);
        echo json_encode([
            "status" => "error",
            "message" => "Title and message body are both required."
        ]);
        exit;
    }

    if (mb_strlen($title) > 200 || mb_strlen($message) > 10000) {
        http_response_code(400);
        echo json_encode([
            "status" => "error",
            "message" => "Use a title up to 200 characters and message up to 10,000 characters."
        ]);
        exit;
    }

    $createdAt = date('Y-m-d H:i:s');
    $newId = null;

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO announcements (title, message, created_by, status, created_at) VALUES (?, ?, ?, 'ACTIVE', ?)");
            $stmt->execute([$title, $message, $adminUser, $createdAt]);
            $newId = (int)$pdo->lastInsertId();
        } catch (\PDOException $e) {
            databaseFailure($e);
        }
    }

    if (!$newId) {
        $newId = (int)(time() . rand(10, 99));
    }

    $announcementItem = [
        "id" => $newId,
        "title" => $title,
        "message" => $message,
        "created_by" => $adminUser,
        "status" => "ACTIVE",
        "created_at" => $createdAt
    ];

    if (!$pdo) {
    $items = file_exists($jsonAnnouncements) ? json_decode(file_get_contents($jsonAnnouncements), true) : [];
    if (!is_array($items)) $items = [];
    array_unshift($items, $announcementItem);
    if (count($items) > 100) $items = array_slice($items, 0, 100);
    @file_put_contents($jsonAnnouncements, json_encode($items, JSON_PRETTY_PRINT), LOCK_EX);

    }
    // Log admin audit
    logAdminAudit($pdo, $adminUser, 'BROADCAST_ANNOUNCEMENT', 'announcements', json_encode([
        'id' => $newId,
        'title' => $title
    ]));

    echo json_encode([
        "status" => "success",
        "message" => "Announcement published.",
        "announcement" => $announcementItem
    ]);
    exit;
} elseif ($action === 'delete') {
    $targetId = $input['id'] ?? null;
    if ((!is_string($targetId) && !is_int($targetId)) || !filter_var($targetId, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1]])) {
        http_response_code(400);
        echo json_encode(["status" => "error", "message" => "Announcement ID is required."]);
        exit;
    }

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("UPDATE announcements SET status = 'ARCHIVED' WHERE id = ?");
            $stmt->execute([$targetId]);
        } catch (\PDOException $e) { databaseFailure($e); }
    }

    if (!$pdo && file_exists($jsonAnnouncements)) {
        $items = json_decode(file_get_contents($jsonAnnouncements), true) ?: [];
        foreach ($items as &$it) {
            if ($it['id'] == $targetId) {
                $it['status'] = 'ARCHIVED';
            }
        }
        @file_put_contents($jsonAnnouncements, json_encode($items, JSON_PRETTY_PRINT), LOCK_EX);
    }

    logAdminAudit($pdo, $adminUser, 'DELETE_ANNOUNCEMENT', 'announcements', (string)$targetId);

    echo json_encode([
        "status" => "success",
        "message" => "Announcement removed successfully."
    ]);
    exit;
} else {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Unknown action '$action'."]);
    exit;
}
