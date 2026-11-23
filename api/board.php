<?php
/**
 * ボード API。ログイン認証（auth_require_api）。
 * GET  ?icon=<folder>         アイコンの PNG を返す
 * POST JSON: { action, folder, ...params }
 *   post        { kind, body, target?, choice?, to?, ai?, after? }  受付箱に投稿する（RULES.md「受付箱」）
 *   unpost      { file }          取り込まれる前の投稿を取り消す
 *   hide        { days? }         非表示にする（days があればその日数だけ）
 *   show                          非表示をやめる
 *   icon        { data }          アイコンを保存する（data:image/png;base64、正方形）
 *   icon_delete                   アイコンを外す
 *   freeze      { reason? }       プロジェクトのフォルダに FROZEN.md を置く
 * 応答は { ok, inbox, prefs, icon（そのフォルダのアイコンの版。なければ null） } か { ok:false, error }。
 */

require_once __DIR__ . '/../includes/data.php';
require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/logger.php';
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/board.php';
auth_require_api();
if (!auth_is_local()) board_api_error_early();

function board_api_error_early(): void { http_response_code(404); exit; }

function board_api_error(string $message, int $code = 400): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

/** ボードに出ているプロジェクトのフォルダだけを受け付ける */
function board_need_folder($folder): string {
    if (!board_valid_folder($folder) || !is_file(board_root() . '/' . $folder . '/.ai-docs/backlog.md')) board_api_error('unknown folder');
    return $folder;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['icon'])) {
    $f = $_GET['icon'];
    if (!board_valid_folder($f) || !is_file(board_icon_path($f))) { http_response_code(404); exit; }
    header('Content-Type: image/png');
    header('Cache-Control: private, max-age=31536000, immutable');   // URL に ?v=更新時刻 を付けて呼ぶ
    readfile(board_icon_path($f));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') board_api_error('POST only', 405);
$body = json_decode(file_get_contents('php://input'), true);
if (!is_array($body)) board_api_error('invalid json');
$action = is_string($body['action'] ?? null) ? $body['action'] : '';
$folder = board_need_folder($body['folder'] ?? null);
$prefs  = board_prefs_load();

switch ($action) {
    case 'post':
        $err = board_inbox_post($folder, (string)($body['kind'] ?? ''), $body);
        if ($err) board_api_error($err);
        break;
    case 'unpost':
        if (!board_inbox_delete($folder, (string)($body['file'] ?? ''))) board_api_error('取り消せませんでした（もう取り込まれたかもしれません）', 404);
        break;
    case 'hide':
        $days = $body['days'] ?? null;
        if ($days !== null && (!is_int($days) || $days < 1 || $days > 365)) board_api_error('days は 1〜365 です');
        $prefs['hidden'][$folder] = $days === null ? 'forever' : time() + $days * 86400;
        if (!board_prefs_save($prefs)) board_api_error('保存に失敗しました', 500);
        break;
    case 'show':
        unset($prefs['hidden'][$folder]);
        if (!board_prefs_save($prefs)) board_api_error('保存に失敗しました', 500);
        break;
    case 'icon':
        $err = board_icon_save($folder, (string)($body['data'] ?? ''));
        if ($err) board_api_error($err);
        break;
    case 'icon_delete':
        if (is_file(board_icon_path($folder))) unlink(board_icon_path($folder));
        break;
    case 'freeze':
        $err = board_freeze($folder, (string)($body['reason'] ?? ''));
        if ($err) board_api_error($err, 500);
        break;
    default:
        board_api_error('unknown action');
}

header('Content-Type: application/json; charset=utf-8');
echo json_encode(['ok' => true, 'inbox' => board_inbox_list(), 'prefs' => board_prefs_load(), 'icon' => board_icon_versions([$folder])[$folder] ?? null], JSON_UNESCAPED_UNICODE);
