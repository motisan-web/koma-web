<?php
/**
 * ボード（プロジェクト横断の backlog ビュワー）
 * 読み取りは includes/board.php、描画と操作は assets/js/board.js、保存は api/board.php。
 * 見た目の元は mock/board-chat.html。
 */
require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/board.php';
auth_require_page();
// 本番（Xserver）には読むプロジェクトも git もないので、当面はローカル専用
if (!auth_is_local()) { http_response_code(404); exit('ボードはローカル専用です'); }

$config      = load_config();
$currentUser = get_koma_user();
$scan        = board_scan();
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>ボード — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
    <link rel="stylesheet" href="/assets/css/board.css">
</head>
<body class="board-page">
<?php include __DIR__ . '/includes/header.php'; ?>

<div class="board" id="board">
    <div class="app" id="app">
        <nav class="rail scroll-none" id="rail" aria-label="プロジェクト"></nav>
        <aside class="side" id="side"></aside>
        <section class="main" id="main"></section>
        <aside class="thread" id="thread"></aside>
        <div class="scrim" id="scrim" data-menu-close></div>
    </div>
    <div class="tip" id="tip"></div>
    <div class="ctx" id="ctx" role="menu"></div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <div class="crop" id="crop" role="dialog" aria-modal="true" aria-labelledby="crop-t">
        <div class="crop__box">
            <h3 id="crop-t">アイコンを変更</h3>
            <p id="crop-sub"></p>
            <div class="crop__view" id="crop-view"><div class="crop__drop" id="crop-drop">画像をここにドロップ<br>またはタップして選ぶ<br><small>PNG・JPEG・WebP</small></div><img id="crop-img" alt="" hidden></div>
            <label class="crop__zoom">縮小<input type="range" id="crop-zoom" min="1" max="4" step="0.01" value="1" disabled>拡大</label>
            <input type="file" id="crop-file" accept="image/png,image/jpeg,image/webp" hidden>
            <div class="crop__btns"><button type="button" id="crop-pick">別の画像</button><button type="button" class="is-danger" id="crop-del" hidden>外す</button><button type="button" id="crop-cancel">やめる</button><button type="button" class="is-primary" id="crop-ok" disabled>保存</button></div>
        </div>
    </div>
</div>

<script>
window.BOARD = <?= json_encode([
    'root'     => str_replace('/', '\\', $scan['root']),
    'projects' => $scan['projects'],
    'others'   => $scan['others'],
    'inbox'    => board_inbox_list(),
    'prefs'    => board_prefs_load(),
    'icons'    => board_icon_versions(array_column($scan['projects'], 'folder')),
], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
</script>
<script src="/assets/js/board.js"></script>
</body>
</html>
