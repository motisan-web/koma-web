<?php
/**
 * Tier（今週の Tier。#T-021）
 * Vault の 00-index/作業日.md を読み取り専用で読み、未完了を上から6個出す。状態は data/tier/<週の始まり>.json。
 * 描画と操作は assets/js/tier.js、保存は api/tier.php。
 */
require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/tier.php';
auth_require_page();

$config      = load_config();
$currentUser = get_koma_user();
$md          = tier_read_md();
$state       = $md['ok'] ? tier_state_load($md['start']) : null;
$fmt         = fn(string $d) => substr($d, 5, 2) . '-' . substr($d, 8, 2);
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Tier — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
    <link rel="stylesheet" href="/assets/css/tier.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>

<main class="page-main tier">
<?php if (!$md['ok']): ?>
    <div class="notice notice-error"><?= htmlspecialchars($md['error']) ?>（Vault の場所は設定ファイルの <code>tier_vault_dir</code>）</div>
<?php else: ?>
    <div class="tier-usage">
        <div class="tier-usage__row">
            <span class="tier-usage__label">Claude</span>
            <div class="tier-bar" id="usage-bar" role="progressbar" aria-label="Claude の週間使用量" aria-valuemin="0" aria-valuemax="100"><i id="usage-fill"></i></div>
            <span><input id="usage-input" class="num" type="number" min="0" max="100" inputmode="numeric" aria-label="使用量（%）"><span class="tier-usage__pct">%</span></span>
        </div>
        <div class="tier-usage__log"><span id="usage-meta"></span><svg id="usage-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"></svg></div>
    </div>

    <h1 class="tier-week"><?= htmlspecialchars($md['week']) ?><small class="num"><?= $fmt($md['start']) ?>〜<?= $fmt($md['end']) ?></small></h1>

    <div class="tier-prog" id="prog">
        <div class="tier-prog__bar" id="prog-bar" role="progressbar" aria-label="今週の Tier の達成率" aria-valuemin="0" aria-valuemax="100"><div class="tier-prog__fill" id="prog-fill"></div></div>
        <div class="tier-prog__meta"><span id="prog-count" class="num"></span><span class="tier-prog__pct num" id="prog-pct"></span></div>
    </div>

    <ul class="tier-tasks" id="tier-list"></ul>

    <div class="tier-more" id="spare-wrap"><button type="button" id="spare-toggle" aria-expanded="false">余力があれば</button></div>
    <ul class="tier-tasks" id="spare-list" hidden></ul>

    <div class="tier-btns tier-btns--ring" id="ring"></div>
    <div class="tier-btns" id="image"></div>

    <div class="notice notice-error" id="tier-error" hidden></div>
<?php endif; ?>
</main>

<dialog id="memo-dialog" class="tier-dialog">
    <form method="dialog">
        <h2 id="memo-title"></h2>
        <textarea id="memo-text" aria-label="メモ" maxlength="<?= TIER_MEMO_MAX ?>"></textarea>
        <div class="tier-dialog__row">
            <button value="cancel">閉じる</button>
            <button class="is-primary" value="save">保存</button>
        </div>
    </form>
</dialog>

<dialog id="confirm-dialog" class="tier-dialog tier-confirm" aria-labelledby="confirm-title">
    <form method="dialog">
        <div class="tier-confirm__icon" id="confirm-icon"></div>
        <h2 id="confirm-title"></h2>
        <p id="confirm-text"></p>
        <div class="tier-dialog__row">
            <button value="cancel" autofocus>やめる</button>
            <button class="is-danger" value="ok">取り消す</button>
        </div>
    </form>
</dialog>

<canvas id="fx-canvas" class="tier-fx"></canvas>

<?php include __DIR__ . '/includes/footer.php'; ?>
<?php if ($md['ok']): ?>
<script>
window.TIER = <?= json_encode([
    'week'  => $md['week'],
    'start' => $md['start'],
    'items' => $md['items'],
    'state' => tier_state_export($state),
    'usagePast' => tier_usage_past($md['start']),
    'usageDays' => TIER_USAGE_DAYS,
    'limit' => TIER_LIMIT,
    'ringMax' => TIER_RING_MAX,
], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
</script>
<script src="/assets/js/tier.js"></script>
<?php endif; ?>
</body>
</html>
