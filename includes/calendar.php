<?php
/**
 * 休み・稼働日の日付単位の例外（#T-014）と、日ごとの目標コマ数・週の目標の上書き（#T-025）
 * - 保存先は data/calendar.json（git 管理外・HTTP 遮断済み）。形式: {"2026-10-15": "work", "2026-10-17": "off", "2026-10-18": 8}
 * - 値は "off"（休み）/ "work"（稼働。目標は既定）/ 整数（稼働。その日の目標コマ数）。曜日の既定（config.json の week_off_days）より日付の値が優先する
 * - 例外を消す（＝既定に戻す）ときはキーを消す
 * - 週の目標の上書きは data/week_goals.json（{"<週の日曜>": 40}）。上書きがなければ週の目標は日ごとの目標の合算
 */

require_once __DIR__ . '/data.php';

define('KOMA_CALENDAR_PATH', __DIR__ . '/../data/calendar.json');
const KOMA_DAY_TYPES = ['off', 'work'];
const KOMA_CALENDAR_MAX_ENTRIES = 5000;   // ファイルが際限なく増えないための上限
define('KOMA_WEEK_GOALS_PATH', __DIR__ . '/../data/week_goals.json');
const KOMA_DAY_GOAL_DEFAULT = 6;     // 作業日の既定の目標コマ数（設定の day_goal がなければこれ）
const KOMA_DAY_GOAL_MIN     = 1;
const KOMA_DAY_GOAL_MAX     = 24;
const KOMA_WEEK_GOAL_MIN    = 1;
const KOMA_WEEK_GOAL_MAX    = 200;

/** 目標コマ数として正しい整数か（整数・数字だけの文字列を受け付ける）。正しければ int、違えば null */
function koma_goal_int($v, int $min, int $max): ?int {
    if (is_string($v) && preg_match('/^\s*\d+\s*$/', $v)) $v = (int)$v;
    if (is_float($v) && floor($v) === $v) $v = (int)$v;
    if (!is_int($v)) return null;
    return ($v >= $min && $v <= $max) ? $v : null;
}

/** 作業日の既定の目標コマ数（config の day_goal。不正値はデフォルト） */
function koma_day_goal_default($v): int {
    return koma_goal_int($v, KOMA_DAY_GOAL_MIN, KOMA_DAY_GOAL_MAX) ?? KOMA_DAY_GOAL_DEFAULT;
}

function koma_calendar_valid_date(string $date): bool {
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m)) return false;
    return checkdate((int)$m[2], (int)$m[3], (int)$m[1]);
}

/** 日付の例外の一覧（日付 => 'off' | 'work' | 目標コマ数の int、日付順）。ファイルがない・壊れた値は無視する */
function koma_calendar_load(): array {
    $raw = json_read(KOMA_CALENDAR_PATH);
    if (!is_array($raw)) return [];
    $out = [];
    foreach ($raw as $date => $type) {
        if (!is_string($date) || !koma_calendar_valid_date($date)) continue;
        if (in_array($type, KOMA_DAY_TYPES, true)) $out[$date] = $type;
        elseif (($g = koma_goal_int($type, KOMA_DAY_GOAL_MIN, KOMA_DAY_GOAL_MAX)) !== null) $out[$date] = $g;
    }
    ksort($out);
    return $out;
}

/**
 * 1日の種類を登録する。$type は 'off'（休み）/ 'work'（稼働）/ 'default'（例外を消して曜日の既定に戻す）。
 * $goal はその日の目標コマ数（type が work のときだけ。null なら既定の目標）。目標を入れた日は稼働日になる。
 * 成功時は null、失敗時はエラーメッセージを返す。
 */
function koma_calendar_set(string $date, string $type, $goal = null): ?string {
    if (!koma_calendar_valid_date($date)) return '日付は YYYY-MM-DD で指定してください';
    if ($type !== 'default' && !in_array($type, KOMA_DAY_TYPES, true)) return "type は off / work / default のいずれかです";
    $value = $type;
    if ($goal !== null) {
        if ($type !== 'work') return '目標コマ数は type が work のときだけ指定できます';
        $value = koma_goal_int($goal, KOMA_DAY_GOAL_MIN, KOMA_DAY_GOAL_MAX);
        if ($value === null) return '目標コマ数は ' . KOMA_DAY_GOAL_MIN . '〜' . KOMA_DAY_GOAL_MAX . ' の整数で指定してください';
    }
    $cal = koma_calendar_load();
    if ($type === 'default') {
        unset($cal[$date]);
    } else {
        if (!isset($cal[$date]) && count($cal) >= KOMA_CALENDAR_MAX_ENTRIES) return '登録できる日数の上限に達しています';
        $cal[$date] = $value;
    }
    ksort($cal);
    return json_write(KOMA_CALENDAR_PATH, $cal) ? null : '保存に失敗しました';
}

/** その日が休みか。日付の例外 → 曜日の既定（$offDays: 0=日〜6=土）の順で判定する。$calendar は koma_calendar_load() の値 */
function koma_day_is_off(string $date, array $offDays, array $calendar): bool {
    if (isset($calendar[$date])) return $calendar[$date] === 'off';
    $dow = (int)(new DateTime($date, new DateTimeZone('Asia/Tokyo')))->format('w');
    return in_array($dow, $offDays, true);
}

/** その日の目標コマ数。休みは 0、日付で目標を登録した日はその値、それ以外の稼働日は既定（$defaultGoal） */
function koma_day_goal(string $date, array $offDays, array $calendar, int $defaultGoal): int {
    if (koma_day_is_off($date, $offDays, $calendar)) return 0;
    return is_int($calendar[$date] ?? null) ? $calendar[$date] : $defaultGoal;
}

/** 週の目標の上書きの一覧（週の日曜 => 目標コマ数）。日曜でない日付・壊れた値は無視する */
function koma_week_goals_load(): array {
    $raw = json_read(KOMA_WEEK_GOALS_PATH);
    if (!is_array($raw)) return [];
    $out = [];
    foreach ($raw as $date => $goal) {
        if (!is_string($date) || !koma_calendar_valid_date($date)) continue;
        if ((int)(new DateTime($date, new DateTimeZone('Asia/Tokyo')))->format('w') !== 0) continue;
        if (($g = koma_goal_int($goal, KOMA_WEEK_GOAL_MIN, KOMA_WEEK_GOAL_MAX)) !== null) $out[$date] = $g;
    }
    ksort($out);
    return $out;
}

/**
 * 週の目標を上書きする。$weekStart は週の日曜。$goal が null なら上書きを消す（日ごとの目標の合算に戻る）。
 * 成功時は null、失敗時はエラーメッセージを返す。
 */
function koma_week_goal_set(string $weekStart, $goal): ?string {
    if (!koma_calendar_valid_date($weekStart) || (int)(new DateTime($weekStart, new DateTimeZone('Asia/Tokyo')))->format('w') !== 0) {
        return '週は日曜の日付（YYYY-MM-DD）で指定してください';
    }
    $goals = koma_week_goals_load();
    if ($goal === null) {
        unset($goals[$weekStart]);
    } else {
        $g = koma_goal_int($goal, KOMA_WEEK_GOAL_MIN, KOMA_WEEK_GOAL_MAX);
        if ($g === null) return '週の目標コマ数は ' . KOMA_WEEK_GOAL_MIN . '〜' . KOMA_WEEK_GOAL_MAX . ' の整数で指定してください';
        if (!isset($goals[$weekStart]) && count($goals) >= KOMA_CALENDAR_MAX_ENTRIES) return '登録できる週の上限に達しています';
        $goals[$weekStart] = $g;
    }
    return json_write(KOMA_WEEK_GOALS_PATH, $goals) ? null : '保存に失敗しました';
}
