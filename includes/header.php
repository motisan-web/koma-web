<?php
/**
 * Site header — only included when not in EMBED_MODE
 */
$currentPage = basename($_SERVER['PHP_SELF'], '.php');
$navItems = [
    'index'    => ['label' => 'タイマー', 'href' => '/'],
    'mock'     => ['label' => 'モック',   'href' => '/mock.php'],  // 1コマに内容を複数入れる版を試す（#T-037）
    'tier'     => ['label' => 'Tier',     'href' => '/tier.php'],
    'timemanage' => ['label' => '時間管理', 'href' => '/timemanage.php'],
    'stats'    => ['label' => '統計',     'href' => '/stats.php'],
    'calendar' => ['label' => 'カレンダー', 'href' => '/calendar.php'],
    'settings' => ['label' => '設定',     'href' => '/settings.php'],
    'help'     => ['label' => '使い方',   'href' => '/help.php'],
];
// ボードはローカル専用（本番には読むプロジェクトがない）
if (function_exists('auth_is_local') && auth_is_local()) {
    $navItems = array_slice($navItems, 0, 3, true) + ['board' => ['label' => 'ボード', 'href' => '/board.php']] + array_slice($navItems, 2, null, true);
}
// 休日タブは、今日が休み（日付の例外 → 曜日の既定）の日と、そのページを開いているときだけ出す（#T-044）
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/koma_stats.php';
$holidayToday = koma_day_is_off((new DateTime('now', new DateTimeZone('Asia/Tokyo')))->format('Y-m-d'), koma_week_off_days(load_config()['week_off_days'] ?? null), koma_calendar_load());
if ($holidayToday || $currentPage === 'holiday') {
    $at = array_search('tier', array_keys($navItems), true) + 1;
    $navItems = array_slice($navItems, 0, $at, true) + ['holiday' => ['label' => '休日', 'href' => '/holiday.php']] + array_slice($navItems, $at, null, true);
}
?>
<header class="site-header">
    <div class="site-header__inner">
        <a href="/" class="site-header__logo">コマタイマー</a>
        <nav class="site-header__nav">
            <?php foreach ($navItems as $page => $item): ?>
                <a href="<?= htmlspecialchars($item['href']) ?>"
                   class="site-header__nav-link<?= $currentPage === $page ? ' is-active' : '' ?>">
                    <?= htmlspecialchars($item['label']) ?>
                </a>
            <?php endforeach; ?>
        </nav>
        <button class="btn-theme" id="btn-theme-toggle" title="テーマ切り替え">🌙</button>
        <div class="site-header__user">
            <?= htmlspecialchars($currentUser['nickname'] ?? 'もちさん') ?>
        </div>
        <?php if (function_exists('auth_current_user') && auth_current_user() !== null): ?>
            <form method="POST" action="/login.php" class="site-header__logout">
                <input type="hidden" name="action" value="logout">
                <input type="hidden" name="csrf" value="<?= htmlspecialchars(auth_csrf_token()) ?>">
                <button type="submit" class="btn-secondary" style="font-size:12px;">ログアウト</button>
            </form>
        <?php endif; ?>
        <!-- スマホ幅だけ: ロゴ以外は三点リーダーのメニューにまとめる（#I-022） -->
        <button type="button" class="site-header__more" id="btn-header-menu" aria-label="メニュー" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
        </button>
    </div>
</header>
<dialog class="header-menu" id="header-menu" aria-label="メニュー">
    <div class="header-menu__box">
        <div class="header-menu__head">
            <span><?= htmlspecialchars($currentUser['nickname'] ?? 'もちさん') ?></span>
            <form method="dialog"><button class="header-menu__close" aria-label="閉じる">✕</button></form>
        </div>
        <nav class="header-menu__nav">
            <?php foreach ($navItems as $page => $item): ?>
                <a href="<?= htmlspecialchars($item['href']) ?>" class="header-menu__item<?= $currentPage === $page ? ' is-active' : '' ?>"<?= $currentPage === $page ? ' aria-current="page"' : '' ?>><?= htmlspecialchars($item['label']) ?></a>
            <?php endforeach; ?>
        </nav>
        <button type="button" class="header-menu__item" id="header-menu-theme">テーマ切り替え</button>
        <?php if (function_exists('auth_current_user') && auth_current_user() !== null): ?>
            <form method="POST" action="/login.php">
                <input type="hidden" name="action" value="logout">
                <input type="hidden" name="csrf" value="<?= htmlspecialchars(auth_csrf_token()) ?>">
                <button type="submit" class="header-menu__item">ログアウト</button>
            </form>
        <?php endif; ?>
    </div>
</dialog>
<script>
(function() {
    var btn = document.getElementById('btn-theme-toggle');
    function applyTheme(t) {
        document.documentElement.dataset.theme = t;
        btn.textContent = t === 'light' ? '🌙' : '☀️';
    }
    if (btn) {
        btn.addEventListener('click', function() {
            var next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
            applyTheme(next);
            fetch('/api/timer.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'set_theme', theme: next }),
            });
        });
        // Sync button icon to current theme
        applyTheme(document.documentElement.dataset.theme || 'dark');
    }
    var menu = document.getElementById('header-menu');
    document.getElementById('btn-header-menu').addEventListener('click', function() { menu.showModal(); });
    // 枠の外（背景）を押したら閉じる
    menu.addEventListener('click', function(e) { if (e.target === menu) menu.close(); });
    document.getElementById('header-menu-theme').addEventListener('click', function() { if (btn) btn.click(); });
})();
<?php
// ← → で移動するページ（#T-023 / #T-024 / #T-036 / #T-037）: ヘッダーのタブの並び順で タイマー・モック・Tier・ボード（ローカルだけ）・時間管理。端まで行ったら反対側の端へ回る
$arrowPages = array_values(array_filter(array_keys($navItems), fn($p) => in_array($p, ['index', 'mock', 'tier', 'holiday', 'board', 'timemanage'], true)));
if (in_array($currentPage, $arrowPages, true)):
    $arrowHrefs = array_map(fn($p) => $navItems[$p]['href'], $arrowPages);
    $arrowIx    = array_search($currentPage, $arrowPages, true);
?>
// 入力欄・モーダル・修飾キー付き・押しっぱなしのときは何もしない
(function() {
    var pages = <?= json_encode($arrowHrefs) ?>;
    var ix = <?= (int)$arrowIx ?>;
    var moving = false;
    document.addEventListener('keydown', function(e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        // 押しっぱなしの連打（移った先で続けて届く分）では動かない
        if (e.repeat) return;
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || e.defaultPrevented) return;
        var t = e.target;
        var tag = (t && t.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
        if (document.querySelector('dialog[open], #chest-modal:not([hidden])')) return;
        e.preventDefault();
        if (moving || pages.length < 2) return;
        moving = true;
        location.href = pages[(ix + (e.key === 'ArrowRight' ? 1 : -1) + pages.length) % pages.length];
    });
})();
<?php endif; ?>
</script>
