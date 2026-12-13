<?php
/**
 * 時間管理タブ（#T-036）
 * 別アプリ time-manage を iframe で表示する。URL は設定（config.json の time_manage_url。既定は includes/config.php）。
 * time-manage 側は frame-ancestors で *.motisan.info と koma-web.local からの埋め込みを許している。
 */
require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/auth.php';
auth_require_page();

$config      = load_config();
$currentUser = get_koma_user();
$tmUrl       = time_manage_url($config);
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>時間管理 — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
</head>
<body class="tm-page">
<?php include __DIR__ . '/includes/header.php'; ?>

<main class="page-main page-main--embed">
    <iframe class="tm-frame" src="<?= htmlspecialchars($tmUrl) ?>" title="時間管理（time-manage）" allow="clipboard-write" referrerpolicy="strict-origin-when-cross-origin"></iframe>
</main>
</body>
</html>
