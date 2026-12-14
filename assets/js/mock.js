/**
 * モックタブ（#T-037）: 1コマに内容を複数入れられるコマ画面の案。
 * 保存は localStorage だけ（本物のコマには触れない）。案ごとに別のデータ。
 *
 * - やったことは「そのときやっていたこと」の記録（ToDo ではない）
 * - 入力欄に入れて Enter → その作業を始める（前のは終わっていなくても次へ進む）。止まっていたらタイマーも動かす
 * - 前にやったことを押す → その文字を入力欄に写してフォーカス。そのまま Enter／書き換えてから Enter
 * - 1つの作業の分数 = 始めてから次を始めるまでの経過（停止中は数えない）
 * - プログレスバーはやったことごとに色分け（同じ内容は同じ色）
 *
 * A がこれで行く形（カード・行を並べる）。B〜F は中身は A のまま、ボタンの位置とレイアウトだけを変えた案（data-layout）
 *   top    ボタンを右上に
 *   time   時間を先頭に
 *   inline 入力欄の横にボタン
 *   bottom 入力欄を一番下に
 *   wide   横長のカード
 */
(function () {
    'use strict';

    var KOMA_SEC = 80 * 60;
    var COPY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
    var ICON = {
        start: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
        pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
        complete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-11"/></svg>'
    };
    var LABEL = { idle: '未実行', running: '実行中', paused: '一時停止', completed: '完了' };
    var COLORS = ['#5fae4a', '#e0864f', '#5b9bd5', '#b07cc6', '#d4a72c', '#4fb3a9'];

    localStorage.removeItem('koma-mock-v1');

    // ---- 共通の計算 ----
    function elapsedSec(k) {
        var now = Date.now();
        return Math.floor(k.segments.reduce(function (sum, g) { return sum + ((g.e || now) - g.s); }, 0) / 1000);
    }
    function itemSecs(k) {
        var e = elapsedSec(k);
        return k.items.map(function (it, i) {
            var end = i + 1 < k.items.length ? k.items[i + 1].start : e;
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
    function groupTexts(k) {
        var seen = {}, list = [];
        k.items.forEach(function (it) { if (!seen[it.text]) { seen[it.text] = true; list.push(it.text); } });
        return list;
    }
    // 同じコマの中で、同じ内容は同じ色
    function colorOf(k, text) { return COLORS[groupTexts(k).indexOf(text) % COLORS.length]; }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function ref(root, name) { return root.querySelector('[data-ref="' + name + '"]'); }
    function stop(k) {
        var last = k.segments[k.segments.length - 1];
        if (last && !last.e) last.e = Date.now();
    }
    function newKoma() {
        return { id: String(Date.now() + Math.random()), items: [], project: '', status: 'idle', segments: [] };
    }
    function loadKomas(key, cards) {
        try {
            var s = JSON.parse(localStorage.getItem(key) || 'null');
            if (s && Array.isArray(s.komas)) return s;
        } catch (e) { /* 壊れていたら作り直す */ }
        var komas = [];
        for (var i = 0; i < cards; i++) komas.push(newKoma());
        return { komas: komas };
    }
    function setTotal(key, komas) {
        var t = document.querySelector('[data-total="' + key + '"]');
        if (t) t.textContent = '（' + komas.reduce(function (a, k) { return a + komaValue(k); }, 0).toFixed(1) + 'コマ）';
    }

    // =========================================================
    // カードの盤（A と、レイアウト違いの B〜F）
    // =========================================================
    var tpl = document.getElementById('mock-card-tpl');

    function Board(grid) {
        this.grid = grid;
        this.keyName = grid.dataset.key;
        this.layout = grid.dataset.layout || '';
        this.cards = +grid.dataset.cards || 6;
        this.open = {};
        if (this.layout) {
            // v1.20.0 の B〜F（改善案）とは別キー。古いキーは消す
            this.key = 'koma-mock-v5-' + this.keyName;
            localStorage.removeItem('koma-mock-v4-' + this.keyName);
            grid.classList.add('mock-grid-' + this.layout);
        } else {
            this.key = 'koma-mock-v2-' + this.keyName;
            // 前の版（koma-mock-v2）のデータを引き継ぐ
            if (!localStorage.getItem(this.key) && localStorage.getItem('koma-mock-v2')) {
                localStorage.setItem(this.key, localStorage.getItem('koma-mock-v2'));
                localStorage.removeItem('koma-mock-v2');
            }
        }
        this.state = loadKomas(this.key, this.cards);
        this.render();
    }
    Board.prototype.save = function () { localStorage.setItem(this.key, JSON.stringify(this.state)); };
    Board.prototype.reset = function () { localStorage.removeItem(this.key); this.state = loadKomas(this.key, this.cards); this.open = {}; this.render(); };

    Board.prototype.render = function (focusIx) {
        var self = this;
        this.grid.innerHTML = '';
        this.state.komas.forEach(function (k, ix) { self.grid.appendChild(self.buildCard(k, ix)); });
        var add = el('button', 'koma-add-btn');
        add.innerHTML = '<span class="koma-add-btn__icon">+</span><span class="koma-add-btn__label">コマを追加</span>';
        add.addEventListener('click', function () { self.state.komas.push(newKoma()); self.save(); self.render(); });
        this.grid.appendChild(add);
        this.tick();
        if (focusIx != null) {
            var inp = this.grid.querySelector('.mock-card[data-ix="' + focusIx + '"] [data-ref="next"]');
            if (inp) inp.focus();
        }
    };

    Board.prototype.buildCard = function (k, ix) {
        var self = this;
        var card = tpl.content.firstElementChild.cloneNode(true);
        card.dataset.ix = ix;
        card.classList.toggle('is-running', k.status === 'running');
        card.classList.toggle('is-paused', k.status === 'paused');
        card.classList.toggle('is-completed', k.status === 'completed');
        ref(card, 'slot').textContent = 'コマ ' + (ix + 1);
        var badge = ref(card, 'badge');
        badge.textContent = LABEL[k.status];
        badge.classList.add(k.status);

        var next = ref(card, 'next');
        var area = ref(card, 'area');
        var done = k.status === 'completed';
        var folded = done && k.items.length > 0 && !this.open[k.id];

        // 完了したコマは畳む
        var fold = ref(card, 'fold');
        if (done && k.items.length > 0) {
            fold.hidden = false;
            var secs = itemSecs(k);
            var top = secs.indexOf(Math.max.apply(null, secs));
            var n = groupTexts(k).length;
            fold.textContent = folded
                ? '▸ ' + k.items[top].text + (n > 1 ? '　ほか' + (n - 1) + '件' : '')
                : '▾ 畳む';
            fold.addEventListener('click', function () { self.open[k.id] = !self.open[k.id]; self.render(); });
        }
        area.hidden = folded;
        next.hidden = done;

        // やったことの行（色の点つき）
        var ol = el('ol', 'mock-items');
        var last = k.items.length - 1;
        k.items.forEach(function (it, i) {
            var li = el('li', 'mock-item' + (i === last && k.status === 'running' ? ' is-current' : ''));
            var dot = el('span', 'mock-item__dot');
            dot.style.background = colorOf(k, it.text);
            li.append(dot, el('span', 'mock-item__text', it.text));
            var lap = el('span', 'mock-item__lap');
            lap.dataset.laps = String(i);
            li.append(lap);
            if (!done) {
                li.classList.add('is-copyable');
                li.title = '押すと入力欄に写す（Enter でもう一度始める）';
                li.addEventListener('click', function () {
                    next.value = it.text;
                    next.focus();
                    next.setSelectionRange(it.text.length, it.text.length);
                });
                var copy = el('button', 'mock-item__copy');
                copy.type = 'button';
                copy.innerHTML = COPY_SVG;
                copy.setAttribute('aria-label', '「' + it.text + '」を入力欄に写す');
                li.append(copy);
            }
            ol.append(li);
        });
        area.append(ol);

        // プログレスバーをやったことごとに色分け（やったことがなければ今までどおり緑1本）
        if (k.items.length) {
            var bar = card.querySelector('.koma-card__progress-bar');
            bar.classList.add('mock-pbar');
            bar.innerHTML = '';
            k.items.forEach(function (it, i) {
                var seg = el('span', 'mock-pbar__seg');
                seg.dataset.pbar = String(i);
                seg.style.background = colorOf(k, it.text);
                seg.title = it.text;
                bar.append(seg);
            });
        }

        next.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            var v = next.value.trim();
            if (!v) return;
            if (k.status !== 'running') k.segments.push({ s: Date.now() });
            k.status = 'running';
            k.items.push({ text: v, start: elapsedSec(k) });
            self.save(); self.render(ix);
        });

        var proj = ref(card, 'project');
        proj.value = k.project;
        proj.addEventListener('change', function () { k.project = proj.value.trim(); self.save(); });

        var bStart = ref(card, 'start'), bPause = ref(card, 'pause'), bDone = ref(card, 'complete');
        bStart.textContent = k.status === 'paused' ? '再開' : '開始';
        bStart.hidden = !(k.status === 'idle' || k.status === 'paused');
        bPause.hidden = k.status !== 'running';
        bDone.hidden = done;
        bDone.disabled = k.status === 'idle';
        bStart.addEventListener('click', function () { k.segments.push({ s: Date.now() }); k.status = 'running'; self.save(); self.render(); });
        bPause.addEventListener('click', function () { stop(k); k.status = 'paused'; self.save(); self.render(); });
        bDone.addEventListener('click', function () { stop(k); k.status = 'completed'; self.save(); self.render(); });

        if (this.layout) this.arrange(card, done);
        return card;
    };

    // B〜F: 中身はそのままで、並び順とボタンの置き場所だけを変える
    Board.prototype.arrange = function (card, done) {
        var L = this.layout;
        var header = card.querySelector('.koma-card__header');
        var fold = ref(card, 'fold'), area = ref(card, 'area'), next = ref(card, 'next');
        var project = card.querySelector('.koma-card__project-field');
        var progress = card.querySelector('.koma-card__progress-wrap');
        var time = card.querySelector('.koma-card__time');
        var actions = card.querySelector('.koma-card__actions');
        var btns = [ref(card, 'start'), ref(card, 'pause'), ref(card, 'complete')];
        card.classList.add('mock-l-' + L);

        // ボタンをアイコンにする（文字は title と読み上げに残す）
        function iconize() {
            btns.forEach(function (b) {
                var name = b.dataset.ref, label = b.textContent;
                b.title = label;
                b.setAttribute('aria-label', label);
                b.innerHTML = ICON[name];
                b.classList.add('mock-iconbtn');
            });
        }
        function order(list) { list.forEach(function (n) { card.appendChild(n); }); }

        if (L === 'top') {
            iconize();
            actions.classList.add('mock-actions--head');
            header.appendChild(actions);
            order([fold, area, next, project, progress, time]);
        } else if (L === 'time') {
            time.classList.add('mock-time--big');
            order([header, time, progress, fold, area, next, project, actions]);
        } else if (L === 'inline') {
            var row = el('div', 'mock-inputrow');
            row.append(next, actions);
            actions.classList.add('mock-actions--inline');
            next.placeholder = 'やることを入れて Enter';
            order([header, fold, area, row, project, progress, time]);
            if (done) row.hidden = true;
        } else if (L === 'bottom') {
            actions.classList.add('mock-actions--inline');
            time.appendChild(actions);
            order([header, time, progress, fold, area, project, next]);
        } else if (L === 'wide') {
            var side = el('div', 'mock-wide__side');
            var main = el('div', 'mock-wide__main');
            side.append(header, time, progress, actions);
            main.append(fold, area, next, project);
            card.append(side, main);
        }
    };

    // 毎秒: 時間・分数・バーの幅だけ書き換える（入力中のフォーカスを壊さないよう作り直さない）
    Board.prototype.tick = function () {
        var self = this;
        this.state.komas.forEach(function (k, ix) {
            var card = self.grid.querySelector('.mock-card[data-ix="' + ix + '"]');
            if (!card) return;
            var sec = elapsedSec(k);
            var pct = Math.floor(sec / KOMA_SEC * 100);
            var fill = ref(card, 'fill');
            if (fill) fill.style.width = Math.min(pct, 100) + '%';
            ref(card, 'pct').textContent = pct + '%';
            ref(card, 'over').textContent = sec > KOMA_SEC ? '+' + Math.floor((sec - KOMA_SEC) / 60) + '分超過' : '';
            ref(card, 'elapsed').textContent = fmt(sec);
            ref(card, 'remaining').textContent = fmt(KOMA_SEC - sec);
            var secs = itemSecs(k);
            card.querySelectorAll('[data-laps]').forEach(function (e) { e.textContent = mins(secs[+e.dataset.laps] || 0); });
            // 80分で満タン。超えた分は描かない
            var used = 0;
            card.querySelectorAll('[data-pbar]').forEach(function (e) {
                var w = Math.max(0, Math.min(secs[+e.dataset.pbar] || 0, KOMA_SEC - used));
                used += w;
                e.style.width = (w / KOMA_SEC * 100) + '%';
            });
        });
        setTotal(this.keyName, this.state.komas);
    };

    // ---- 起動 ----
    var all = [];
    document.querySelectorAll('.mock-board').forEach(function (g) { all.push(new Board(g)); });
    document.getElementById('mock-reset').addEventListener('click', function () {
        if (!confirm('モックの入力を全部消しますか？（A〜F すべて。本物のコマには影響しません）')) return;
        all.forEach(function (b) { b.reset(); });
    });
    setInterval(function () { all.forEach(function (b) { b.tick(); }); }, 1000);
})();
