<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
session_name('lpelia_admin');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

function respond(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function body(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '', true);
    if (!is_array($data)) respond(400, ['success' => false, 'message' => 'Requête JSON invalide.']);
    return $data;
}
function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $configFile = __DIR__ . '/config.php';
    if (!is_file($configFile)) respond(503, ['success' => false, 'message' => 'Configuration serveur manquante.']);
    $config = require $configFile;
    try {
        $pdo = new PDO(
            'mysql:host=' . $config['db_host'] . ';dbname=' . $config['db_name'] . ';charset=utf8mb4',
            $config['db_user'],
            $config['db_pass'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    } catch (Throwable $e) {
        error_log('LPELIA DB connection failed: ' . $e->getMessage());
        respond(503, ['success' => false, 'message' => 'Connexion à la base de données impossible.']);
    }
    return $pdo;
}
function requireAdmin(): void {
    if (empty($_SESSION['lpelia_admin'])) respond(401, ['success' => false, 'message' => 'Authentification administrateur requise.']);
}
function cleanString(array $data, string $key, int $max, bool $required = true): string {
    $value = trim((string)($data[$key] ?? ''));
    if ($required && $value === '') respond(422, ['success' => false, 'message' => 'Le champ ' . $key . ' est obligatoire.']);
    if (mb_strlen($value) > $max) respond(422, ['success' => false, 'message' => 'Le champ ' . $key . ' est trop long.']);
    return $value;
}
function groups(): array {
    return [
        '1BT' => ['G1', 'G2', 'G3', 'G4'],
        '2BT' => ['G1', 'G2', 'G3'],
        '3BT' => ['G1', 'G2'],
        '1BTS' => ['Groupe 1'],
        '2BTS' => ['Groupe 1'],
    ];
}
function createParticipant(array $data, bool $byAdmin): array {
    $name = cleanString($data, 'fullName', 120);
    $email = strtolower(cleanString($data, 'email', 160));
    $phone = cleanString($data, 'phone', 30);
    $class = cleanString($data, 'studentClass', 10);
    $group = cleanString($data, 'studentGroup', 20);
    $equipment = cleanString($data, 'equipment', 160, false);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) respond(422, ['success' => false, 'message' => 'Adresse e-mail invalide.']);
    $validGroups = groups();
    if (!isset($validGroups[$class]) || !in_array($group, $validGroups[$class], true)) {
        respond(422, ['success' => false, 'message' => 'Classe ou groupe invalide.']);
    }

    $pdo = db();
    try {
        $pdo->beginTransaction();
        $lock = $pdo->prepare('SELECT capacity FROM competition_classes WHERE class_name = ? FOR UPDATE');
        $lock->execute([$class]);
        $classRow = $lock->fetch();
        if (!$classRow) {
            $pdo->rollBack();
            respond(422, ['success' => false, 'message' => 'Classe inconnue.']);
        }
        $duplicate = $pdo->prepare("SELECT id FROM participants WHERE LOWER(email) = ? OR REPLACE(phone, ' ', '') = REPLACE(?, ' ', '') LIMIT 1");
        $duplicate->execute([$email, $phone]);
        if ($duplicate->fetch()) {
            $pdo->rollBack();
            respond(409, ['success' => false, 'message' => 'Une inscription existe déjà avec cette adresse e-mail ou ce numéro.']);
        }
        $count = $pdo->prepare('SELECT COUNT(*) FROM participants WHERE student_class = ?');
        $count->execute([$class]);
        if ((int)$count->fetchColumn() >= (int)$classRow['capacity']) {
            $pdo->rollBack();
            respond(409, ['success' => false, 'message' => 'Cette classe a atteint sa limite de participants.']);
        }
        $reference = 'LP-' . strtoupper(bin2hex(random_bytes(4)));
        $insert = $pdo->prepare(
            'INSERT INTO participants (reference_code, full_name, email, phone, student_class, student_group, equipment, added_by_admin)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([$reference, $name, $email, $phone, $class, $group, $equipment ?: null, $byAdmin ? 1 : 0]);
        $id = (int)$pdo->lastInsertId();
        $pdo->commit();
        return [
            'id' => $reference,
            'fullName' => $name,
            'email' => $email,
            'phone' => $phone,
            'studentClass' => $class,
            'studentGroup' => $group,
            'equipment' => $equipment,
            'createdAt' => date(DATE_ATOM),
            'addedByAdmin' => $byAdmin,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('LPELIA participant create failed: ' . $e->getMessage());
        respond(500, ['success' => false, 'message' => 'Impossible d’enregistrer le participant.']);
    }
}

$action = (string)($_GET['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($action === 'availability' && $method === 'GET') {
        $stmt = db()->query(
            'SELECT c.class_name AS studentClass, c.capacity, COUNT(p.id) AS registered
             FROM competition_classes c LEFT JOIN participants p ON p.student_class = c.class_name
             GROUP BY c.class_name, c.capacity ORDER BY c.class_name'
        );
        respond(200, ['success' => true, 'classes' => $stmt->fetchAll()]);
    }

    if ($action === 'register' && $method === 'POST') {
        $participant = createParticipant(body(), false);
        respond(201, ['success' => true, 'participant' => $participant]);
    }

    if ($action === 'admin-login' && $method === 'POST') {
        $data = body();
        $password = (string)($data['password'] ?? '');
        $configFile = __DIR__ . '/config.php';
        if (!is_file($configFile)) respond(503, ['success' => false, 'message' => 'Configuration serveur manquante.']);
        $config = require $configFile;
        $hash = (string)($config['admin_password_hash'] ?? '');
        if ($password === '' || $hash === '' || !password_verify($password, $hash)) {
            usleep(250000);
            respond(401, ['success' => false, 'message' => 'Mot de passe administrateur incorrect.']);
        }
        session_regenerate_id(true);
        $_SESSION['lpelia_admin'] = true;
        respond(200, ['success' => true]);
    }

    if ($action === 'admin-logout' && $method === 'POST') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], '', $params['secure'], $params['httponly']);
        }
        session_destroy();
        respond(200, ['success' => true]);
    }

    if ($action === 'participants' && $method === 'GET') {
        requireAdmin();
        $stmt = db()->query(
            'SELECT reference_code AS id, full_name AS fullName, email, phone,
                    student_class AS studentClass, student_group AS studentGroup,
                    COALESCE(equipment, "") AS equipment, created_at AS createdAt,
                    added_by_admin AS addedByAdmin
             FROM participants ORDER BY created_at DESC, id DESC'
        );
        respond(200, ['success' => true, 'participants' => $stmt->fetchAll()]);
    }

    if ($action === 'admin-add' && $method === 'POST') {
        requireAdmin();
        $participant = createParticipant(body(), true);
        respond(201, ['success' => true, 'participant' => $participant]);
    }

    if ($action === 'admin-delete' && $method === 'POST') {
        requireAdmin();
        $data = body();
        $reference = cleanString($data, 'id', 24);
        $stmt = db()->prepare('DELETE FROM participants WHERE reference_code = ?');
        $stmt->execute([$reference]);
        if ($stmt->rowCount() === 0) respond(404, ['success' => false, 'message' => 'Participant introuvable.']);
        respond(200, ['success' => true]);
    }

    respond(404, ['success' => false, 'message' => 'Action inconnue.']);
} catch (Throwable $e) {
    error_log('LPELIA API error: ' . $e->getMessage());
    respond(500, ['success' => false, 'message' => 'Erreur interne du serveur.']);
}
