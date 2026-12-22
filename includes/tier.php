<?php
/**
 * Tier（#T-021）
 * Vault の 00-index/作業日.md から今週の Tier を読み（読み取り専用。md へは書き戻さない）、
 * チェック・メモ・Claude 使用量・リングフィットの状態を週ごとの JSON（data/tier/<週の始まり>.json）に保存する。
 */

require_once __DIR__ . '/data.php';
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/koma_stats.php';

define('TIER_DATA_DIR', __DIR__ . '/../data/tier');
define('TIER_MD_FILE', '00-index/作業日.md');
define('TIER_HOLIDAY_MD_FILE', '00-index/休日.md');
define('TIER_BLOCK_START', '<!-- time-manage:container-progress:start -->');
define('TIER_BLOCK_END', '<!-- time-manage:container-progress:end -->');
define('TIER_LIMIT', 6);                         // 一覧に出す未完了の数
define('TIER_SPARE_PREFIX', '【余力があれば】');
define('TIER_IMAGE_IDS', ['img1', 'img2', 'img3']);
define('TIER_RING_MAX', 2);                      // リングフィットは週2回
define('TIER_MEMO_MAX', 2000);
define('TIER_USAGE_MAX', 500);                   // 使用量の記録を残す件数
define('TIER_USAGE_DAYS', 14);                   // 使用量の推移を出す日数

/**
 * Vault のディレクトリ。config.json の tier_vault_dir（koma-web のルートからの相対パス）。
 * 本番は ../../vault-mirror（既定）。ローカルは data/config.json で上書きする。
 */
function tier_vault_dir(): string {
    $dir = load_config()['tier_vault_dir'] ?? '../../vault-mirror';
    if (!is_string($dir) || $dir === '') $dir = '../../vault-mirror';
    return rtrim(__DIR__ . '/../' . $dir, '/\\');
}

/** 項目の行のすぐ下に続く「タブ1段 + - info: / - project:」の行を項目に足す。その形でなければ false */
function tier_read_sub(string $line, array &$item): bool {
    if (!preg_match('/^\t- (info|project):(.*)$/u', $line, $m)) return false;
    $text = trim($m[2]);
    if ($text !== '') {
        if ($m[1] === 'info') $item['info'][] = $text;
        else $item['project'] = koma_project_normalize($text);
    }
    return true;
}

/**
 * 休日.md を読む。「### 見出し」の下の「- [ ] id:xxxx-題名」の行が項目。
 * id のない行も出す（id は空。チェックはできない）。
 */
function tier_read_holiday(): array {
    $path = tier_vault_dir() . '/' . TIER_HOLIDAY_MD_FILE;
    $text = is_file($path) ? file_get_contents($path) : false;
    if ($text === false) return ['ok' => false, 'error' => '休日.md が見つかりません'];

    $items = [];
    $group = '';
    $last  = null;
    foreach (preg_split('/\r\n|\r|\n/', $text) as $line) {
        if ($last !== null && tier_read_sub($line, $items[$last])) continue;
        $last = null;
        if (preg_match('/^###\s+(.+)$/u', $line, $m)) {
            $group = trim($m[1]);
        } elseif (preg_match('/^- \[([ xX])\]\s+(?:id:([0-9A-Za-z]{4})-)?(.+)$/u', $line, $m)) {
            $items[] = [
                'id'      => $m[2],
                'title'   => trim(preg_replace('/\s*✅\s*\d{4}-\d{2}-\d{2}\s*$/u', '', $m[3])),
                'done'    => $m[1] !== ' ',
                'group'   => $group,
                'spare'   => false,
                'image'   => false,
                'info'    => [],
                'project' => '',
            ];
            $last = count($items) - 1;
        }
    }
    return ['ok' => true, 'items' => $items];
}

/** 休日の状態（週をまたいで持つ。data/tier/holiday.json） */
function tier_holiday_load(): array {
    $data = json_read(TIER_DATA_DIR . '/holiday.json');
    return [
        'checks' => is_array($data['checks'] ?? null) ? $data['checks'] : [],
        'memos'  => is_array($data['memos'] ?? null) ? $data['memos'] : [],
    ];
}

function tier_holiday_save(array $state): bool {
    return tier_json_write(TIER_DATA_DIR . '/holiday.json', tier_state_export($state));
}

/** 余力の項目を出すか。今日の終わったコマが、その日の目標に届いたら出す（休みの日は目標0なので最初から。#T-040） */
function tier_spare_open(?string $today = null): bool {
    $today ??= (new DateTime('now', new DateTimeZone('Asia/Tokyo')))->format('Y-m-d');
    $config = load_config();
    $goal = koma_day_goal($today, koma_week_off_days($config['week_off_days'] ?? null), koma_calendar_load(), koma_day_goal_default($config['day_goal'] ?? null));
    $sum = 0.0;
    if (file_exists(session_data_path($today))) {
        foreach (load_session($today)['koma'] ?? [] as $k) {
            if (koma_is_ended($k)) $sum += koma_value($k);
        }
    }
    return $sum >= $goal - 0.0001;
}

/**
 * 日付の修正（#T-041）。$date は Y-m-d。もとの記録があれば時刻は残す。
 * 不正な日付・先の日付は null
 */
function tier_redate($date, ?string $oldIso): ?string {
    $tz = new DateTimeZone('Asia/Tokyo');
    if (!is_string($date) || !tier_valid_week($date) || $date > (new DateTime('now', $tz))->format('Y-m-d')) return null;
    $time = $oldIso ? (new DateTime($oldIso))->setTimezone($tz)->format('H:i:s') : '12:00:00';
    return (new DateTime("$date $time", $tz))->format('c');
}

/**
 * 作業日.md の Tier ブロックを読む。
 * 戻り値: ok / error / week（"Week1"）/ start / end（Y-m-d）/ items（id, title, done, spare, image, info）
 * info は項目行のすぐ下に続く「タブ1段 + - info: 本文」の行（説明。なければ空の配列）。
 */
function tier_read_md(?string $today = null): array {
    $path = tier_vault_dir() . '/' . TIER_MD_FILE;
    if (!is_file($path)) return ['ok' => false, 'error' => '作業日.md が見つかりません'];
    $text = file_get_contents($path);
    if ($text === false) return ['ok' => false, 'error' => '作業日.md を読めません'];
    $s = strpos($text, TIER_BLOCK_START);
    $e = $s === false ? false : strpos($text, TIER_BLOCK_END, $s);
    if ($s === false || $e === false) return ['ok' => false, 'error' => '作業日.md に Tier のブロックがありません'];
    $block = substr($text, $s + strlen(TIER_BLOCK_START), $e - $s - strlen(TIER_BLOCK_START));

    $items = [];
    $week  = null;
    $last  = null;   // 説明の行を受け付ける項目（直前が項目行か、その説明の行のときだけ）
    foreach (preg_split('/\r\n|\r|\n/', $block) as $line) {
        if ($last !== null && tier_read_sub($line, $items[$last])) continue;
        $last = null;
        // 行頭が「数字. [ ] / [x] id:xxxx-題名」の行だけ。字下げされた行（プールの中身）は対象外
        if (preg_match('/^\d+\.\s+\[([ xX])\]\s+id:([0-9A-Za-z]{4})-(.+)$/u', $line, $m)) {
            $title = trim(preg_replace('/\s*✅\s*\d{4}-\d{2}-\d{2}\s*$/u', '', $m[3]));
            $id    = $m[2];
            $items[] = [
                'id'    => $id,
                'title' => $title,
                'done'  => $m[1] !== ' ',
                'spare' => strpos($title, TIER_SPARE_PREFIX) === 0,
                'image' => in_array($id, TIER_IMAGE_IDS, true),
                'info'  => [],
                'project' => '',
            ];
            $last = count($items) - 1;
            continue;
        }
        // md は文章なので、数字の前後の空白の有無はゆるく受ける
        if ($week === null && preg_match('/(Week\d+)\s*の集計週は\s*(\d{2})-(\d{2})\s*〜\s*(\d{2})-(\d{2})/u', $line, $m)) {
            $week = $m;
        }
    }

    $tz    = new DateTimeZone('Asia/Tokyo');
    $now   = new DateTime($today ?? 'now', $tz);
    if ($week !== null) {
        // 年は書かれていないので、今日にいちばん近い年を選ぶ（年末年始をまたぐ週のため）
        $best = null;
        foreach ([-1, 0, 1] as $dy) {
            $y = (int)$now->format('Y') + $dy;
            $start = DateTime::createFromFormat('!Y-m-d', sprintf('%d-%s-%s', $y, $week[2], $week[3]), $tz);
            if (!$start) continue;
            $diff = abs($start->getTimestamp() - $now->getTimestamp());
            if ($best === null || $diff < $best[0]) $best = [$diff, $start];
        }
        $start = $best[1];
        $end   = (clone $start)->modify('+6 days');
        if ($end->format('m-d') !== $week[4] . '-' . $week[5]) {
            $end = DateTime::createFromFormat('!Y-m-d', $start->format('Y') . "-{$week[4]}-{$week[5]}", $tz);
            if ($end < $start) $end->modify('+1 year');
        }
        $label = $week[1];
    } else {
        // 📎 行がなければ、今日を含む日曜始まりの週にする
        $start = (clone $now)->setTime(0, 0)->modify('-' . (int)$now->format('w') . ' days');
        $end   = (clone $start)->modify('+6 days');
        $label = '今週';
    }

    return [
        'ok'    => true,
        'week'  => $label,
        'start' => $start->format('Y-m-d'),
        'end'   => $end->format('Y-m-d'),
        'items' => $items,
    ];
}

function tier_valid_week(string $start): bool {
    return (bool)preg_match('/^\d{4}-\d{2}-\d{2}$/', $start) && checkdate((int)substr($start, 5, 2), (int)substr($start, 8, 2), (int)substr($start, 0, 4));
}

function tier_state_path(string $start): string {
    return TIER_DATA_DIR . '/' . $start . '.json';
}

/** 週の状態を読む。ファイルがなければ空の状態（作らない） */
function tier_state_load(string $start): array {
    $empty = ['week_start' => $start, 'checks' => [], 'memos' => [], 'usage' => [], 'ring' => []];
    if (!tier_valid_week($start)) return $empty;
    $data = json_read(tier_state_path($start));
    if (!is_array($data)) return $empty;
    $state = array_merge($empty, array_intersect_key($data, $empty));
    foreach (['checks', 'memos', 'usage', 'ring'] as $k) {
        if (!is_array($state[$k])) $state[$k] = [];
    }
    $state['week_start'] = $start;
    return $state;
}

function tier_state_save(array $state): bool {
    $start = (string)($state['week_start'] ?? '');
    if (!tier_valid_week($start)) return false;
    return tier_json_write(tier_state_path($start), tier_state_export($state));
}

/** JSON に出す形。空の配列は {} ではなく [] になるので、checks と memos はオブジェクトにする */
function tier_state_export(array $state): array {
    $state['checks'] = (object)$state['checks'];
    $state['memos']  = (object)$state['memos'];
    return $state;
}

/** json_write() は配列しか受け取らず {} が [] になるので、オブジェクトを残して書く */
function tier_json_write(string $path, array $data): bool {
    $dir = dirname($path);
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
        koma_error('tier_json_write: cannot create directory', ['dir' => $dir]);
        return false;
    }
    $fp = fopen($path, 'c');
    if (!$fp) {
        koma_error('tier_json_write: cannot open file', ['path' => $path]);
        return false;
    }
    flock($fp, LOCK_EX);
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    return true;
}

/** 保存済みの週（新しい順） */
function tier_saved_weeks(): array {
    $weeks = [];
    foreach (glob(TIER_DATA_DIR . '/*.json') ?: [] as $f) {
        $w = basename($f, '.json');
        if (tier_valid_week($w)) $weeks[] = $w;
    }
    rsort($weeks);
    return $weeks;
}

/**
 * $exceptWeek 以外の週に記録した使用量（古い順。#T-028）。週が変わっても前の値が見えるようにする。
 * 直近 TIER_USAGE_DAYS 日の分を返し、その期間に1件もなければ最後の1件だけを返す。
 */
function tier_usage_past(string $exceptWeek, ?string $today = null): array {
    $tz    = new DateTimeZone('Asia/Tokyo');
    $since = (new DateTime($today ?? 'now', $tz))->setTime(0, 0)->modify('-' . (TIER_USAGE_DAYS - 1) . ' days')->getTimestamp();
    $all = [];
    foreach (tier_saved_weeks() as $week) {
        if ($week === $exceptWeek) continue;
        foreach (tier_state_load($week)['usage'] as $u) {
            if (isset($u['t'], $u['pct'])) $all[] = $u;
        }
    }
    usort($all, fn($a, $b) => strtotime($a['t']) <=> strtotime($b['t']));
    $recent = array_values(array_filter($all, fn($u) => strtotime($u['t']) >= $since));
    return $recent ?: array_slice($all, -1);
}

/** 完了か（md で [x]、または JSON の checks にある） */
function tier_item_done(array $item, array $state): bool {
    return $item['done'] || isset($state['checks'][$item['id']]);
}

/** 週の進捗: Tier の項目（余力・画像整理は除く）のうち完了した数 */
function tier_progress(array $items, array $state): array {
    $all  = array_values(array_filter($items, fn($it) => !$it['spare'] && !$it['image']));
    $done = count(array_filter($all, fn($it) => tier_item_done($it, $state)));
    $total = count($all);
    return ['done' => $done, 'total' => $total, 'pct' => $total ? (int)round($done / $total * 100) : 0];
}

function tier_now_iso(): string {
    return (new DateTime('now', new DateTimeZone('Asia/Tokyo')))->format('c');
}
