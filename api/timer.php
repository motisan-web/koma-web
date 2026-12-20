<?php
/**
 * Timer API
 * POST JSON: { action, slot, date(optional), ...params }
 * Returns JSON response.
 */

require_once __DIR__ . '/../includes/data.php';
require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/user.php';
require_once __DIR__ . '/../includes/logger.php';
require_once __DIR__ . '/../includes/hook.php';
require_once __DIR__ . '/../includes/koma_stats.php';
require_once __DIR__ . '/../includes/achievements.php';
require_once __DIR__ . '/../includes/carry.php';
require_once __DIR__ . '/../includes/auth.php';
auth_require_api();

header('Content-Type: application/json; charset=utf-8');

// --- Helpers ---

function api_ok(array $data = []): void {
    echo json_encode(array_merge(['ok' => true], $data), JSON_UNESCAPED_UNICODE);
    exit;
}

function api_error(string $message, int $code = 400): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function now_iso(): string {
    return (new DateTime('now', new DateTimeZone('Asia/Tokyo')))->format('c');
}

function today_str(): string {
    return (new DateTime('now', new DateTimeZone('Asia/Tokyo')))->format('Y-m-d');
}

function calc_elapsed(array $segments): int {
    $total = 0;
    $tz = new DateTimeZone('Asia/Tokyo');
    foreach ($segments as $seg) {
        $start = new DateTime($seg['start'], $tz);
        $end   = isset($seg['end']) ? new DateTime($seg['end'], $tz) : new DateTime('now', $tz);
        $diff  = $end->getTimestamp() - $start->getTimestamp();
        if ($diff > 0) $total += $diff;
    }
    return $total;
}

function ensure_koma(array &$session, int $slot): int {
    $idx = find_koma_index($session, $slot);
    if ($idx === -1) {
        $session['koma'][] = [
            'id'               => $slot,
            'name'             => '',
            'project_id'       => '',
            'status'           => 'idle',
            'break_after'      => false,
            'segments'         => [],
            'total_seconds'    => 0,
            'overtime_seconds' => 0,
            'completed_at'     => null,
            'date'             => $session['date'],
        ];
        $idx = count($session['koma']) - 1;
    }
    return $idx;
}

function fire_hook(string $event, array $payload = []): void {
    // タイマー操作の応答を待たせすぎないよう、短めのタイムアウトで直接送る
    dispatch_hook($event, $payload, load_config(), 3, 2);
}

/**
 * Close an open segment at the current time (or cap it).
 */
function close_open_segment(array &$segments): void {
    if (empty($segments)) return;
    $last = &$segments[count($segments) - 1];
    if (!isset($last['end'])) {
        $last['end'] = now_iso();
    }
    unset($last);
}

/**
 * 区間の合計が $seconds になるように後ろを切り詰める（開いている区間は閉じる）。
 * 記録より長い値のときは閉じるだけ。時間帯の統計に、つけっぱなしの時間が残らないようにする。
 */
function trim_segments(array $segments, int $seconds): array {
    close_open_segment($segments);
    $out  = [];
    $left = $seconds;
    $tz   = new DateTimeZone('Asia/Tokyo');
    foreach ($segments as $seg) {
        $start = new DateTime($seg['start'], $tz);
        $len   = max(0, (new DateTime($seg['end'], $tz))->getTimestamp() - $start->getTimestamp());
        if ($len >= $left) {
            $seg['end'] = (clone $start)->modify("+{$left} seconds")->format('c');
            $out[] = $seg;
            break;
        }
        $out[] = $seg;
        $left -= $len;
    }
    return $out;
}

/**
 * Collect incomplete komas from yesterday (running/paused/overtime).
 * Returns array of { date, koma } objects.
 */
function get_prev_incomplete(int $koma_duration_sec): array {
    $tz       = new DateTimeZone('Asia/Tokyo');
    $result   = [];

    $yesterday = (new DateTime('-1 day', $tz))->format('Y-m-d');
    $path      = session_data_path($yesterday);
    if (!file_exists($path)) return $result;

    $session = load_session($yesterday);
    foreach ($session['koma'] as $k) {
        if (!in_array($k['status'], ['running', 'paused', 'overtime'])) continue;
        // Compute live elapsed
        $elapsed = calc_elapsed($k['segments']);
        $k['total_seconds'] = $elapsed;
        if ($elapsed >= $koma_duration_sec) $k['status'] = 'overtime';
        $result[] = ['date' => $yesterday, 'koma' => $k];
    }
    return $result;
}

// --- Request parsing ---

$raw = file_get_contents('php://input');
$req = json_decode($raw, true) ?? [];

$action = $req['action'] ?? '';
$slot   = isset($req['slot']) ? (int)$req['slot'] : 0;
// date param lets the frontend target a specific day's session (for prev_incomplete operations)
$req_date = isset($req['date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $req['date'])
    ? $req['date'] : null;

if ($action === '') api_error('action is required');

$config        = load_config();
$koma_count    = (int)$config['koma_count'];
$koma_duration = (int)$config['koma_duration_minutes'] * 60;
$max_duration  = (int)$config['max_duration_minutes'] * 60;

// --- Non-slot actions ---

if ($action === 'set_slot_count') {
    $count   = max((int)($req['count'] ?? 0), (int)$config['koma_count']);
    $count   = min($count, 20); // hard cap
    // Use the date sent by the client (CFG.today at page load) so that around midnight
    // the count is always saved to the correct day's session, not tomorrow's.
    $target  = $req_date ?? today_str();
    $session = load_session($target);
    $session['slot_count'] = $count;
    save_session($session);
    api_ok(['slot_count' => $count]);
}

if ($action === 'set_theme') {
    $theme = ($req['theme'] ?? '') === 'light' ? 'light' : 'dark';
    $cfg   = load_config();
    $cfg['theme'] = $theme;
    save_config($cfg);
    api_ok(['theme' => $theme]);
}

// --- 休み・稼働日の登録（#T-014。カレンダータブから）。type: off（休み）/ work（稼働）/ default（例外を消す）---
// goal: その日の目標コマ数（#T-025。type が work のときだけ。省略・null なら既定の目標）

if ($action === 'set_day_type') {
    if ($req_date === null) api_error('date is required');
    $type = $req['type'] ?? '';
    if (!is_string($type)) api_error('type is required');
    $goal = $req['goal'] ?? null;
    $err = koma_calendar_set($req_date, $type, $goal);
    if ($err !== null) api_error($err);
    api_ok(['date' => $req_date, 'type' => $type, 'goal' => koma_calendar_load()[$req_date] ?? null]);
}

// --- 週の目標の上書き（#T-025。カレンダータブから）。week: 週の日曜、goal: 整数（null で上書きを消す）---

if ($action === 'set_week_goal') {
    $week = $req['week'] ?? '';
    if (!is_string($week)) api_error('week is required');
    $err = koma_week_goal_set($week, $req['goal'] ?? null);
    if ($err !== null) api_error($err);
    api_ok(['week' => $week, 'goal' => koma_week_goals_load()[$week] ?? null]);
}

// --- 宝箱を開ける（#T-005）。未開封の実績をすべて開封済みにして中身を返す ---

if ($action === 'open_achievements') {
    $ach   = achievements_build(koma_daily_all(), today_str());
    $items = [];
    foreach (ach_open_all($ach['events']) as $key => $count) {
        $items[] = ['key' => $key, 'name' => ACH_NAMES[$key], 'count' => $count, 'svg' => ach_svg($key)];
    }
    api_ok(['items' => $items]);
}

// --- Tier の項目を今日の空きコマに入れる（#T-042）。開始はしない ---

if ($action === 'put_input') {
    $src = [
        'name'       => mb_substr(trim((string)($req['name'] ?? '')), 0, 200),
        'project_id' => koma_project_normalize($req['project_id'] ?? ''),
    ];
    if ($src['name'] === '') api_error('name is required');
    $today = today_str();
    koma_carry_over($today);  // 引き継ぎ（#T-033）を先に済ませて、その後ろの空きに入れる
    $session = load_session($today);
    $koma = koma_put_input($session, $src);
    if ($koma === null) api_error('空いているコマがありません', 409);
    if (!save_session($session)) api_error('保存に失敗しました', 500);
    if ($src['project_id'] !== '') push_project_history($src['project_id']);
    api_ok(['koma' => $koma, 'date' => $today]);
}

// --- get_state ---

if ($action === 'get_state') {
    $today   = today_str();
    koma_carry_over($today);  // 未開始コマの入力を引き継ぐ（#T-033）
    $session = load_session($today);

    // 1. Auto-close komas from 2+ days ago（全期間。#I-015）
    koma_auto_close_stale(2);

    // 2. Compute live totals for today's running komas
    foreach ($session['koma'] as &$k) {
        if (in_array($k['status'], ['running', 'overtime'])) {
            $k['total_seconds'] = calc_elapsed($k['segments']);
            if ($k['total_seconds'] >= $koma_duration) {
                $k['status'] = 'overtime';
            }
        }
    }
    unset($k);

    // 3. Collect yesterday's incomplete komas
    $prev_incomplete = get_prev_incomplete($koma_duration);

    api_ok([
        'session'            => $session,
        'prev_incomplete'    => $prev_incomplete,
        'config'             => $config,
        'today'              => $today,
        'user'               => get_koma_user(),
        'koma_duration_sec'  => $koma_duration,
        'max_duration_sec'   => $max_duration,
    ]);
}

// --- Actions that need a slot ---

define('SLOT_MAX', 20); // Hard upper limit per day
if ($slot < 1 || $slot > SLOT_MAX) {
    api_error('slot must be 1–' . SLOT_MAX);
}

// Session to operate on:
// - If req_date is provided (prev_incomplete operations), use that date's session.
// - Otherwise always use TODAY's session (no cross-day slot injection).
$target_date = $req_date ?? today_str();
$session     = load_session($target_date);
$idx         = find_koma_index($session, $slot);

switch ($action) {

    case 'start':
        $idx = ensure_koma($session, $slot);
        $k   = &$session['koma'][$idx];

        if (in_array($k['status'], ['completed', 'closed', 'auto_closed'])) {
            api_error('このコマはすでに終了しています');
        }

        $elapsed = calc_elapsed($k['segments']);

        close_open_segment($k['segments']);

        $k['segments'][] = ['start' => now_iso()];
        $k['status']     = $elapsed >= $koma_duration ? 'overtime' : 'running';
        $k['total_seconds'] = $elapsed;

        save_session($session);
        fire_hook('koma_start', ['slot' => $slot, 'user_id' => CURRENT_USER_ID, 'date' => $target_date]);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'pause':
        if ($idx === -1) api_error('コマが見つかりません');
        $k = &$session['koma'][$idx];

        if (!in_array($k['status'], ['running', 'overtime'])) {
            api_error('実行中ではありません');
        }

        close_open_segment($k['segments']);
        $elapsed = calc_elapsed($k['segments']);
        $k['total_seconds']    = $elapsed;
        $k['overtime_seconds'] = max(0, $elapsed - $koma_duration);
        $k['status']           = 'paused';

        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'complete':
        $idx = ensure_koma($session, $slot);
        $k   = &$session['koma'][$idx];

        if (in_array($k['status'], ['completed', 'closed', 'auto_closed'])) {
            api_error('すでに終了しています');
        }

        close_open_segment($k['segments']);
        $elapsed = calc_elapsed($k['segments']);
        $k['total_seconds']    = $elapsed;
        $k['overtime_seconds'] = max(0, $elapsed - $koma_duration);
        $k['status']           = 'completed';
        // For past-date komas, use the last segment's end time to avoid
        // attributing the completion to today's date in stats.
        $lastSeg = !empty($k['segments']) ? end($k['segments']) : null;
        $k['completed_at'] = ($target_date !== today_str() && $lastSeg && isset($lastSeg['end']))
            ? $lastSeg['end']
            : now_iso();

        save_session($session);

        if (!empty($k['project_id'])) {
            push_project_history($k['project_id']);
        }

        fire_hook('koma_complete', [
            'slot'             => $slot,
            'user_id'          => CURRENT_USER_ID,
            'date'             => $target_date,
            'total_seconds'    => $k['total_seconds'],
            'overtime_seconds' => $k['overtime_seconds'],
        ]);

        if (!empty($k['break_after'])) {
            fire_hook('break_notify', ['slot' => $slot, 'user_id' => CURRENT_USER_ID, 'date' => $target_date]);
        }

        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'reset':
        // Reset a phantom-completed koma (completed with no segments) back to idle.
        // Only allowed when segments is empty so real work is never lost.
        if ($idx === -1) api_error('コマが見つかりません');
        $k = &$session['koma'][$idx];

        if (!empty($k['segments'])) {
            api_error('開始済みのコマはリセットできません');
        }

        $k['status']           = 'idle';
        $k['completed_at']     = null;
        $k['total_seconds']    = 0;
        $k['overtime_seconds'] = 0;

        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'close':
        // Manual abandon — marks as 'closed'
        $idx = ensure_koma($session, $slot);
        $k   = &$session['koma'][$idx];

        if (in_array($k['status'], ['completed', 'closed', 'auto_closed'])) {
            api_error('すでに終了しています');
        }

        // 中止と同時に押された入力の保存が前後しても落ちないよう、入力欄の値も受け取る
        if (isset($req['name']))       $k['name']       = mb_substr(trim($req['name']), 0, 200);
        if (isset($req['project_id'])) $k['project_id'] = koma_project_normalize($req['project_id']);

        close_open_segment($k['segments']);
        $elapsed = calc_elapsed($k['segments']);
        $k['total_seconds']    = $elapsed;
        $k['overtime_seconds'] = max(0, $elapsed - $koma_duration);
        $k['status']           = 'closed';
        $k['completed_at']     = now_iso();

        save_session($session);

        // 前の日のコマを中止したら、同じ内容を今日の空きコマへ転記する（#T-031）
        $extra = [];
        $today = today_str();
        if ($target_date < $today && koma_has_input($k)) {
            koma_carry_over($today);  // 引き継ぎ（#T-033）を先に済ませて、その後ろの空きに入れる
            $todaySession = load_session($today);
            // 画面で入力中（保存前）のコマは避ける
            $skip   = array_map('intval', is_array($req['busy_slots'] ?? null) ? $req['busy_slots'] : []);
            $copied = koma_put_input($todaySession, ['break_after' => false] + $k, null, $skip, SLOT_MAX);
            if ($copied !== null) {
                save_session($todaySession);
                $extra = ['copied' => $copied, 'copied_date' => $today];
            } else {
                $extra = ['copy_failed' => true];
            }
        }
        api_ok(['koma' => $k, 'date' => $target_date] + $extra);

    case 'clear_meta':
        // 開始していないコマの作業内容とプロジェクトを消す（#T-032）
        $idx = ensure_koma($session, $slot);
        $k   = &$session['koma'][$idx];

        if (!koma_is_unstarted($k)) {
            api_error('開始済みのコマは消せません');
        }

        $k['name']       = '';
        $k['project_id'] = '';

        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'update_meta':
        $idx = ensure_koma($session, $slot);
        $k   = &$session['koma'][$idx];

        if (isset($req['name'])) {
            $k['name'] = mb_substr(trim($req['name']), 0, 200);
        }
        if (isset($req['project_id'])) {
            $old = $k['project_id'];
            $k['project_id'] = koma_project_normalize($req['project_id']);
            if ($k['project_id'] !== $old && $k['project_id'] !== '') {
                push_project_history($k['project_id']);
            }
        }

        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'set_break':
        $idx = ensure_koma($session, $slot);
        $k   = &$session['koma'][$idx];
        $k['break_after'] = (bool)($req['value'] ?? false);
        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'notify_80min':
    case 'notify_100min':
        // Hook のみ。自動完了はしない（#I-004）。cron と二重に送らないよう、送信済みをコマに記録する
        if ($idx === -1) api_error('コマが見つかりません');
        $event = $action === 'notify_80min' ? 'koma_80min' : 'koma_100min';
        $k = &$session['koma'][$idx];
        // 別の画面で終わらせたコマ（統計からの修正など）には通知しない
        if (!koma_is_ended($k) && dispatch_koma_hook_once($k, $event, ['slot' => $slot, 'user_id' => CURRENT_USER_ID, 'date' => $target_date], load_config(), 3, 2)) {
            save_session($session);
        }
        api_ok(['date' => $target_date]);

    case 'round_to_100min':
        // Cap a completed koma's total_seconds to max_duration (100 min).
        if ($idx === -1) api_error('コマが見つかりません');
        $k = &$session['koma'][$idx];

        if (!in_array($k['status'], ['completed', 'closed', 'auto_closed'])) {
            api_error('完了済みコマのみ丸め可能です');
        }
        if ((int)$k['total_seconds'] <= $max_duration) {
            api_error('100分以下のため丸め不要です');
        }

        $k['total_seconds']    = $max_duration;
        $k['overtime_seconds'] = max(0, $max_duration - $koma_duration);

        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    case 'edit_koma':
        // 統計画面からの事後編集（#T-002）。時間は合計分数で直す。
        // つけっぱなしのコマ（実行中・超過中・停止中）は、status（completed / closed）を指定して終わらせる（#T-034）
        if ($idx === -1) api_error('コマが見つかりません');
        $k = &$session['koma'][$idx];
        $active = in_array($k['status'], ['running', 'paused', 'overtime']);
        if (!$active && !in_array($k['status'], ['completed', 'closed', 'auto_closed'])) {
            api_error('開始していないコマは編集できません');
        }
        $status = $req['status'] ?? null;
        if ($status !== null && !in_array($status, ['completed', 'closed'], true)) {
            api_error('状態は完了か中止を指定してください');
        }
        if ($active && $status === null) api_error('完了か中止を選んでください');
        $minutes = $req['total_minutes'] ?? null;
        if (!is_numeric($minutes) || (int)$minutes != $minutes || $minutes < 0 || $minutes >= KOMA_ANOMALY_MINUTES) {
            api_error('時間は0〜' . (KOMA_ANOMALY_MINUTES - 1) . '分の整数で入力してください');
        }

        // 最初の編集のときだけ元の値を残す（間違えて直したときに戻せるように）
        if (!array_key_exists('original_total_seconds', $k)) {
            $k['original_total_seconds'] = $active ? calc_elapsed($k['segments']) : (int)$k['total_seconds'];
        }
        if ($active) {
            $k['segments']     = trim_segments($k['segments'], (int)$minutes * 60);
            $last              = $k['segments'] ? end($k['segments']) : null;
            $k['completed_at'] = $last['end'] ?? now_iso();
            $k['status']       = $status;
        } elseif ($status === 'completed') {
            $k['status'] = 'completed';
        } elseif ($status === 'closed' && $k['status'] === 'completed') {
            $k['status'] = 'closed';  // もともと中止・自動中止のコマはそのまま
        }
        $k['total_seconds']    = (int)$minutes * 60;
        $k['overtime_seconds'] = max(0, $k['total_seconds'] - $koma_duration);
        if (isset($req['name']))       $k['name']       = mb_substr(trim($req['name']), 0, 200);
        if (isset($req['project_id'])) {
            $k['project_id'] = koma_project_normalize($req['project_id']);
            if ($k['project_id'] !== '') push_project_history($k['project_id']);
        }
        $k['edited_at'] = now_iso();

        save_session($session);
        api_ok(['koma' => $k, 'date' => $target_date]);

    default:
        api_error('unknown action: ' . $action);
}
