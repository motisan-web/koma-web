<?php
/**
 * ステージウィジェットのデバッグページ（#T-016）。
 * 本物と同じ描画（assets/js/stage.js の StageWidget）に、サンプルの週のデータを渡して見た目を確かめる。
 * データは保存しない。ヘッダーには出さず、設定ページの末尾からリンクする。
 */
require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/koma_stats.php';
require_once __DIR__ . '/includes/auth.php';
auth_require_page();

$config      = load_config();
$currentUser = get_koma_user();
$tz          = new DateTimeZone('Asia/Tokyo');
$today       = (new DateTime('now', $tz))->format('Y-m-d');
$weekStart   = koma_week_start($today);
$dowNames    = ['日', '月', '火', '水', '木', '金', '土'];
$offDays     = koma_week_off_days($config['week_off_days'] ?? null);
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>ステージのデバッグ — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
    <style>
        .sd-layout { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 24px; align-items: start; }
        @media (max-width: 700px) { .sd-layout { grid-template-columns: minmax(0, 1fr); } }
        .sd-ctl label { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 13px; color: var(--text-muted); }
        .sd-ctl label > span { min-width: 8em; }
        .sd-ctl input[type=number], .sd-ctl select { background: var(--bg-input); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 4px 6px; width: 6em; }
        .sd-ctl input[type=range] { flex: 1; min-width: 0; }
        .sd-offs { display: flex; gap: 4px; flex-wrap: wrap; }
        .sd-offs label { margin: 0; gap: 3px; padding: 3px 8px; border: 1px solid var(--border); border-radius: 999px; }
        .sd-ctl .btn-secondary { font-size: 13px; margin: 0 6px 6px 0; }
    </style>
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>

<main class="page-main" style="max-width:760px;">
    <h1 class="page-title">ステージのデバッグ</h1>
    <p style="font-size:12px;color:var(--text-muted);line-height:1.7;margin-bottom:14px;">
        サンプルの週のデータで、トップのステージウィジェットと同じ描画を確かめるページです（データは保存しません）。
        <a href="/settings.php" style="color:var(--accent);">設定に戻る</a>
    </p>

    <div class="sd-layout" id="sd" data-week-start="<?= htmlspecialchars($weekStart) ?>" data-off-days="<?= htmlspecialchars(json_encode($offDays)) ?>">
        <section class="panel stage-panel" id="stage-panel" aria-label="今週のステージ"></section>

        <div class="card sd-ctl">
            <label><span>ステージ番号</span><input type="number" id="sd-stage" min="1" max="999" value="7"></label>
            <label><span>1日の目標（コマ）</span><input type="number" id="sd-goal" min="1" max="24" value="6"></label>
            <div style="font-size:13px;color:var(--text-muted);margin-bottom:6px;">休みの曜日（今週の日付で作ります）</div>
            <div class="sd-offs" id="sd-offs" style="margin-bottom:12px;">
                <?php foreach ($dowNames as $i => $name): ?>
                    <label><input type="checkbox" value="<?= $i ?>"<?= in_array($i, $offDays, true) ? ' checked' : '' ?>><?= $name ?></label>
                <?php endforeach; ?>
            </div>
            <label><span>今日は</span><select id="sd-today" style="width:auto;"></select></label>
            <label><span>今日のコマ数</span><input type="range" id="sd-koma" min="0" max="12" step="0.5" value="3.5"><output id="sd-koma-o">3.5</output></label>
            <label><span>過去の稼働日</span>
                <select id="sd-past" style="width:auto;">
                    <option value="all">すべて達成</option>
                    <option value="miss">1日だけ未達</option>
                    <option value="none">すべて未達</option>
                </select></label>
            <div style="margin-top:6px;">
                <button type="button" class="btn-secondary" id="sd-clear">ステージクリアにする</button>
                <button type="button" class="btn-secondary" id="sd-reset">初期値に戻す</button>
            </div>
        </div>
    </div>
</main>

<?php include __DIR__ . '/includes/footer.php'; ?>
<script src="/assets/js/stage.js"></script>
<script src="/assets/js/stage-debug.js"></script>
</body>
</html>
