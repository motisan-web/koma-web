<?php
require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/user.php';
require_once __DIR__ . '/includes/hook.php';
require_once __DIR__ . '/includes/koma_stats.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/claude_token.php';
auth_require_page();
auth_start_session();   // CSRF トークン用。出力の前に開始する（ローカルでは auth_require_page が開始しないため）

$currentUser = get_koma_user();
$config      = load_config();
$saved       = false;
$saveError   = '';
$testResult  = null;
$weekError   = '';
$tokenPlain  = null;   // 発行した直後の1回だけ画面に出す（保存・ログには残さない。#T-013）
$tokenError  = '';
$tokenNotice = '';

// Handle save
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action'])) {

    if ($_POST['action'] === 'save_config') {
        $komaCount  = max(1, min(20, (int)($_POST['koma_count'] ?? 6)));
        $komaDur    = max(10, min(480, (int)($_POST['koma_duration_minutes'] ?? 80)));
        $maxDur     = max($komaDur, min(480, (int)($_POST['max_duration_minutes'] ?? 100)));

        // 作業日の既定の目標コマ数（#T-025）: 範囲外・不正値は保存せず、前の値のまま
        $dayGoal = koma_day_goal_default($config['day_goal'] ?? null);
        $rawGoal = trim((string)($_POST['day_goal'] ?? ''));
        if (($g = koma_goal_int($rawGoal, KOMA_DAY_GOAL_MIN, KOMA_DAY_GOAL_MAX)) !== null) {
            $dayGoal = $g;
        } else {
            $weekError = '作業日の目標コマ数は ' . KOMA_DAY_GOAL_MIN . '〜' . KOMA_DAY_GOAL_MAX . ' の整数で入力してください（保存していません）。';
        }
        $weekOff = array_values(array_unique(array_map('intval', array_filter(
            (array)($_POST['week_off_days'] ?? []),
            fn($d) => is_string($d) && preg_match('/^[0-6]$/', $d)
        ))));
        sort($weekOff);
        if (count($weekOff) >= 7) {
            $weekError .= ($weekError ? ' ' : '') . '休みの曜日は、少なくとも1日は稼働日にしてください（保存していません）。';
            $weekOff = koma_week_off_days($config['week_off_days']);
        }

        $hooks = $config['hooks'];        foreach (array_keys($hooks) as $event) {
            $hooks[$event]['url']     = trim($_POST["hook_{$event}_url"] ?? '');
            $hooks[$event]['method']  = in_array($_POST["hook_{$event}_method"] ?? '', ['GET', 'POST']) ? $_POST["hook_{$event}_method"] : 'GET';
            $hooks[$event]['enabled'] = isset($_POST["hook_{$event}_enabled"]);
        }

        $newConfig = array_merge($config, [
            'koma_count'             => $komaCount,
            'koma_duration_minutes'  => $komaDur,
            'max_duration_minutes'   => $maxDur,
            'day_goal'               => $dayGoal,
            'week_off_days'          => $weekOff,
            'hooks'                  => $hooks,
        ]);

        if (save_config($newConfig)) {
            $config = $newConfig;
            $saved  = true;
        } else {
            $saveError = '設定の保存に失敗しました。';
        }
    }

    // Claude 用 API のトークン（#T-013）。発行・失効はどちらも CSRF トークンを確認する
    if (in_array($_POST['action'], ['claude_token_issue', 'claude_token_revoke'], true)) {
        if (!auth_check_csrf($_POST['csrf'] ?? null)) {
            $tokenError = '画面の有効期限が切れました。もう一度操作してください。';
        } elseif ($_POST['action'] === 'claude_token_issue') {
            header('Cache-Control: no-store');   // 平文を表示するレスポンスはキャッシュさせない
            $tokenPlain = claude_token_issue();
            if ($tokenPlain === null) $tokenError = 'トークンの保存に失敗しました。';
        } else {
            if (claude_token_revoke()) $tokenNotice = 'トークンを失効しました。';
            else $tokenError = 'トークンの失効に失敗しました。';
        }
    }

    if ($_POST['action'] === 'test_hook') {
        $event   = $_POST['test_event'] ?? '';
        $hookCfg = $config['hooks'][$event] ?? null;
        if ($hookCfg && !empty($hookCfg['url'])) {
            // テスト送信は「有効」チェックの有無に関係なく送る
            $testConfig = $config;
            $testConfig['hooks'][$event]['enabled'] = true;
            $res = dispatch_hook($event, ['test' => true], $testConfig);
            $testResult = [
                'event' => $event,
                'code'  => $res['code'],
                'error' => $res['error'],
                'body'  => mb_substr($res['body'], 0, 200),
            ];
        } else {
            $testResult = ['event' => $event, 'error' => 'URLが設定されていません'];
        }
    }
}

$hookLabels = [
    'koma_start'    => 'コマ開始時',
    'koma_complete' => 'コマ完了時',
    'koma_80min'    => '80分経過時',
    'koma_100min'   => '100分経過時',
    'break_notify'  => '10分休憩通知（完了後10分）',
];
?>
<!DOCTYPE html>
<html lang="ja" data-theme="<?= htmlspecialchars($config['theme'] ?? 'dark') ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>設定 — コマタイマー</title>
    <link rel="stylesheet" href="/assets/css/timer.css?v=<?= filemtime(__DIR__ . '/assets/css/timer.css') ?>">
</head>
<body>
<?php include __DIR__ . '/includes/header.php'; ?>

<?php $claudeToken = claude_token_load(); ?>
<main class="page-main" style="max-width:720px;">
    <h1 class="page-title">設定</h1>

    <?php if ($saved): ?>
        <div class="notice notice-success">設定を保存しました。</div>
    <?php endif; ?>
    <?php if ($weekError): ?>
        <div class="notice notice-error"><?= htmlspecialchars($weekError) ?></div>
    <?php endif; ?>
    <?php if ($saveError): ?>
        <div class="notice notice-error"><?= htmlspecialchars($saveError) ?></div>
    <?php endif; ?>
    <?php if ($testResult): ?>
        <div class="notice <?= empty($testResult['error']) && $testResult['code'] >= 200 && $testResult['code'] < 300 ? 'notice-success' : 'notice-error' ?>">
            テスト送信 (<?= htmlspecialchars($testResult['event']) ?>):
            <?php if ($testResult['error']): ?>
                エラー — <?= htmlspecialchars($testResult['error']) ?>
            <?php else: ?>
                HTTP <?= (int)$testResult['code'] ?>
                <?php if ($testResult['body']): ?>
                    — <code style="font-size:11px;"><?= htmlspecialchars($testResult['body']) ?></code>
                <?php endif; ?>
            <?php endif; ?>
        </div>
    <?php endif; ?>

    <form method="POST">
        <input type="hidden" name="action" value="save_config">

        <!-- General -->
        <div class="card">
            <div class="card__title">基本設定</div>
            <div class="form-row">
                <label>1日のコマ数</label>
                <input type="number" name="koma_count" value="<?= (int)$config['koma_count'] ?>" min="1" max="20" style="width:100px;">
            </div>
            <div class="form-row">
                <label>1コマの時間（分）</label>
                <input type="number" name="koma_duration_minutes" value="<?= (int)$config['koma_duration_minutes'] ?>" min="10" max="480" style="width:100px;">
            </div>
            <div class="form-row">
                <label>最大時間（分）— この時間で 100分 hook を送る（自動完了はしない）</label>
                <input type="number" name="max_duration_minutes" value="<?= (int)$config['max_duration_minutes'] ?>" min="10" max="480" style="width:100px;">
            </div>
        </div>

        <!-- 週の状況（#T-011） -->
        <div class="card">
            <div class="card__title">週の状況</div>
            <div class="form-row">
                <label>作業日の目標コマ数（1〜24）— 週の目標は、その週の日ごとの目標の合算です。日付ごとの目標と週の目標の上書きは <a href="/calendar.php" style="color:var(--accent);">カレンダー</a> で登録します</label>
                <input type="number" name="day_goal" value="<?= koma_day_goal_default($config['day_goal'] ?? null) ?>" min="1" max="24" style="width:100px;">
            </div>
            <div class="form-row">
                <label>休みの曜日 — 休みの日の目標は 0 コマです（少なくとも1日は稼働日）。日付ごとの休み・稼働は <a href="/calendar.php" style="color:var(--accent);">カレンダー</a> で登録します</label>
                <?php $weekOffNow = koma_week_off_days($config['week_off_days'] ?? null); ?>
                <div style="display:flex;gap:16px;flex-wrap:wrap;">
                    <?php foreach (['日', '月', '火', '水', '木', '金', '土'] as $wi => $wl): ?>
                    <div class="toggle-row">
                        <input type="checkbox" name="week_off_days[]" value="<?= $wi ?>" id="week-off-<?= $wi ?>"
                               <?= in_array($wi, $weekOffNow, true) ? 'checked' : '' ?>>
                        <label for="week-off-<?= $wi ?>" style="font-size:13px;"><?= $wl ?></label>
                    </div>
                    <?php endforeach; ?>
                </div>
            </div>
        </div>

        <!-- Hooks -->
        <div class="card">
            <div class="card__title">Hook 設定</div>
            <p style="font-size:12px;color:var(--text-muted);margin-bottom:16px;">
                各イベント発生時に指定のURLへリクエストを送ります。
                GETはクエリパラメータ付き、POSTはJSONボディで送信されます。
            </p>

            <?php foreach ($hookLabels as $event => $label):
                $hc = $config['hooks'][$event] ?? ['url' => '', 'method' => 'GET', 'enabled' => false];
            ?>
            <div style="border-top:1px solid var(--border);padding-top:14px;margin-top:14px;">
                <div style="font-size:13px;font-weight:600;margin-bottom:10px;"><?= htmlspecialchars($label) ?></div>

                <div class="toggle-row" style="margin-bottom:8px;">
                    <input type="checkbox" name="hook_<?= $event ?>_enabled" id="hook-<?= $event ?>-en"
                           <?= $hc['enabled'] ? 'checked' : '' ?>>
                    <label for="hook-<?= $event ?>-en" style="font-size:13px;">有効</label>
                </div>

                <div class="form-row">
                    <label>URL</label>
                    <input type="url" name="hook_<?= $event ?>_url"
                           value="<?= htmlspecialchars($hc['url']) ?>"
                           placeholder="https://example.com/hook">
                </div>
                <div style="display:flex;gap:12px;align-items:center;margin-bottom:4px;">
                    <div class="form-row" style="margin:0;flex:1;">
                        <label>メソッド</label>
                        <select name="hook_<?= $event ?>_method" style="width:100px;">
                            <option value="GET"  <?= $hc['method'] === 'GET'  ? 'selected' : '' ?>>GET</option>
                            <option value="POST" <?= $hc['method'] === 'POST' ? 'selected' : '' ?>>POST</option>
                        </select>
                    </div>
                    <div style="padding-top:18px;">
                        <button type="submit" form="form-test-<?= $event ?>" class="btn-secondary" style="font-size:12px;">テスト送信</button>
                    </div>
                </div>
            </div>

            <!-- Separate form for test (so it doesn't save) -->
            <form id="form-test-<?= $event ?>" method="POST" style="display:none;">
                <input type="hidden" name="action" value="test_hook">
                <input type="hidden" name="test_event" value="<?= $event ?>">
            </form>

            <?php endforeach; ?>
        </div>

        <button type="submit" class="btn btn-complete" style="padding:10px 28px;">保存</button>
    </form>

    <!-- Claude 連携（#T-013） -->
    <div class="card" id="claude-token" style="margin-top:24px;">
        <div class="card__title">Claude 連携（API トークン）</div>
        <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">
            Claude がコマのデータを読み取り、作業内容・プロジェクト・静音タグを直せるようにするトークンです（<code>api/claude.php</code>）。
            トークンはハッシュだけを保存します。発行した直後の1回だけ画面に出るので、すぐに <code>~/.claude/koma-web.env</code> の <code>KOMA_TOKEN</code> に書いてください。
            発行し直すと、前のトークンは使えなくなります。
        </p>
        <?php if ($tokenError): ?>
            <div class="notice notice-error"><?= htmlspecialchars($tokenError) ?></div>
        <?php endif; ?>
        <?php if ($tokenNotice): ?>
            <div class="notice notice-success"><?= htmlspecialchars($tokenNotice) ?></div>
        <?php endif; ?>
        <?php if ($tokenPlain !== null): ?>
            <div class="notice notice-success">
                発行しました。この画面を閉じると二度と表示されません。
                <div style="margin-top:8px;"><code id="claude-token-plain" style="font-size:12px;word-break:break-all;user-select:all;"><?= htmlspecialchars($tokenPlain) ?></code></div>
            </div>
        <?php endif; ?>
        <p style="font-size:13px;margin-bottom:12px;">
            状態: <?= $claudeToken ? '発行済み（' . htmlspecialchars((new DateTime($claudeToken['created_at'] ?? 'now'))->format('Y/n/j H:i')) . '）' : '未発行' ?>
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <form method="POST">
                <input type="hidden" name="action" value="claude_token_issue">
                <input type="hidden" name="csrf" value="<?= htmlspecialchars(auth_csrf_token()) ?>">
                <button type="submit" class="btn btn-complete" style="font-size:13px;"
                        <?= $claudeToken ? 'onclick="return confirm(\'発行し直すと前のトークンは使えなくなります。よろしいですか？\')"' : '' ?>><?= $claudeToken ? '再発行' : '発行' ?></button>
            </form>
            <?php if ($claudeToken): ?>
            <form method="POST">
                <input type="hidden" name="action" value="claude_token_revoke">
                <input type="hidden" name="csrf" value="<?= htmlspecialchars(auth_csrf_token()) ?>">
                <button type="submit" class="btn-secondary" style="font-size:13px;"
                        onclick="return confirm('トークンを失効します。Claude から読み書きできなくなります。よろしいですか？')">失効</button>
            </form>
            <?php endif; ?>
        </div>
    </div>

    <div class="card">
        <h2 style="font-size:15px;margin-bottom:8px;">開発用</h2>
        <p style="font-size:13px;color:var(--text-muted);line-height:1.7;">
            <a href="/stage_debug.php" style="color:var(--accent);">ステージのデバッグ</a> — トップのステージウィジェットの見た目を、サンプルの週のデータで確かめます（データは保存しません）。
        </p>
    </div>
</main>

<?php include __DIR__ . '/includes/footer.php'; ?>
</body>
</html>
