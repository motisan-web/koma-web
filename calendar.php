<?php
/**
 * カレンダー（休み・稼働日と日ごとの目標コマ数の登録。#T-014 / #T-025）
 * 日付をクリックすると編集欄が開き、既定 / 休み / 稼働（目標コマ数つき）を選ぶ。保存は api/timer.php の set_day_type。
 * 下の「週の目標」で、週ごとに目標を上書きできる（set_week_goal）。トップの週の状況とステージ表示がこの値を使う。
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
$offDays     = koma_week_off_days($config['week_off_days'] ?? null);
$calendar    = koma_calendar_load();
$weekGoals   = koma_week_goals_load();
$dayGoal     = koma_day_goal_default($config['day_goal'] ?? null);
$daily       = koma_daily_all();

// 表示する月（?month=YYYY-MM。不正なら今月）
$month = is_string($_GET['month'] ?? null) ? $_GET['month'] : '';
if (!preg_match('/^(\d{4})-(0[1-9]|1[0-2])$/', $month)) $month = substr($today, 0, 7);
$first     = new DateTime($month . '-01', $tz);
$daysCount = (int)$first->format('t');
$leading   = (int)$first->format('w');   // 月初の曜日 = 先頭の空きマス数
$prevMonth = (clone $first)->modify('-1 month')->format('Y-m');
$nextMonth = (clone $first)->modify('+1 month')->format('Y-m');
$dowNames  = ['日', '月', '火', '水', '木', '金', '土'];
$offNames  = implode('・', array_map(fn($d) => $dowNames[$d], $offDays)) ?: 'なし';

// この月にかかる週（日曜始まり）。週の目標の上書き欄に出す。合算はその週の7日すべて（前後の月の日も含む）で数える
$weeks = [];
$lastDay = sprintf('%s-%02d', $month, $daysCount);
for ($ws = koma_week_start($month . '-01'); $ws <= $lastDay; $ws = (new DateTime($ws, $tz))->modify('+7 days')->format('Y-m-d')) {
    $sum = 0;
    for ($i = 0; $i < 7; $i++) $sum += koma_day_goal((new DateTime($ws, $tz))->modify("+{$i} days")->format('Y-m-d'), $offDays, $calendar, $dayGoal);
    $weeks[] = ['start' => $ws, 'end' => (new DateTime($ws, $tz))->modify('+6 days')->format('Y-m-d'), 'sum' => $sum, 'override' => $weekGoals[$ws] ?? null];
}
$md = fn(string $ymd) => (int)substr($ymd, 5, 2) . '/' . (int)substr($ymd, 8, 2);
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>カレンダー — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
    <link rel="stylesheet" href="/assets/css/calendar.css">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>

<main class="page-main" style="max-width:760px;">
    <h1 class="page-title">カレンダー</h1>

    <div class="card">
        <p style="font-size:12px;color:var(--text-muted);line-height:1.7;margin-bottom:12px;">
            休みの日・稼働する日と、その日の目標コマ数を日付ごとに登録します。日付をクリックすると編集欄が開きます。
            何も登録しない日は、設定の「休みの曜日」（<?= htmlspecialchars($offNames) ?>）と作業日の目標（<?= $dayGoal ?> コマ）に従います。
            目標コマ数を入れた日は稼働日になります。週の目標はその週の日ごとの目標の合算で、下の「週の目標」で別の数字に上書きできます。
        </p>

        <div class="cal-toolbar">
            <a class="btn-secondary" href="?month=<?= $prevMonth ?>">‹ 前の月</a>
            <div class="cal-toolbar__title"><?= (int)$first->format('Y') ?>年<?= (int)$first->format('n') ?>月</div>
            <a class="btn-secondary" href="?month=<?= $nextMonth ?>">次の月 ›</a>
            <?php if ($month !== substr($today, 0, 7)): ?>
                <a class="btn-secondary" href="?month=<?= substr($today, 0, 7) ?>">今月</a>
            <?php endif; ?>
        </div>

        <div class="cal-grid" id="cal-grid" data-day-goal="<?= $dayGoal ?>">
            <?php foreach ($dowNames as $i => $n): ?>
                <div class="cal-grid__dow<?= $i === 0 ? ' is-sun' : ($i === 6 ? ' is-sat' : '') ?>"><?= $n ?></div>
            <?php endforeach; ?>
            <?php for ($i = 0; $i < $leading; $i++): ?><div class="cal-day cal-day--blank"></div><?php endfor; ?>
            <?php for ($d = 1; $d <= $daysCount; $d++):
                $date    = sprintf('%s-%02d', $month, $d);
                $dow     = ($leading + $d - 1) % 7;
                $exc     = (string)($calendar[$date] ?? '');   // '' / 'off' / 'work' / 目標コマ数（数字）
                $defOff  = in_array($dow, $offDays, true);
                $koma    = $daily[$date]['koma'] ?? 0.0;
                $classes = 'cal-day';
                if ($date === $today)     $classes .= ' is-today';   // 休み・稼働の色は JS が付ける
            ?>
            <button type="button" class="<?= $classes ?>" data-date="<?= $date ?>" data-week="<?= koma_week_start($date) ?>" data-exception="<?= htmlspecialchars($exc) ?>" data-default-off="<?= $defOff ? '1' : '0' ?>">
                <span class="cal-day__num"><?= $d ?></span>
                <span class="cal-day__label"></span>
                <span class="cal-day__goal"></span>
                <span class="cal-day__koma"><?= $koma > 0 ? number_format($koma, 1) . 'コマ' : '' ?></span>
            </button>
            <?php endfor; ?>
        </div>

        <div class="cal-legend">
            <span><i class="cal-legend__chip"></i>稼働（既定）</span>
            <span><i class="cal-legend__chip is-default-off"></i>休み（曜日の既定）</span>
            <span><i class="cal-legend__chip is-off"></i>休み（日付で登録）</span>
            <span><i class="cal-legend__chip is-work"></i>稼働（日付で登録）</span>
        </div>
        <div class="notice notice-error" id="cal-error" hidden></div>

        <div class="cal-pop" id="cal-pop" hidden>
            <div class="cal-pop__title" id="cal-pop-title"></div>
            <div class="cal-pop__types">
                <button type="button" class="btn-secondary" data-type="default">既定に戻す</button>
                <button type="button" class="btn-secondary" data-type="off">休み</button>
                <button type="button" class="btn-secondary" data-type="work">稼働（目標 <?= $dayGoal ?>）</button>
            </div>
            <form class="cal-pop__goal" id="cal-pop-goal">
                <label for="cal-pop-input">目標</label>
                <input type="number" id="cal-pop-input" min="1" max="24" step="1" inputmode="numeric" placeholder="<?= $dayGoal ?>">
                <span>コマで稼働</span>
                <button type="submit" class="btn-secondary cal-pop__save">保存</button>
                <button type="button" class="btn-secondary" id="cal-pop-close">閉じる</button>
            </form>
        </div>
    </div>

    <div class="card">
        <div class="card__title">週の目標</div>
        <p style="font-size:12px;color:var(--text-muted);line-height:1.7;margin-bottom:12px;">
            ふだんの週の目標は、その週の日ごとの目標の合算です。合算とは別の目標を持つ週だけ入れてください。
            上書きした週は、トップの週の状況に合算の行と並べて出ます（ペースは日ごとの目標で数えます）。空にして保存すると上書きを消します。
        </p>
        <div class="cal-weeks" id="cal-weeks">
            <?php foreach ($weeks as $w): ?>
            <form class="cal-week" data-week="<?= $w['start'] ?>">
                <span class="cal-week__range"><?= $md($w['start']) ?> – <?= $md($w['end']) ?></span>
                <span class="cal-week__sum">合算 <b data-sum><?= $w['sum'] ?></b> コマ</span>
                <input type="number" name="goal" min="1" max="200" step="1" inputmode="numeric" value="<?= $w['override'] ?? '' ?>" placeholder="上書きなし" aria-label="<?= $md($w['start']) ?>からの週の目標">
                <button type="submit" class="btn-secondary">保存</button>
                <span class="cal-week__state" data-state><?= $w['override'] !== null ? '上書き中' : '' ?></span>
            </form>
            <?php endforeach; ?>
        </div>
        <div class="notice notice-error" id="cal-week-error" hidden></div>
    </div>
</main>

<?php include __DIR__ . '/includes/footer.php'; ?>
<script src="/assets/js/calendar.js"></script>
</body>
</html>
