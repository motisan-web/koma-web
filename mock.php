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

    <!-- パターンごとに別のデータ（localStorage のキーが別） -->
    <section class="panel today-panel">
        <h2 class="panel__title">A. カード・行を並べる<span class="sub mock-sub" data-total="A"></span></h2>
        <p class="mock-desc">今の形。やったことが1行ずつ下へ増え、プログレスバーはやったことごとに色分けされる（行の点と同じ色）。行を押すと入力欄に写す。</p>
        <div class="koma-grid mock-board" data-pattern="list" data-key="A" data-cards="6"></div>
    </section>

    <p class="mock-divider">ここから下は、カードをやめた別の作りの案（どれもデータは別）</p>

    <section class="panel today-panel">
        <h2 class="panel__title">B. 集中画面<span class="sub mock-sub" data-total="B"></span></h2>
        <p class="mock-desc">いま動いているコマだけを画面いっぱいに出す。今やっていることと経過を大きく、そのコマでやったことは下に矢印でつなぐ。ほかのコマは上の小さな丸だけ。</p>
        <div class="mx-view" data-view="focus" data-key="B"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">C. 1日のタイムライン<span class="sub mock-sub" data-total="C"></span></h2>
        <p class="mock-desc">コマをカードで分けず、1日を上から下へ流れる時間軸で見る。やったことは時刻つきのブロックで、長くやったものほど背が高い。コマの区切りは線で入る。入力は一番下の「いま」。</p>
        <div class="mx-view" data-view="timeline" data-key="C"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">D. チャットのように書く<span class="sub mock-sub" data-total="D"></span></h2>
        <p class="mock-desc">今やっていることを、つぶやくように送っていく。1つの吹き出しが1つの作業で、コマを完了すると区切り線が入る。吹き出しを押すと入力欄に写す。</p>
        <div class="mx-view" data-view="chat" data-key="D"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">E. 時計の円<span class="sub mock-sub" data-total="E"></span></h2>
        <p class="mock-desc">80分を1周の円で見せる。やったことは色の弧で埋まっていき、真ん中に今やっていること。終わったコマは小さな円で横に並ぶ。</p>
        <div class="mx-view" data-view="ring" data-key="E"></div>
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
        <div class="mock-area" data-ref="area"></div>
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
        </div>
    </div>
</template>

<script src="/assets/js/mock.js?v=<?= filemtime(__DIR__ . '/assets/js/mock.js') ?>"></script>
</body>
</html>
