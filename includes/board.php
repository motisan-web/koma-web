<?php
/**
 * ボード（プロジェクト横断の backlog ビュワー）
 * 各プロジェクトの .ai-docs/backlog.md・CURRENT.md・CLAUDE.md を読み取り専用で読み、
 * ボードからの投稿（受付箱）・アイコン・非表示の設定を data/board/ に置く。
 * 記法の正本は ~/.claude/project-docs/RULES.md。読めない書き方は「未分類」（lane=none）として受け流す。
 */

require_once __DIR__ . '/data.php';
require_once __DIR__ . '/config.php';

define('BOARD_DATA_DIR', __DIR__ . '/../data/board');
define('BOARD_INBOX_DIR', BOARD_DATA_DIR . '/inbox');
define('BOARD_ICON_DIR', BOARD_DATA_DIR . '/icons');
define('BOARD_PREFS', BOARD_DATA_DIR . '/prefs.json');
define('BOARD_CACHE', BOARD_DATA_DIR . '/cache.json');
define('BOARD_SEEN', BOARD_DATA_DIR . '/seen.json');   // git で年齢が分からない項目を、ボードが最初に見た時刻
define('BOARD_LANES', ['ai', 'ask', 'design', 'me', 'wait', 'hold']);
define('BOARD_SKIP', ['mp-daima-jin' => 'プロジェクトにしない（todo はポートフォリオ・MP 側が持つ）']);
// このトレーラーを含むコミット（記法の一括書き換えなど）は、項目の経過日数の計算で無視する
define('BOARD_IGNORE_TRAILER', 'Board-Ignore:');
define('BOARD_POST_MAX', 20000);
define('BOARD_ICON_MAX_BYTES', 400 * 1024);
define('BOARD_ICON_MAX_PX', 512);

/** プロジェクトを並べているフォルダ。config.json の board_projects_dir（koma-web のルートからの相対）。既定は1つ上 */
function board_root(): string {
    $dir = load_config()['board_projects_dir'] ?? '..';
    if (!is_string($dir) || $dir === '') $dir = '..';
    $p = realpath(__DIR__ . '/../' . $dir);
    return $p === false ? '' : str_replace('\\', '/', $p);
}

/**
 * プロジェクトの識別子として受け付ける形。ルート直下のフォルダ名か、まとめ用のフォルダの中の「親/子」（1段まで）。
 * .. や \ は通さない
 */
function board_valid_folder($f): bool {
    return is_string($f) && preg_match('#^[A-Za-z0-9][A-Za-z0-9._-]{0,63}(/[A-Za-z0-9][A-Za-z0-9._-]{0,63})?$#', $f) && !str_contains($f, '..');
}

/** git をシェルを通さずに呼ぶ */
function board_git(string $dir, array $args): string {
    $p = @proc_open(array_merge(['git', '-C', $dir], $args), [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    if (!is_resource($p)) return '';
    $out = stream_get_contents($pipes[1]);
    fclose($pipes[1]); fclose($pipes[2]);
    proc_close($p);
    return (string)$out;
}

function board_days_since(?int $ts, int $today0): ?int {
    if (!$ts) return null;
    $d = (new DateTimeImmutable('@' . $ts))->setTimezone(new DateTimeZone(date_default_timezone_get()))->setTime(0, 0)->getTimestamp();
    return max(0, (int)round(($today0 - $d) / 86400));
}

/** HEAD のコミット（git を起動せずに .git から読む。読めなければ空） */
function board_head(string $dir): string {
    $git = "$dir/.git"; $common = $git;
    if (is_file($git)) {   // worktree: .git は「gitdir: <本体の .git/worktrees/名前>」の1行
        if (!preg_match('/^gitdir:\s*(.+)$/m', (string)@file_get_contents($git), $g)) return '';
        $git = trim($g[1]);
        $abs = fn(string $p): bool => (bool)preg_match('#^([A-Za-z]:)?/#', str_replace('\\', '/', $p));
        if (!$abs($git)) $git = "$dir/$git";
        $cd = @file_get_contents("$git/commondir");
        $common = $cd === false ? $git : ($abs(trim($cd)) ? trim($cd) : "$git/" . trim($cd));
    }
    $h = @file_get_contents("$git/HEAD");
    if ($h === false) return '';
    $h = trim($h);
    if (!str_starts_with($h, 'ref: ')) return $h;
    $ref = substr($h, 5);
    $v = @file_get_contents("$common/$ref");
    if ($v !== false) return trim($v);
    $packed = @file_get_contents("$common/packed-refs");
    if ($packed !== false && preg_match('/^([0-9a-f]{40}) ' . preg_quote($ref, '/') . '$/m', $packed, $m)) return $m[1];
    return $ref;
}

/** backlog.md を項目の配列にする */
function board_parse_backlog(string $text): array {
    $items = []; $cur = null; $group = '';
    foreach (explode("\n", str_replace("\r", '', $text)) as $line) {
        if (preg_match('/^### (.+)/u', $line, $m)) { $group = trim($m[1]); $cur = null; continue; }
        if (preg_match('/^## /u', $line)) { $group = ''; $cur = null; continue; }
        if (preg_match('/^- \[ \] ([A-Z]+-[0-9]+)(.*)$/u', $line, $m)) {
            $rest = trim($m[2]); $lane = 'none'; $wait = [];
            if (preg_match('/^#(ai|ask|design|me|hold|wait)(?:\(([A-Z0-9,\- ]+)\))?\s+(.*)$/u', $rest, $l)) {
                $lane = $l[1];
                $wait = $l[2] !== '' ? array_values(array_filter(array_map('trim', explode(',', $l[2])))) : [];
                $rest = $l[3];
            }
            $cur = $m[1];
            $items[$cur] = ['id' => $cur, 'lane' => $lane, 'wait' => $wait, 'title' => $rest, 'group' => $group, 'lines' => []];
            continue;
        }
        if ($cur !== null && preg_match('/^\s+- (.*)$/u', $line, $m)) {
            if (preg_match('/^([^:：]{1,12})[:：]\s*(.*)$/u', $m[1], $kv)) $items[$cur]['lines'][] = [$kv[1], $kv[2]];
            else $items[$cur]['lines'][] = ['', $m[1]];
            continue;
        }
        if (trim($line) !== '') $cur = null;
    }
    return array_values($items);
}

/** 項目ごとの「最後に動いた日」（コミット済みの backlog で、その ID の行を最後に変えた日）。BOARD_IGNORE_TRAILER のコミットは飛ばす */
function board_item_ages(string $dir): array {
    $args = ['blame', '--line-porcelain'];
    foreach (preg_split('/\s+/', trim(board_git($dir, ['log', '--format=%H', '--fixed-strings', '--grep=' . BOARD_IGNORE_TRAILER, '--', '.ai-docs/backlog.md']))) as $h) {
        if (preg_match('/^[0-9a-f]{40}$/', $h)) { $args[] = '--ignore-rev'; $args[] = $h; }
    }
    $blame = board_git($dir, array_merge($args, ['HEAD', '--', '.ai-docs/backlog.md']));
    $age = []; $t = null;
    foreach (explode("\n", $blame) as $bl) {
        if (str_starts_with($bl, 'author-time ')) $t = (int)substr($bl, 12);
        elseif (str_starts_with($bl, "\t") && preg_match('/^\t- \[ \] ([A-Z]+-[0-9]+)/', $bl, $m)) $age[$m[1]] = $t;
    }
    return $age;
}

/** Markdown の「## 見出し」の下の箇条書き */
function board_md_list(string $text, string $heading): array {
    $out = [];
    if (!preg_match('/^## ' . preg_quote($heading, '/') . '\n(.*?)(\n## |\z)/msu', $text, $m)) return $out;
    foreach (explode("\n", $m[1]) as $l) {
        if (preg_match('/^- (.+)/u', $l, $a) && !preg_match('/^（?なし/u', trim($a[1]))) $out[] = trim($a[1]);
    }
    return $out;
}

/** Obsidian の 04-projects から project_id → project_name */
function board_project_names(): array {
    $vault = load_config()['board_vault_projects_dir'] ?? 'C:/dev/obsidian-vault/04-projects';
    $names = [];
    if (!is_string($vault) || !is_dir($vault)) return $names;
    foreach (glob($vault . '/*.md') ?: [] as $f) {
        $t = (string)file_get_contents($f, false, null, 0, 2000);
        if (preg_match('/^project_id:\s*(\S+)/m', $t, $a) && preg_match('/^project_name:\s*(.+)$/mu', $t, $b) && trim($b[1]) !== '') $names[$a[1]] = trim($b[1]);
    }
    return $names;
}

/** プロジェクト1つ分を読む（git を呼ぶので重い。board_scan がキャッシュする） */
function board_read_project(string $dir, string $folder, array $names, int $today0): array {
    $items = board_parse_backlog((string)file_get_contents("$dir/.ai-docs/backlog.md"));
    $age = board_item_ages($dir);
    // git で分からない項目（未コミット・git 管理外の backlog）は、ボードが最初に見た時刻から数える
    $seen = json_read(BOARD_SEEN) ?? []; $seenBefore = $seen;
    foreach ($items as &$it) {
        if (!isset($age[$it['id']])) $age[$it['id']] = $seen[$folder][$it['id']] ??= time();
        $it['days'] = board_days_since($age[$it['id']], $today0);
    }
    unset($it);
    if ($seen !== $seenBefore) json_write(BOARD_SEEN, $seen);
    $cur = is_file("$dir/.ai-docs/CURRENT.md") ? str_replace("\r", '', (string)file_get_contents("$dir/.ai-docs/CURRENT.md")) : '';
    $purpose = ''; $title = null;
    foreach (['AGENTS.md', 'CLAUDE.md'] as $cf) {
        if (!is_file("$dir/$cf")) continue;
        $t = str_replace("\r", '', (string)file_get_contents("$dir/$cf"));
        if ($title === null && preg_match('/^# (.+)$/mu', $t, $h) && !preg_match('/^(AGENTS|CLAUDE)\.md$/i', trim($h[1]))) $title = trim(preg_replace('/\s*-\s*CLAUDE\.md$/', '', $h[1]));
        if ($purpose === '' && preg_match('/^## 目的\n(.*?)(\n## |\z)/msu', $t, $m)) $purpose = trim($m[1]);
    }
    return ['items' => $items, 'inProgress' => board_md_list($cur, '進行中'), 'next' => board_md_list($cur, '次にやること'), 'purpose' => $purpose, 'title' => $title];
}

/**
 * 全プロジェクトを読む。
 * 戻り値: projects（backlog のあるもの）/ others（凍結・未移行・対象外。名前と最終コミットだけ）/ root
 * backlog・CURRENT・CLAUDE の更新時刻と HEAD が同じなら、前回の結果（data/board/cache.json）を使う。
 */
function board_scan(): array {
    $root = board_root();
    if ($root === '') return ['projects' => [], 'others' => [], 'root' => ''];
    $today0 = (new DateTimeImmutable('today'))->getTimestamp();
    $cache = json_read(BOARD_CACHE) ?? [];
    $fresh = [];
    $names = null;
    $projects = []; $others = [];
    // ルート直下と、まとめ用のフォルダ（.ai-docs・*.pj・FROZEN.md を持たず、中に backlog のあるプロジェクトがある）の中を1段
    $dirs = [];
    foreach (glob($root . '/*', GLOB_ONLYDIR) ?: [] as $dir) {
        $b = basename($dir);
        if (str_starts_with($b, '_') || str_starts_with($b, '.') || !board_valid_folder($b)) continue;
        $dirs[$b] = $dir;
        if (is_dir("$dir/.ai-docs") || is_dir("$dir/.claude-codex") || is_file("$dir/FROZEN.md") || isset(BOARD_SKIP[$b]) || glob("$dir/*.pj")) continue;
        foreach (glob("$dir/*/.ai-docs/backlog.md") ?: [] as $bl) {
            $c = basename(dirname($bl, 2));
            if (!str_starts_with($c, '_') && board_valid_folder("$b/$c")) $dirs["$b/$c"] = dirname($bl, 2);
        }
    }
    foreach ($dirs as $folder => $dir) {
        $folder = (string)$folder;
        $pj = null; $host = null;
        foreach (glob("$dir/*.pj") ?: [] as $m) {
            if (preg_match('/^([^@]+)(?:@(.+))?\.pj$/', basename($m), $a)) { $pj = $a[1]; $host = $a[2] ?? null; }
        }
        $base = ['folder' => $folder, 'pj' => $pj, 'host' => $host, 'group' => str_contains($folder, '/') ? dirname($folder) : null];
        if (isset(BOARD_SKIP[$folder])) { $others[] = $base + ['name' => $folder, 'state' => 'skip', 'note' => BOARD_SKIP[$folder]]; continue; }
        if (is_file("$dir/FROZEN.md")) { $others[] = $base + ['name' => $folder, 'state' => 'frozen', 'note' => trim(str_replace("\r", '', (string)file_get_contents("$dir/FROZEN.md")))]; continue; }
        if (is_dir("$dir/.claude-codex") && !is_dir("$dir/.ai-docs")) { $others[] = $base + ['name' => $folder, 'state' => 'legacy', 'note' => '旧形式（.claude-codex）']; continue; }
        if (!is_file("$dir/.ai-docs/backlog.md")) continue;

        $key = implode('|', [board_head($dir), date('Y-m-d', $today0), @filemtime("$dir/.ai-docs/backlog.md"), @filemtime("$dir/.ai-docs/CURRENT.md"), @filemtime("$dir/CLAUDE.md"), @filemtime("$dir/AGENTS.md")]);
        if (($cache[$folder]['key'] ?? null) === $key) {
            $data = $cache[$folder]['data'];
        } else {
            $names ??= board_project_names();
            $data = board_read_project($dir, $folder, $names, $today0);
            $data['pjName'] = $pj && isset($names[$pj]) ? $names[$pj] : null;
            $data['lastDays'] = board_days_since((int)trim(board_git($dir, ['log', '-1', '--format=%ct'])) ?: null, $today0);
        }
        $fresh[$folder] = ['key' => $key, 'data' => $data];
        // まとめ用のフォルダの中のもの（実験のランなど）は、見出しより子フォルダの名前のほうが見分けやすい
        $name = $data['pjName'] ?? (str_contains($folder, '/') ? basename($folder) : null) ?? $data['title'] ?? $folder;
        $projects[] = $base + ['name' => $name] + array_diff_key($data, ['title' => 1, 'pjName' => 1]);
    }
    if ($fresh !== $cache) json_write(BOARD_CACHE, $fresh);
    return ['projects' => $projects, 'others' => $others, 'root' => $root];
}

/* ---------- 受付箱 ---------- */

/** 投稿の一覧（まだ Claude が取り込んでいないもの）。folder → [{file, kind, target, ...}] */
function board_inbox_list(): array {
    $out = [];
    foreach (array_merge(glob(BOARD_INBOX_DIR . '/*', GLOB_ONLYDIR) ?: [], glob(BOARD_INBOX_DIR . '/*/*', GLOB_ONLYDIR) ?: []) as $d) {
        $folder = substr(str_replace('\\', '/', $d), strlen(BOARD_INBOX_DIR) + 1);
        if (!board_valid_folder($folder)) continue;
        foreach (glob("$d/*.md") ?: [] as $f) {
            $t = str_replace("\r", '', (string)file_get_contents($f));
            $meta = []; $body = $t;
            if (preg_match('/^---\n(.*?)\n---\n?(.*)$/s', $t, $m)) {
                foreach (explode("\n", $m[1]) as $l) if (preg_match('/^([a-z]+):\s*(.*)$/', $l, $kv)) $meta[$kv[1]] = $kv[2];
                $body = $m[2];
            }
            $out[$folder][] = ['file' => basename($f), 'kind' => $meta['kind'] ?? '', 'target' => $meta['target'] ?? '', 'choice' => $meta['choice'] ?? '',
                'to' => $meta['to'] ?? '', 'ai' => ($meta['ai'] ?? '') === 'true', 'after' => $meta['after'] ?? '', 'created' => $meta['created'] ?? '', 'body' => trim($body)];
        }
        if (isset($out[$folder])) usort($out[$folder], fn($a, $b) => strcmp($a['file'], $b['file']));
    }
    return $out;
}

/** 1行の値にする（改行を消し、長さを切る） */
function board_one_line($v, int $max = 200): string {
    return mb_substr(trim(preg_replace('/[\r\n]+/', ' ', (string)$v)), 0, $max);
}

/**
 * 投稿を書く。kind: idea / answer / result / move。書式は RULES.md「受付箱」。
 * 戻り値: エラー文（成功なら null）
 */
function board_inbox_post(string $folder, string $kind, array $f): ?string {
    if (!in_array($kind, ['idea', 'answer', 'result', 'move'], true)) return 'kind が不正です';
    $body = trim(str_replace("\r", '', (string)($f['body'] ?? '')));
    if (mb_strlen($body) > BOARD_POST_MAX) return '本文は' . BOARD_POST_MAX . '文字までです';
    $id = '/^[A-Z]+-[0-9]+$/';
    $meta = ['kind' => $kind];
    if ($kind === 'idea') {
        if ($body === '') return '本文が空です';
        if (!empty($f['ai'])) $meta['ai'] = 'true';
        $after = array_values(array_filter(array_map('trim', preg_split('/[,、\s]+/u', strtoupper((string)($f['after'] ?? ''))))));
        foreach ($after as $a) if (!preg_match($id, $a)) return '依存関係は T-030 のような ID で書いてください';
        if ($after) $meta['after'] = implode(',', $after);
    } else {
        $target = (string)($f['target'] ?? '');
        if (!preg_match($id, $target)) return 'target が不正です';
        $meta['target'] = $target;
        if ($kind === 'answer') {
            $choice = board_one_line($f['choice'] ?? '');
            if ($choice !== '') $meta['choice'] = $choice;
            if ($body === '' && $choice === '') return '選択肢を選ぶか、回答を書いてください';
        }
        if ($kind === 'result' && $body === '') return '作業結果が空です';
        if ($kind === 'move') {
            if (!in_array($f['to'] ?? '', ['hold', 'design'], true)) return 'to が不正です';
            $meta['to'] = $f['to'];
        }
    }
    $meta['created'] = date('Y-m-d H:i');
    $dir = BOARD_INBOX_DIR . '/' . $folder;
    if (!is_dir($dir) && !mkdir($dir, 0775, true)) return '受付箱を作れません';
    $text = "---\n";
    foreach ($meta as $k => $v) $text .= "$k: $v\n";
    $text .= "---\n" . ($body !== '' ? $body . "\n" : '');
    $name = date('Ymd-His') . '-' . $kind . '-' . bin2hex(random_bytes(2)) . '.md';
    return file_put_contents("$dir/$name", $text, LOCK_EX) === false ? '保存に失敗しました' : null;
}

/** 取り込まれる前の投稿を取り消す */
function board_inbox_delete(string $folder, string $file): bool {
    if (!preg_match('/^\d{8}-\d{6}-[a-z]+-[0-9a-f]{4}\.md$/', $file)) return false;
    $p = BOARD_INBOX_DIR . "/$folder/$file";
    return is_file($p) && unlink($p);
}

/* ---------- 表示の設定・アイコン ---------- */

/** hidden: folder → 'forever' か期限の UNIX 秒。期限切れは読むときに外す */
function board_prefs_load(): array {
    $p = json_read(BOARD_PREFS) ?? [];
    $hidden = is_array($p['hidden'] ?? null) ? $p['hidden'] : [];
    foreach ($hidden as $k => $v) if ($v !== 'forever' && (!is_int($v) || $v <= time())) unset($hidden[$k]);
    return ['hidden' => $hidden];
}

function board_prefs_save(array $prefs): bool {
    return json_write(BOARD_PREFS, $prefs);
}

function board_icon_path(string $folder): string {
    return BOARD_ICON_DIR . '/' . str_replace('/', '__', $folder) . '.png';
}

/** アイコンの版（キャッシュよけ）。なければ null */
function board_icon_versions(array $folders): array {
    $out = [];
    foreach ($folders as $f) if (is_file(board_icon_path($f))) $out[$f] = filemtime(board_icon_path($f));
    return $out;
}

/** data:image/png;base64,... を受け取って保存する。正方形の PNG だけ */
function board_icon_save(string $folder, string $dataUrl): ?string {
    if (!preg_match('#^data:image/png;base64,([A-Za-z0-9+/=]+)$#', $dataUrl, $m)) return 'PNG の画像ではありません';
    $bin = base64_decode($m[1], true);
    if ($bin === false || strlen($bin) > BOARD_ICON_MAX_BYTES) return '画像が大きすぎます';
    $info = @getimagesizefromstring($bin);
    if (!$info || $info[2] !== IMAGETYPE_PNG) return 'PNG の画像ではありません';
    if ($info[0] !== $info[1] || $info[0] > BOARD_ICON_MAX_PX) return '正方形（' . BOARD_ICON_MAX_PX . 'px まで）にしてください';
    if (!is_dir(BOARD_ICON_DIR) && !mkdir(BOARD_ICON_DIR, 0775, true)) return '保存先を作れません';
    return file_put_contents(board_icon_path($folder), $bin, LOCK_EX) === false ? '保存に失敗しました' : null;
}

/** プロジェクトのフォルダに FROZEN.md を置く（ボードから外れ、そのフォルダの Claude に凍結中と伝わる） */
function board_freeze(string $folder, string $reason): ?string {
    $dir = board_root() . '/' . $folder;
    if (!is_dir($dir)) return 'フォルダがありません';
    if (is_file("$dir/FROZEN.md")) return null;
    $text = "移行先:\n理由: " . (board_one_line($reason) ?: 'ボードから凍結') . "（" . date('Y-m-d') . "）\n";
    return file_put_contents("$dir/FROZEN.md", $text, LOCK_EX) === false ? 'FROZEN.md を書けません' : null;
}
