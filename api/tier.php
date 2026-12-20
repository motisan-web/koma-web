<?php
/**
 * Tier API（#T-021）。ログイン認証（auth_require_api）。
 * POST JSON: { action, week, ...params }
 *   week は画面を開いたときの週の始まり（Y-m-d）。作業日.md の週が変わっていたら 409 にして、古い画面から新しい週へ書かないようにする。
 * actions:
 *   check   { id }        完了にする（done_at を記録）
 *   uncheck { id }        完了を取り消す（画像整理の取り消しで使う）
 *   memo    { id, text }  メモを保存（空文字で消す）
 *   usage   { pct }       Claude 使用量（0〜100）を記録に足す
 *   ring_add              リングフィットを今の時刻で記録（週2回まで）
 *   ring_remove { index } リングフィットの記録を消す（あとの記録は繰り上がる）
 *   set_date { id, date }  完了日を直す・付け忘れを足す（date が null なら取り消す。#T-041）
 *   ring_set { dates }     リングフィットの記録を日付の一覧に置き換える
 *   refresh                何も変えずに状態を返す
 * mode: 'holiday' を付けると休日.md の項目が対象（week は不要。check / uncheck / memo / set_date / refresh だけ）。
 * 応答は { ok, state, spareOpen }。
 */

require_once __DIR__ . '/../includes/data.php';
require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/logger.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/tier.php';
auth_require_api();

header('Content-Type: application/json; charset=utf-8');

function tier_api_error(string $message, int $code = 400): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') tier_api_error('POST only', 405);
$body = json_decode(file_get_contents('php://input'), true);
if (!is_array($body)) tier_api_error('invalid json');
$action = is_string($body['action'] ?? null) ? $body['action'] : '';

$holiday = ($body['mode'] ?? '') === 'holiday';
if ($holiday) {
    if (!in_array($action, ['check', 'uncheck', 'memo', 'set_date', 'refresh'], true)) tier_api_error('unknown action');
    $md = tier_read_holiday();
    if (!$md['ok']) tier_api_error($md['error'], 500);
    $state = tier_holiday_load();
    $ids   = array_column(array_filter($md['items'], fn($it) => $it['id'] !== ''), null, 'id');
} else {
    $md = tier_read_md();
    if (!$md['ok']) tier_api_error($md['error'], 500);
    if (($body['week'] ?? null) !== $md['start']) tier_api_error('週が変わりました。ページを読み込み直してください', 409);
    $state = tier_state_load($md['start']);
    $ids   = array_column($md['items'], null, 'id');
}

function tier_need_item(array $ids, $id): array {
    if (!is_string($id) || !isset($ids[$id])) tier_api_error('unknown id');
    return $ids[$id];
}

switch ($action) {
    case 'check': {
        $item = tier_need_item($ids, $body['id'] ?? null);
        if (!$item['done'] && !isset($state['checks'][$item['id']])) {
            $state['checks'][$item['id']] = ['done_at' => tier_now_iso()];
        }
        break;
    }
    case 'uncheck': {
        $item = tier_need_item($ids, $body['id'] ?? null);
        unset($state['checks'][$item['id']]);   // md で [x] のものは md が正なので戻らない
        break;
    }
    case 'memo': {
        $item = tier_need_item($ids, $body['id'] ?? null);
        $text = is_string($body['text'] ?? null) ? trim($body['text']) : '';
        if (mb_strlen($text) > TIER_MEMO_MAX) tier_api_error('メモは' . TIER_MEMO_MAX . '文字までです');
        if ($text === '') unset($state['memos'][$item['id']]);
        else $state['memos'][$item['id']] = $text;
        break;
    }
    case 'usage': {
        $pct = $body['pct'] ?? null;
        if (!is_int($pct) || $pct < 0 || $pct > 100) tier_api_error('pct は 0〜100 の整数です');
        $state['usage'][] = ['t' => tier_now_iso(), 'pct' => $pct];
        $state['usage'] = array_slice($state['usage'], -TIER_USAGE_MAX);
        break;
    }
    case 'ring_add': {
        if (count($state['ring']) >= TIER_RING_MAX) tier_api_error('今週のリングフィットは記録済みです');
        $state['ring'][] = ['t' => tier_now_iso()];
        break;
    }
    case 'ring_remove': {
        $i = $body['index'] ?? null;
        if (!is_int($i) || !isset($state['ring'][$i])) tier_api_error('invalid index');
        array_splice($state['ring'], $i, 1);
        break;
    }
    case 'set_date': {
        $item = tier_need_item($ids, $body['id'] ?? null);
        if ($item['done']) tier_api_error('md で完了にした項目は直せません');
        if (($body['date'] ?? null) === null) {
            unset($state['checks'][$item['id']]);
            break;
        }
        $iso = tier_redate($body['date'], $state['checks'][$item['id']]['done_at'] ?? null);
        if ($iso === null) tier_api_error('今日までの日付を指定してください');
        $state['checks'][$item['id']] = ['done_at' => $iso];
        break;
    }
    case 'ring_set': {
        $dates = $body['dates'] ?? null;
        if (!is_array($dates) || count($dates) > TIER_RING_MAX) tier_api_error('invalid dates');
        $ring = [];
        foreach (array_values($dates) as $i => $d) {
            if ($d === null) continue;
            $iso = tier_redate($d, $state['ring'][$i]['t'] ?? null);
            if ($iso === null) tier_api_error('今日までの日付を指定してください');
            $ring[] = ['t' => $iso];
        }
        usort($ring, fn($a, $b) => strtotime($a['t']) <=> strtotime($b['t']));
        $state['ring'] = $ring;
        break;
    }
    case 'refresh':
        break;
    default:
        tier_api_error('unknown action');
}

if ($action !== 'refresh' && !($holiday ? tier_holiday_save($state) : tier_state_save($state))) tier_api_error('保存に失敗しました', 500);
echo json_encode(['ok' => true, 'state' => tier_state_export($state), 'spareOpen' => tier_spare_open()], JSON_UNESCAPED_UNICODE);
