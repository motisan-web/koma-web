<?php
/**
 * Main timer page
 * EMBED_MODE: defined by embed.php — suppresses header/footer
 */

require_once __DIR__ . '/includes/data.php';
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/logger.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/koma_stats.php';
require_once __DIR__ . '/includes/achievements.php';
require_once __DIR__ . '/includes/carry.php';
auth_require_page();
koma_auto_close_stale(2);  // 2日以上前に閉じ忘れたコマを自動中止する（#I-015）

$config      = load_config();
$currentUser = get_koma_user();
$komaCount   = (int)$config['koma_count'];
$today       = (new DateTime('now', new DateTimeZone('Asia/Tokyo')))->format('Y-m-d');
koma_carry_over($today);  // 未開始コマの入力を引き継ぐ（#T-033）
$session     = load_session($today);

// Build koma state map by slot
$komaMap = [];
foreach ($session['koma'] as $k) {
    $komaMap[(int)$k['id']] = $k;
}

// Collect prev_incomplete slots so we can exclude them from today's grid
$tz2 = new DateTimeZone('Asia/Tokyo');
$yesterday = (new DateTime('-1 day', $tz2))->format('Y-m-d');
$prevSession = load_session($yesterday);
$prevIncomplete = [];
$prevIncompleteSlots = [];
foreach ($prevSession['koma'] as $pk) {
    if (!in_array($pk['status'], ['running', 'paused', 'overtime'])) continue;
    // Recompute total_seconds so JS receives an accurate value at page-render time.
    $total = 0;
    $now_dt = new DateTime('now', $tz2);
    foreach (($pk['segments'] ?? []) as $seg) {
        $s = new DateTime($seg['start'], $tz2);
        $e = isset($seg['end']) ? new DateTime($seg['end'], $tz2) : $now_dt;
        $diff = $e->getTimestamp() - $s->getTimestamp();
        if ($diff > 0) $total += $diff;
    }
    $pk['total_seconds'] = $total;
    $prevIncomplete[] = ['date' => $yesterday, 'koma' => $pk];
    $prevIncompleteSlots[(int)$pk['id']] = true;
}

// Render at least $komaCount slots, but also show any extra slots already in today's session.
// Skip slots that are being shown in prev_incomplete to avoid duplicate cards.
// Only count slots that have actually been worked on (have segments or non-idle status)
// so that phantom idle komas from a previous day's dynamic addKoma don't inflate the count.
$maxExistingSlot = 0;
foreach ($komaMap as $slotId => $k) {
    // Exclude only truly empty phantom komas (idle, no segments, no user input).
    // Komas with name/project_id or non-idle status are always counted.
    $isPhantom = $k['status'] === 'idle'
        && empty($k['segments'])
        && empty($k['name'])
        && empty($k['project_id']);
    if (!$isPhantom) {
        $maxExistingSlot = max($maxExistingSlot, (int)$slotId);
    }
}
$renderSlotCount = max($komaCount, (int)($session['slot_count'] ?? 0), $maxExistingSlot);

$isEmbed = defined('EMBED_MODE') && EMBED_MODE;

// Build recent koma history (past 14 days, completed komas with content)
$recentHistory = [];
if (!$isEmbed) {
    $tz3 = new DateTimeZone('Asia/Tokyo');
    for ($d = 1; $d <= 14; $d++) {
        $hDate = (new DateTime("-{$d} days", $tz3))->format('Y-m-d');
        $hPath = session_data_path($hDate);
        if (!file_exists($hPath)) continue;
        $hSession = load_session($hDate);
        foreach ($hSession['koma'] as $hk) {
            if (!in_array($hk['status'], ['completed', 'closed', 'auto_closed'])) continue;
            if (empty($hk['name']) && empty($hk['project_id'])) continue;
            $recentHistory[] = [
                'date'       => $hDate,
                'slot'       => (int)$hk['id'],
                'name'       => $hk['name'] ?? '',
                'project_id' => $hk['project_id'] ?? '',
                'total_seconds' => (int)($hk['total_seconds'] ?? 0),
            ];
        }
    }
    // Sort newest first (already added in date desc order, but sort by date+slot to be safe)
    usort($recentHistory, fn($a, $b) =>
        $b['date'] <=> $a['date'] ?: $b['slot'] <=> $a['slot']
    );
    $recentHistory = array_slice($recentHistory, 0, 40);
}

// Lv・連続記録・カレンダー用の集計（#T-007。コマ数の規則は koma_stats.php）
$homeStats = null;
if (!$isEmbed) {
    $daily      = koma_daily_all();
    $todayValue = $daily[$today]['koma'] ?? 0.0;
    $calendar   = [];
    $calStart   = new DateTime($today, $tz2);
    $calStart->modify('-' . ((int)$calStart->format('w') + 25 * 7) . ' days');  // 26週・日曜始まり
    foreach ($daily as $date => $d) {
        if ($date >= $calStart->format('Y-m-d') && $date <= $today && $d['koma'] > 0) {
            $calendar[$date] = round($d['koma'], 2);
        }
    }
    $homeStats = [
        'pastTotal'  => array_sum(array_column($daily, 'koma')) - $todayValue,
        'streak'     => koma_streak($daily, $today, 1),
        'fullStreak' => koma_streak_workdays($daily, $today, KOMA_DAY_TIERS[0]['min'], koma_week_off_days($config['week_off_days'] ?? null), koma_calendar_load()),  // 稼働日だけで数える（#T-020）
        'calStart'   => $calStart->format('Y-m-d'),
        'calendar'   => $calendar,
        'dayTiers'   => KOMA_DAY_TIERS,
        'todayAtRender' => $todayValue,
    ];

    // 実績（#T-005）
    $ach        = achievements_build($daily, $today);
    $achStore   = ach_load_opened();
    $achNew     = array_sum(ach_unopened($ach['events'], $achStore['opened']));
    $homeStats['progress'] = $ach['progress'];
    $anomalies = find_anomaly_komas();  // お知らせ（#T-004）
    $homeStats['daySvgs']  = array_combine(array_column(KOMA_DAY_TIERS, 'key'), array_map(fn($t) => ach_svg($t['key']), KOMA_DAY_TIERS));
    $homeStats['week']     = koma_week_status($daily, $today, $config, koma_calendar_load());  // 週の状況（#T-011。今日の分は JS が足す）
}

function status_label(string $status): string {
    return match($status) {
        'running'      => '実行中',
        'paused'       => '一時停止',
        'completed'    => '完了',
        'overtime'     => '超過中',
        'overtime_max' => '超過完了',
        default        => '未実行',
    };
}

function status_class(string $status): string {
    return match($status) {
        'running'      => 'is-running',
        'paused'       => 'is-paused',
        'completed'    => 'is-completed',
        'overtime'     => 'is-overtime',
        'overtime_max' => 'is-overtime-max',
        default        => '',
    };
}
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
</head>
<body>
<?php if (!$isEmbed): ?>
    <?php include __DIR__ . '/includes/header.php'; ?>
<?php endif; ?>

<main class="page-main">
    <?php if (!$isEmbed): ?>
    <div class="home">
    <div class="home__main">
    <!-- レベル（累計6コマごとに Lv が1上がる） -->
    <section class="panel level">
        <div class="level__visual" id="level-visual" aria-hidden="true"></div>
        <div class="level__body">
            <div class="level__top">
                <div class="level__lv"><small>Lv.</small><span id="level-lv">0</span></div>
                <div class="level__next">次のLvまで あと <b id="level-rest">-</b> コマ</div>
            </div>
            <div class="meter"><div class="meter__fill" id="level-bar" style="width:0%"></div></div>
            <div class="stat-chips">
                <div class="stat-chip">累計<b id="stat-total">-</b>コマ</div>
                <div class="stat-chip is-hot">連続<b><?= (int)$homeStats['streak']['current'] ?></b>日</div>
                <div class="stat-chip">最長<b><?= (int)$homeStats['streak']['best'] ?></b>日</div>
                <div class="stat-chip">フルデイ連続<b><?= (int)$homeStats['fullStreak']['current'] ?></b>日</div>
            </div>
        </div>
    </section>
    <?php endif; ?>

    <section class="panel today-panel">
    <h2 class="panel__title"><span id="today-title"><?= htmlspecialchars((new DateTime($today, $tz2))->format('n/d')) ?>（0.0コマ）</span><span class="sub" id="today-next"></span></h2>

    <!-- 前日の未完了コマエリア（JSで描画） -->
    <div id="prev-incomplete-area"></div>

    <div class="koma-grid" id="koma-grid">
        <?php for ($slot = 1; $slot <= $renderSlotCount; $slot++):
            $k      = $komaMap[$slot] ?? null;
            $status = $k['status'] ?? 'idle';
            $sClass = status_class($status);
            $sLabel = status_label($status);
            $name   = $k['name'] ?? '';
            $projId = $k['project_id'] ?? '';
            $breakAfter = (bool)($k['break_after'] ?? false);
        ?>
        <div class="koma-card <?= $sClass ?>" id="koma-card-<?= $slot ?>" data-slot="<?= $slot ?>">

            <!-- Header row -->
            <div class="koma-card__header">
                <span class="koma-card__slot">コマ <?= $slot ?></span>
                <span class="koma-card__status-badge <?= htmlspecialchars($status) ?>" id="koma-status-<?= $slot ?>">
                    <?= htmlspecialchars($sLabel) ?>
                </span>
                <button type="button" class="koma-card__clear" data-slot="<?= $slot ?>" title="作業内容とプロジェクトを消す" aria-label="コマ <?= $slot ?> の作業内容とプロジェクトを消す"<?= $status === 'idle' && empty($k['segments']) ? '' : ' hidden' ?>>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 20h13M4.5 14.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19.8H8.8l-4.3-4.3a.7.7 0 0 1 0-1zM9 10l6 6"/></svg>
                </button>
            </div>

            <!-- Name input -->
            <input
                type="text"
                class="koma-card__name-input"
                id="koma-name-<?= $slot ?>"
                placeholder="作業内容"
                value="<?= htmlspecialchars($name) ?>"
                data-slot="<?= $slot ?>"
            >
            <select class="koma-card__silent-select" id="koma-silent-<?= $slot ?>" data-slot="<?= $slot ?>" aria-label="静音タグを追加">
                <option value="">＠ 静音タグを追加</option>
                <option value="無音">無音</option>
                <option value="音楽">音楽</option>
                <option value="ブラウンノイズ">ブラウンノイズ</option>
            </select>

            <!-- Project ID input with datalist -->
            <div class="project-field koma-card__project-field">
                <label class="project-field__prefix" for="koma-project-<?= $slot ?>">#project/</label>
                <input
                    type="text"
                    class="koma-card__project-input"
                    id="koma-project-<?= $slot ?>"
                    placeholder="続きを入力"
                    value="<?= htmlspecialchars(koma_project_suffix($projId)) ?>"
                    list="project-history-list"
                    data-slot="<?= $slot ?>"
                >
            </div>

            <!-- Progress bar -->
            <div class="koma-card__progress-wrap">
                <div class="koma-card__progress-bar">
                    <div class="koma-card__progress-fill" id="koma-fill-<?= $slot ?>" style="width:0%"></div>
                </div>
                <div class="koma-card__progress-labels">
                    <span class="koma-card__progress-pct" id="koma-pct-<?= $slot ?>">0%</span>
                    <span class="koma-card__overtime-label" id="koma-overtime-<?= $slot ?>" style="display:none"></span>
                </div>
            </div>

            <!-- Time display -->
            <div class="koma-card__time">
                <div>
                    <div style="font-size:11px;color:var(--text-muted);margin-bottom:2px;">経過</div>
                    <div class="koma-card__time-elapsed" id="koma-elapsed-<?= $slot ?>">0:00:00</div>
                </div>
                <div style="text-align:right">
                    <div style="font-size:11px;color:var(--text-muted);margin-bottom:2px;">残り</div>
                    <div class="koma-card__time-remaining" id="koma-remaining-<?= $slot ?>">1:20:00</div>
                </div>
            </div>

            <!-- Action buttons -->
            <div class="koma-card__actions">
                <button class="btn btn-start"    id="btn-start-<?= $slot ?>"    data-slot="<?= $slot ?>">開始</button>
                <button class="btn btn-pause"    id="btn-pause-<?= $slot ?>"    data-slot="<?= $slot ?>" style="display:none">停止</button>
                <button class="btn btn-complete" id="btn-complete-<?= $slot ?>" data-slot="<?= $slot ?>"
                    <?= $status === 'idle' ? 'disabled' : '' ?>>完了</button>
                <button class="btn btn-secondary btn-reset" id="btn-reset-<?= $slot ?>" data-slot="<?= $slot ?>"
                    style="display:none;padding:6px 10px;">リセット</button>
                <button class="btn btn-round" id="btn-round-<?= $slot ?>" data-slot="<?= $slot ?>"
                    style="display:none;padding:6px 10px;">100分に丸める</button>
            </div>

            <!-- Break checkbox -->
            <label class="koma-card__break<?= $breakAfter ? ' is-checked' : '' ?>" id="koma-break-label-<?= $slot ?>">
                <input
                    type="checkbox"
                    id="koma-break-<?= $slot ?>"
                    data-slot="<?= $slot ?>"
                    <?= $breakAfter ? 'checked' : '' ?>
                >
                10分休憩
            </label>

        </div>
        <?php endfor; ?>

        <!-- Add koma button — rendered as a grid cell -->
        <button class="koma-add-btn" id="btn-add-koma" title="コマを追加">
            <span class="koma-add-btn__icon">+</span>
            <span class="koma-add-btn__label">コマを追加</span>
        </button>
    </div>
    </section>

    <?php if (!$isEmbed): ?>
    <!-- 実績の進捗（JSで描画。今日の分を毎秒足し直す） -->
    <section class="panel fold" id="progress-panel" data-remember>
        <button class="fold__toggle panel__title" aria-expanded="true">実績の進捗<span class="sub">獲得に近い順</span><span class="fold__icon">▲</span></button>
        <div class="fold__body">
            <div class="prog" id="ach-progress"></div>
        </div>
    </section>

    <!-- カレンダー（初期は閉じる。JSで描画） -->
    <section class="panel fold is-closed" id="calendar-panel">
        <button class="fold__toggle panel__title" aria-expanded="false">カレンダー<span class="sub">直近26週・日曜始まり</span><span class="fold__icon">▼</span></button>
        <div class="fold__body">
            <div class="cal"><div class="cal__inner">
                <div class="cal__months" id="cal-months"></div>
                <div class="cal__days"><span></span><span>月</span><span></span><span>水</span><span></span><span>金</span><span></span></div>
                <div class="cal__grid" id="cal-grid"></div>
            </div></div>
            <div class="cal__legend">
                <span><i data-lv="0"></i>0</span>
                <span><i data-lv="1"></i>〜3</span>
                <span><i data-lv="2"></i>〜6</span>
                <span><i data-lv="3"></i>6+ フルデイ</span>
                <span><i data-lv="4"></i>8+ オーバードライブ</span>
                <span><i data-lv="5"></i>10+</span>
            </div>
        </div>
    </section>
    <?php endif; ?>

    <?php if (!$isEmbed && !empty($recentHistory)): ?>
    <!-- 履歴エリア -->
    <section class="panel fold koma-history" id="koma-history-area">
        <button class="fold__toggle panel__title" aria-expanded="true">履歴<span class="sub">過去14日の完了コマ</span><span class="fold__icon">▲</span></button>
        <div class="fold__body koma-history__body">
            <table class="koma-history__table">
                <thead>
                    <tr>
                        <th>日付</th>
                        <th>コマ</th>
                        <th>内容</th>
                        <th>プロジェクト</th>
                        <th class="koma-history__time">時間</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody id="koma-history-tbody">
                <?php foreach ($recentHistory as $h):
                    $min = (int)round($h['total_seconds'] / 60);
                ?>
                    <tr class="koma-history__row"
                        data-name="<?= htmlspecialchars($h['name']) ?>"
                        data-project="<?= htmlspecialchars($h['project_id']) ?>">
                        <td class="koma-history__date"><?= htmlspecialchars((new DateTime($h['date'], $tz2))->format('n/d')) ?></td>
                        <td class="koma-history__slot">コマ<?= $h['slot'] ?></td>
                        <td class="koma-history__name"><?= htmlspecialchars($h['name'] ?: '—') ?></td>
                        <td class="koma-history__project"><?= htmlspecialchars($h['project_id'] ?: '—') ?></td>
                        <td class="koma-history__time"><?= $min ?>分</td>
                        <td class="koma-history__act"><button class="btn btn-secondary btn-history-copy">コピー</button></td>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    </section>
    <?php endif; ?>

    <?php if (!$isEmbed): ?>
    </div><!-- /.home__main -->

    <aside class="home__side">
        <!-- 週の状況（#T-011。JS が今日の分を足して毎秒描く） -->
        <section class="panel week-panel" id="week-panel">
            <h2 class="panel__title">週の状況<span class="sub">日曜始まり</span></h2>
            <div class="week-stat" id="week-stat"></div>
        </section>

        <!-- ステージ（#T-015。週の目標の可視化。JS が描く） -->
        <section class="panel stage-panel" id="stage-panel" aria-label="今週のステージ"></section>

        <!-- 実績（アイコンと個数。マウスオーバーで説明と次の条件） -->
        <section class="panel">
            <h2 class="panel__title">実績</h2>
            <?php foreach ($ach['groups'] as $g): ?>
            <div class="ach-group">
                <div class="ach-label"><span><?= htmlspecialchars($g['label']) ?></span>
                    <?php if (!empty($g['side'])): ?><span<?= $g['label'] === '今日' ? ' id="ach-today-side"' : '' ?>><?= htmlspecialchars($g['side']) ?></span><?php endif; ?>
                </div>
                <div class="ach-list">
                    <?php foreach ($g['items'] as $it): ?>
                    <button type="button" class="ach<?= $it['count'] ? '' : ' is-locked' ?><?= !empty($it['todayGot']) ? ' is-today' : '' ?>"
                        data-tip="<?= htmlspecialchars($it['tip']) ?>" aria-label="<?= htmlspecialchars(trim(preg_replace('/\s+/', ' ', strip_tags(str_replace(['<br>', '<div'], [' ', ' <div'], $it['tip']))))) ?>">
                        <?= ach_svg($it['key']) ?>
                        <?php if ($it['count']): ?><span class="ach__count"><?= (int)$it['count'] ?></span><?php endif; ?>
                    </button>
                    <?php endforeach; ?>
                </div>
                <?php if (!empty($g['note'])): ?><div class="ach-note"><?= htmlspecialchars($g['note']) ?></div><?php endif; ?>
            </div>
            <?php endforeach; ?>
        </section>

        <!-- お知らせ -->
        <section class="panel notice-panel" id="notice-panel">
            <h2 class="panel__title">お知らせ</h2>
            <div class="info-row">
                <div class="info-row__ico" aria-hidden="true">⏳</div>
                <div>0時まで <b id="remain-time">-</b><br><span class="sub">あと <b id="remain-koma">-</b> コマ分の時間</span></div>
            </div>
            <div class="info-row" id="info-day">
                <div class="info-row__ico" aria-hidden="true">🎯</div>
                <div id="info-day-text">-</div>
            </div>
            <div class="info-row" id="info-week">
                <div class="info-row__ico" aria-hidden="true">📅</div>
                <div id="info-week-text">-</div>
            </div>
            <?php if ($anomalies): ?>
            <div class="info-row is-warn">
                <div class="info-row__ico" aria-hidden="true">⚠</div>
                <div>
                    <b>異常値 <?= count($anomalies) ?>件</b>（<?= KOMA_ANOMALY_MINUTES ?>分以上）
                    <ul class="info-row__list">
                        <?php foreach (array_slice($anomalies, 0, 3) as $a): ?>
                        <li><a href="/stats.php?tab=day&amp;date=<?= urlencode($a['date']) ?>#koma-row-<?= (int)$a['koma']['id'] ?>"><?= htmlspecialchars((new DateTime($a['date'], $tz2))->format('n/d')) ?> コマ<?= (int)$a['koma']['id'] ?>（<?= (int)round(koma_seconds($a['koma']) / 60) ?>分）</a></li>
                        <?php endforeach; ?>
                    </ul>
                    <?php if (count($anomalies) > 3): ?><span class="sub">ほか <?= count($anomalies) - 3 ?>件は統計で確認できます</span><br><?php endif; ?>
                    <span class="sub">放置していたら統計の日別表示で時間を直してください</span>
                </div>
            </div>
            <?php endif; ?>
            <?php if ($achNew > 0): ?>
            <div class="info-row">
            <button type="button" class="chest<?= $achStore['initialized'] ? '' : ' is-big' ?>" id="btn-chest">
                <svg viewBox="0 0 100 88" aria-hidden="true">
                    <rect x="12" y="40" width="76" height="42" rx="5" fill="#a0612b" stroke="#5a3214" stroke-width="3"/>
                    <rect x="12" y="52" width="76" height="6" fill="#e0b84a"/><rect x="44" y="48" width="12" height="16" rx="2" fill="#e0b84a" stroke="#7a5a12" stroke-width="2"/>
                    <g class="chest__lid"><path d="M12 42V30c0-12 12-20 38-20s38 8 38 20v12z" fill="#b8722f" stroke="#5a3214" stroke-width="3"/><rect x="44" y="12" width="12" height="30" fill="#e0b84a"/></g>
                </svg>
                <span><?= $achStore['initialized'] ? '新しい実績が' : 'これまでの実績が' ?> <b><?= $achNew ?>件</b> 届いています<br><span class="sub">クリックで受け取る</span></span>
            </button>
            </div>
            <?php endif; ?>
        </section>

        <!-- コマデータのコピー（マークダウン。日付は JS が CFG.today から決める） -->
        <section class="panel">
            <h2 class="panel__title">コマデータをコピー<span class="sub">マークダウン</span></h2>
            <div class="copy-md">
                <button type="button" class="btn btn-secondary btn-copy-md" data-ago="0">今日</button>
                <button type="button" class="btn btn-secondary btn-copy-md" data-ago="1">昨日</button>
                <button type="button" class="btn btn-secondary btn-copy-md" data-ago="2">一昨日</button>
            </div>
        </section>
    </aside>
    </div><!-- /.home -->
    <?php endif; ?>
</main>

<?php if (!$isEmbed): ?>
<div class="modal" id="chest-modal" role="dialog" aria-modal="true" aria-labelledby="chest-modal-title" hidden>
    <div class="modal__box">
        <h3 class="modal__title" id="chest-modal-title">実績を受け取りました</h3>
        <div class="modal__list" id="chest-modal-list"></div>
        <button type="button" class="btn btn-start" id="chest-modal-close">閉じる</button>
    </div>
</div>
<?php endif; ?>


<!-- Datalist for project history -->
<datalist id="project-history-list">
    <?php foreach ($currentUser['project_history'] as $ph): ?>
        <option value="<?= htmlspecialchars(koma_project_suffix($ph)) ?>">
    <?php endforeach; ?>
</datalist>

<?php if (!$isEmbed): ?>
    <?php include __DIR__ . '/includes/footer.php'; ?>
<?php endif; ?>

<script>
    window.KOMA_CONFIG = {
        komaCount:       <?= $renderSlotCount ?>,
        komaDurationSec: <?= (int)$config['koma_duration_minutes'] * 60 ?>,
        maxDurationSec:  <?= (int)$config['max_duration_minutes'] * 60 ?>,
        today:           "<?= $today ?>",
        serverNow:       <?= (new DateTime('now', new DateTimeZone('Asia/Tokyo')))->getTimestamp() * 1000 ?>,
        initialState:    <?= json_encode($session, JSON_UNESCAPED_UNICODE) ?>,
        prevIncomplete:  <?= json_encode($prevIncomplete, JSON_UNESCAPED_UNICODE) ?>,
        recentHistory:   <?= json_encode($recentHistory, JSON_UNESCAPED_UNICODE) ?>,
        anomalyMinutes:  <?= KOMA_ANOMALY_MINUTES ?>,
        homeStats:       <?= json_encode($homeStats, JSON_UNESCAPED_UNICODE) ?>,
    };
</script>
<script src="/assets/js/project-id.js"></script>
<script src="/assets/js/stage.js"></script>
<script src="/assets/js/timer.js"></script>
</body>
</html>
