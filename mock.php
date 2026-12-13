<?php
/**
 * モックタブ（#T-037）
 * time-manage へ移すコマ画面を試すための画面。1コマに内容を複数入れられる（アンパッキング）。
 * 保存はこのブラウザの localStorage だけで、本物のコマ（data/sessions）には一切触れない。
 */
require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/auth.php';
auth_require_page();

$config      = load_config();
$currentUser = get_koma_user();
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>モック — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
    <link rel="stylesheet" href="/assets/css/mock.css?v=<?= filemtime(__DIR__ . '/assets/css/mock.css') ?>">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>

<main class="page-main">
    <div class="mock-note">
        <span><b>モック</b>：1コマに内容を複数入れられる版を試す画面です。保存はこのブラウザだけで、本物のコマには影響しません。</span>
        <button type="button" class="btn-secondary" id="mock-reset">全部消す</button>
    </div>

    <section class="panel today-panel">
        <h2 class="panel__title"><span id="mock-title">今日のコマ</span><span class="sub" id="mock-goal"></span></h2>
        <div class="koma-grid" id="mock-grid"></div>
    </section>
</main>

<template id="mock-card-tpl">
    <div class="koma-card mock-card">
        <div class="koma-card__header">
            <span class="koma-card__slot" data-ref="slot"></span>
            <span class="koma-card__status-badge" data-ref="badge"></span>
            <button type="button" class="koma-card__clear" data-ref="remove" title="このコマを消す" aria-label="このコマを消す">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
        </div>

        <button type="button" class="mock-fold" data-ref="fold" hidden></button>
        <ol class="mock-items" data-ref="items"></ol>
        <input type="text" class="koma-card__name-input mock-next" data-ref="next" placeholder="やることを入れて Enter で開始">

        <div class="project-field koma-card__project-field">
            <label class="project-field__prefix">#project/</label>
            <input type="text" class="koma-card__project-input" data-ref="project" placeholder="続きを入力">
        </div>

        <div class="koma-card__progress-wrap">
            <div class="koma-card__progress-bar"><div class="koma-card__progress-fill" data-ref="fill"></div></div>
            <div class="koma-card__progress-labels">
                <span class="koma-card__progress-pct" data-ref="pct">0%</span>
                <span class="koma-card__overtime-label" data-ref="over"></span>
            </div>
        </div>

        <div class="koma-card__time">
            <div>
                <div class="mock-time-label">経過</div>
                <div class="koma-card__time-elapsed" data-ref="elapsed">0:00:00</div>
            </div>
            <div style="text-align:right">
                <div class="mock-time-label">残り</div>
                <div class="koma-card__time-remaining" data-ref="remaining">1:20:00</div>
            </div>
        </div>

        <div class="koma-card__actions">
            <button type="button" class="btn btn-start" data-ref="start">開始</button>
            <button type="button" class="btn btn-pause" data-ref="pause">停止</button>
            <button type="button" class="btn btn-complete" data-ref="complete">完了</button>
            <button type="button" class="btn btn-secondary" data-ref="reopen">戻す</button>
        </div>
    </div>
</template>

<script src="/assets/js/mock.js?v=<?= filemtime(__DIR__ . '/assets/js/mock.js') ?>"></script>
</body>
</html>
