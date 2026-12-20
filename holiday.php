<?php
/**
 * 休日タブ（#T-044）。Vault の 00-index/休日.md を読み取り専用で読み、見出しごとに項目を出す。
 * 状態は週をまたいで data/tier/holiday.json に持つ。描画と操作は assets/js/tier.js（mode: holiday）。
 */
require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/tier.php';
auth_require_page();

$config      = load_config();
$currentUser = get_koma_user();
$md          = tier_read_holiday();
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>休日 — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
    <link rel="stylesheet" href="/assets/css/tier.css?v=<?= filemtime(__DIR__ . '/assets/css/tier.css') ?>">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>

<main class="page-main tier">
<?php if (!$md['ok']): ?>
    <div class="notice notice-error"><?= htmlspecialchars($md['error']) ?></div>
<?php else: ?>
    <h1 class="tier-week">休日</h1>
    <div id="holiday-list"></div>
    <div class="notice notice-error" id="tier-error" hidden></div>
<?php endif; ?>
</main>

<?php include __DIR__ . '/includes/tier_dialogs.php'; ?>

<?php include __DIR__ . '/includes/footer.php'; ?>
<?php if ($md['ok']): ?>
<script>
window.TIER = <?= json_encode([
    'mode'  => 'holiday',
    'week'  => '休日',
    'items' => $md['items'],
    'state' => tier_state_export(tier_holiday_load()),
], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
</script>
<script src="/assets/js/tier.js?v=<?= filemtime(__DIR__ . '/assets/js/tier.js') ?>"></script>
<?php endif; ?>
</body>
</html>
