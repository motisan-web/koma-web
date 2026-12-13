/**
 * モックタブ（#T-037）: 1コマに内容を複数入れられるコマカード。
 * 保存は localStorage だけ（本物のコマには触れない）。
 *
 * 行は「そのときやっていたこと」の記録（ToDo ではない）。
 * - 入力欄に入れて Enter → その作業を始める（前の行は終わっていなくても次へ進む）。止まっていたらタイマーも動かす
 * - 行を押す（右のコピーのアイコンも同じ）→ その文字を入力欄に写してフォーカス。そのまま Enter でもう一度始める／書き換えてから Enter もできる
 * - 各行の分数 = その行を始めてから次の行を始めるまでの経過（停止中は数えない）
 * - 完了したコマは畳む（いちばん長くやった行と件数だけ出す。押すと開く）
 */
(function () {
    'use strict';

    var KEY = 'koma-mock-v2';  // v1（チェック式）とはデータの形が違うので別キー
    var KOMA_SEC = 80 * 60;
    var DEFAULT_CARDS = 6;

    var grid = document.getElementById('mock-grid');
    var tpl = document.getElementById('mock-card-tpl');
    var state = load();
    var openFolds = {};  // 畳んだカードを開いているか（保存しない）
    localStorage.removeItem('koma-mock-v1');

    function newKoma() {
        return { id: String(Date.now() + Math.random()), items: [], project: '', status: 'idle', segments: [] };
    }

    function load() {
        try {
            var s = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (s && Array.isArray(s.komas)) return s;
        } catch (e) { /* 壊れていたら作り直す */ }
        var komas = [];
        for (var i = 0; i < DEFAULT_CARDS; i++) komas.push(newKoma());
        return { komas: komas };
    }

    function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

    function elapsedSec(k) {
        var now = Date.now();
        return Math.floor(k.segments.reduce(function (sum, g) {
            return sum + ((g.e || now) - g.s);
        }, 0) / 1000);
    }

    // 行ごとの秒数（次の行の開始まで。最後の行は今の経過まで）
    function itemSecs(k) {
        var el = elapsedSec(k);
        return k.items.map(function (it, i) {
            var end = i + 1 < k.items.length ? k.items[i + 1].start : el;
            return Math.max(0, end - it.start);
        });
    }

    // koma-web と同じ数え方: 完了で20分超〜80分未満は80分、それ以外は実分数
    function komaValue(k) {
        var min = elapsedSec(k) / 60;
        if (min <= 0) return 0;
        if (k.status === 'completed' && min > 20 && min < 80) return 1;
        return min / 80;
    }

    function fmt(sec) {
        var neg = sec < 0;
        sec = Math.abs(sec);
        var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
        return (neg ? '-' : '') + h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    function mins(sec) { return Math.floor(sec / 60) + '分'; }

    function stopRunning(k) {
        var last = k.segments[k.segments.length - 1];
        if (last && !last.e) last.e = Date.now();
    }

    function startRunning(k) {
        if (k.status !== 'running') k.segments.push({ s: Date.now() });
        k.status = 'running';
    }

    var LABEL = { idle: '未実行', running: '実行中', paused: '一時停止', completed: '完了' };

    function render(focusIx) {
        grid.innerHTML = '';
        state.komas.forEach(function (k, ix) { grid.appendChild(buildCard(k, ix)); });
        var add = document.createElement('button');
        add.className = 'koma-add-btn';
        add.innerHTML = '<span class="koma-add-btn__icon">+</span><span class="koma-add-btn__label">コマを追加</span>';
        add.addEventListener('click', function () { state.komas.push(newKoma()); save(); render(); });
        grid.appendChild(add);
        tick();
        if (focusIx != null) {
            var inp = grid.querySelector('.mock-card[data-ix="' + focusIx + '"] [data-ref="next"]');
            if (inp) inp.focus();
        }
    }

    function ref(el, name) { return el.querySelector('[data-ref="' + name + '"]'); }

    function buildCard(k, ix) {
        var el = tpl.content.firstElementChild.cloneNode(true);
        el.dataset.ix = ix;
        el.classList.toggle('is-running', k.status === 'running');
        el.classList.toggle('is-paused', k.status === 'paused');
        el.classList.toggle('is-completed', k.status === 'completed');
        ref(el, 'slot').textContent = 'コマ ' + (ix + 1);
        var badge = ref(el, 'badge');
        badge.textContent = LABEL[k.status];
        badge.classList.add(k.status);

        var next = ref(el, 'next');
        var list = ref(el, 'items');
        var done = k.status === 'completed';
        var folded = done && k.items.length > 0 && !openFolds[k.id];

        // 完了したコマは畳む: いちばん長くやった行と件数だけ
        var fold = ref(el, 'fold');
        if (done && k.items.length > 0) {
            fold.hidden = false;
            var secs = itemSecs(k);
            var top = secs.indexOf(Math.max.apply(null, secs));
            fold.textContent = folded
                ? '▸ ' + k.items[top].text + (k.items.length > 1 ? '　ほか' + (k.items.length - 1) + '件' : '')
                : '▾ 畳む';
            fold.addEventListener('click', function () { openFolds[k.id] = !openFolds[k.id]; render(); });
        }
        list.hidden = folded;
        next.hidden = done;

        var lastIx = k.items.length - 1;
        k.items.forEach(function (it, i) {
            var li = document.createElement('li');
            li.className = 'mock-item' + (i === lastIx && k.status === 'running' ? ' is-current' : '');
            li.dataset.i = i;
            var txt = document.createElement('span');
            txt.className = 'mock-item__text';
            txt.textContent = it.text;
            var lap = document.createElement('span');
            lap.className = 'mock-item__lap';
            li.append(txt, lap);
            if (!done) {
                // 行のどこを押しても入力欄に写す。アイコンは「写せる」ことを見せる目印
                var copy = document.createElement('button');
                copy.type = 'button';
                copy.className = 'mock-item__copy';
                copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
                copy.setAttribute('aria-label', '「' + it.text + '」を入力欄に写す');
                li.classList.add('is-copyable');
                li.title = '押すと入力欄に写す（Enter でもう一度始める）';
                li.addEventListener('click', function () {
                    next.value = it.text;
                    next.focus();
                    next.setSelectionRange(next.value.length, next.value.length);
                });
                li.append(copy);
            }
            list.appendChild(li);
        });

        // Enter でその作業を始める（止まっていたらタイマーも動かす）
        next.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            var v = next.value.trim();
            if (!v) return;
            startRunning(k);
            k.items.push({ text: v, start: elapsedSec(k) });
            save(); render(ix);
        });

        var proj = ref(el, 'project');
        proj.value = k.project;
        proj.addEventListener('change', function () { k.project = proj.value.trim(); save(); });

        var bStart = ref(el, 'start'), bPause = ref(el, 'pause'), bDone = ref(el, 'complete'), bReopen = ref(el, 'reopen');
        bStart.textContent = k.status === 'paused' ? '再開' : '開始';
        bStart.hidden = !(k.status === 'idle' || k.status === 'paused');
        bPause.hidden = k.status !== 'running';
        bDone.hidden = done;
        bDone.disabled = k.status === 'idle';
        bReopen.hidden = !done;
        ref(el, 'remove').hidden = k.status !== 'idle' || k.segments.length > 0;

        bStart.addEventListener('click', function () { startRunning(k); save(); render(); });
        bPause.addEventListener('click', function () { stopRunning(k); k.status = 'paused'; save(); render(); });
        bDone.addEventListener('click', function () { stopRunning(k); k.status = 'completed'; save(); render(); });
        bReopen.addEventListener('click', function () { k.status = 'paused'; delete openFolds[k.id]; save(); render(); });
        ref(el, 'remove').addEventListener('click', function () { state.komas.splice(ix, 1); save(); render(); });

        return el;
    }

    function tick() {
        var total = 0;
        state.komas.forEach(function (k, ix) {
            total += komaValue(k);
            var el = grid.querySelector('.mock-card[data-ix="' + ix + '"]');
            if (!el) return;
            var sec = elapsedSec(k);
            var pct = Math.floor(sec / KOMA_SEC * 100);
            ref(el, 'fill').style.width = Math.min(pct, 100) + '%';
            ref(el, 'pct').textContent = pct + '%';
            ref(el, 'over').textContent = sec > KOMA_SEC ? '+' + Math.floor((sec - KOMA_SEC) / 60) + '分超過' : '';
            ref(el, 'elapsed').textContent = fmt(sec);
            ref(el, 'remaining').textContent = fmt(KOMA_SEC - sec);
            var secs = itemSecs(k);
            el.querySelectorAll('.mock-item').forEach(function (li) {
                li.querySelector('.mock-item__lap').textContent = mins(secs[+li.dataset.i] || 0);
            });
        });
        var d = new Date();
        document.getElementById('mock-title').textContent = (d.getMonth() + 1) + '/' + String(d.getDate()).padStart(2, '0') + '（' + total.toFixed(1) + 'コマ）';
    }

    document.getElementById('mock-reset').addEventListener('click', function () {
        if (!confirm('モックの入力を全部消しますか？（本物のコマには影響しません）')) return;
        localStorage.removeItem(KEY);
        state = load();
        openFolds = {};
        render();
    });

    render();
    setInterval(tick, 1000);
})();
