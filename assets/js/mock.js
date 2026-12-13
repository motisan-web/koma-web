/**
 * モックタブ（#T-037）: 1コマに内容を複数入れられるコマカード。
 * 保存は localStorage だけ（本物のコマには触れない）。
 * 内容は「次の内容」欄に入れて Enter で足し、続けて次を入れられる。
 * チェックを付けると、そのときの経過から「その内容にかかった分数」を記録する（アンパッキングの見積もり用）。
 */
(function () {
    'use strict';

    var KEY = 'koma-mock-v1';
    var KOMA_SEC = 80 * 60;
    var DEFAULT_CARDS = 6;

    var grid = document.getElementById('mock-grid');
    var tpl = document.getElementById('mock-card-tpl');
    var state = load();

    function newKoma() {
        return { id: Date.now() + Math.random(), items: [], project: '', status: 'idle', segments: [] };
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

    function stopRunning(k) {
        var last = k.segments[k.segments.length - 1];
        if (last && !last.e) last.e = Date.now();
    }

    var LABEL = { idle: '未実行', running: '実行中', paused: '一時停止', completed: '完了' };

    function render() {
        grid.innerHTML = '';
        state.komas.forEach(function (k, ix) { grid.appendChild(buildCard(k, ix)); });
        var add = document.createElement('button');
        add.className = 'koma-add-btn';
        add.innerHTML = '<span class="koma-add-btn__icon">+</span><span class="koma-add-btn__label">コマを追加</span>';
        add.addEventListener('click', function () { state.komas.push(newKoma()); save(); render(); });
        grid.appendChild(add);
        tick();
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

        // 内容の一覧
        var list = ref(el, 'items');
        var currentIx = k.items.findIndex(function (it) { return !it.done; });
        var prevAt = 0;
        k.items.forEach(function (it, i) {
            var li = document.createElement('li');
            li.className = 'mock-item' + (it.done ? ' is-done' : '') + (i === currentIx && k.status !== 'idle' && k.status !== 'completed' ? ' is-current' : '');
            var cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = !!it.done;
            cb.setAttribute('aria-label', '済みにする');
            cb.addEventListener('change', function () {
                it.done = cb.checked;
                it.at = cb.checked ? elapsedSec(k) : null;
                save(); render();
            });
            var txt = document.createElement('input');
            txt.type = 'text';
            txt.className = 'mock-item__text';
            txt.value = it.text;
            txt.addEventListener('change', function () {
                if (txt.value.trim() === '') { k.items.splice(i, 1); } else { it.text = txt.value.trim(); }
                save(); render();
            });
            txt.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ref(el, 'next').focus(); }
            });
            var lap = document.createElement('span');
            lap.className = 'mock-item__lap';
            if (it.done && it.at != null) {
                lap.textContent = Math.round((it.at - prevAt) / 60) + '分';
                prevAt = it.at;
            }
            var del = document.createElement('button');
            del.type = 'button';
            del.className = 'mock-item__del';
            del.textContent = '×';
            del.setAttribute('aria-label', 'この内容を消す');
            del.addEventListener('click', function () { k.items.splice(i, 1); save(); render(); });
            li.append(cb, txt, lap, del);
            list.appendChild(li);
        });

        var next = ref(el, 'next');
        next.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            var v = next.value.trim();
            if (!v) return;
            k.items.push({ text: v, done: false, at: null });
            save(); render();
            // 続けて次を入れられるよう、同じカードの入力欄に戻す
            var again = grid.querySelector('.mock-card[data-ix="' + ix + '"] [data-ref="next"]');
            if (again) again.focus();
        });

        var proj = ref(el, 'project');
        proj.value = k.project;
        proj.addEventListener('change', function () { k.project = proj.value.trim(); save(); });

        // ボタン
        var bStart = ref(el, 'start'), bPause = ref(el, 'pause'), bDone = ref(el, 'complete'), bReopen = ref(el, 'reopen');
        bStart.textContent = k.status === 'paused' ? '再開' : '開始';
        bStart.hidden = !(k.status === 'idle' || k.status === 'paused');
        bPause.hidden = k.status !== 'running';
        bDone.hidden = k.status === 'completed';
        bDone.disabled = k.status === 'idle';
        bReopen.hidden = k.status !== 'completed';
        ref(el, 'remove').hidden = k.status !== 'idle' || k.segments.length > 0;

        bStart.addEventListener('click', function () {
            k.segments.push({ s: Date.now() });
            k.status = 'running';
            save(); render();
        });
        bPause.addEventListener('click', function () { stopRunning(k); k.status = 'paused'; save(); render(); });
        bDone.addEventListener('click', function () { stopRunning(k); k.status = 'completed'; save(); render(); });
        bReopen.addEventListener('click', function () { k.status = 'paused'; save(); render(); });
        ref(el, 'remove').addEventListener('click', function () { state.komas.splice(ix, 1); save(); render(); });

        return el;
    }

    function tick() {
        var total = 0;
        state.komas.forEach(function (k, ix) {
            var el = grid.querySelector('.mock-card[data-ix="' + ix + '"]');
            total += komaValue(k);
            if (!el) return;
            var sec = elapsedSec(k);
            var pct = Math.floor(sec / KOMA_SEC * 100);
            ref(el, 'fill').style.width = Math.min(pct, 100) + '%';
            ref(el, 'pct').textContent = pct + '%';
            ref(el, 'over').textContent = sec > KOMA_SEC ? '+' + Math.floor((sec - KOMA_SEC) / 60) + '分超過' : '';
            ref(el, 'elapsed').textContent = fmt(sec);
            ref(el, 'remaining').textContent = fmt(KOMA_SEC - sec);
        });
        var d = new Date();
        document.getElementById('mock-title').textContent = (d.getMonth() + 1) + '/' + String(d.getDate()).padStart(2, '0') + '（' + total.toFixed(1) + 'コマ）';
    }

    document.getElementById('mock-reset').addEventListener('click', function () {
        if (!confirm('モックの入力を全部消しますか？（本物のコマには影響しません）')) return;
        localStorage.removeItem(KEY);
        state = load();
        render();
    });

    render();
    setInterval(tick, 1000);
})();
