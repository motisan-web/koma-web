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
        <h2 class="panel__title">A. カード・行を並べる（これで行く）<span class="sub mock-sub" data-total="A"></span></h2>
        <p class="mock-desc">これで行く形。やったことが1行ずつ下へ増え、プログレスバーはやったことごとに色分けされる（行の点と同じ色）。行を押すと入力欄に写す。</p>
        <div class="koma-grid mock-board" data-pattern="list" data-key="A" data-cards="6"></div>
    </section>

    <p class="mock-divider">ここから下は、A をもとにした改善の案（どれもデータは別）</p>

    <section class="panel today-panel">
        <h2 class="panel__title">B. 同じ内容は1行にまとめる<span class="sub mock-sub" data-total="B"></span></h2>
        <p class="mock-desc">メール→設計→メールのように行き来しても、同じ内容は1行のまま。回数（×2）と合計の分数が出る。縦に伸びにくい。</p>
        <div class="koma-grid mock-board" data-variant="group" data-key="B" data-cards="3"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">C. 行をやめて帯に書く<span class="sub mock-sub" data-total="C"></span></h2>
        <p class="mock-desc">やったことは、太くした色の帯の中に文字で入る。帯を押すと入力欄に写す。いくつやってもカードの背が変わらない。</p>
        <div class="koma-grid mock-board" data-variant="bar" data-key="C" data-cards="3"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">D. 今やっていることを大きく<span class="sub mock-sub" data-total="D"></span></h2>
        <p class="mock-desc">カードの上に今の作業を大きく出す。前にやったことは小さなチップで横に並び、押すと入力欄に写す。</p>
        <div class="koma-grid mock-board" data-variant="now" data-key="D" data-cards="3"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">E. 完了したコマは上の棚へ<span class="sub mock-sub" data-total="E"></span></h2>
        <p class="mock-desc">完了するとカードが消え、上に1行（主な内容・色の帯・時間）で残る。押すと中身が開く。入力欄の下には最近やったことが並び、押すとすぐ始まる。</p>
        <div class="koma-grid mock-board" data-variant="shelf" data-key="E" data-cards="3"></div>
    </section>

    <section class="panel today-panel">
        <h2 class="panel__title">F. ボタンを減らす<span class="sub mock-sub" data-total="F"></span></h2>
        <p class="mock-desc">開始ボタンはなく、Enter で始まる。時間を押すと一時停止・再開。残りは「残り N分」だけ。プロジェクト欄は必要なときだけ開く。ボタンは「完了」だけ。</p>
        <div class="koma-grid mock-board" data-variant="calm" data-key="F" data-cards="3"></div>
    </section>
</main>

<template id="mock-card-tpl">
    <div class="koma-card mock-card">
        <div class="koma-card__header">
            <span class="koma-card__slot" data-ref="slot"></span>
            <span class="koma-card__status-badge" data-ref="badge"></span>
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
