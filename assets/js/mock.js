/**
 * モックタブ（#T-037）: 1コマに内容を複数入れられるコマカード。
 * 保存は localStorage だけ（本物のコマには触れない）。パターン（A〜E）ごとに別のデータ。
 *
 * どのパターンも共通:
 * - 行は「そのときやっていたこと」の記録（ToDo ではない）
 * - 入力欄に入れて Enter → その作業を始める（前の行は終わっていなくても次へ進む）。止まっていたらタイマーも動かす
 * - 前にやったことを押す → その文字を入力欄に写してフォーカス。そのまま Enter／書き換えてから Enter
 * - 各行の分数 = その行を始めてから次の行を始めるまでの経過（停止中は数えない）
 * - 完了したコマは畳む（いちばん長くやった内容と件数だけ。押すと開く）
 *
 * パターンで変わるのは「やったこと」の見せ方だけ（PATTERNS）。
 *   list   A: 行を並べる
 *   chips  B: 今だけ大きく・前はチップ
 *   recent C: 直近3行だけ
 *   bar    D: 帯で見る
 *   input  E: 入力欄1つだけ（候補と履歴ボタン）
 */
(function () {
    'use strict';

    var KOMA_SEC = 80 * 60;
    var COPY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
    var tpl = document.getElementById('mock-card-tpl');
    var LABEL = { idle: '未実行', running: '実行中', paused: '一時停止', completed: '完了' };
    var uid = 0;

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
    // 同じ内容をまとめる: [{text, idx:[行番号...]}]（初めて出た順）
    function groups(k) {
        var map = {}, list = [];
        k.items.forEach(function (it, i) {
            if (!map[it.text]) { map[it.text] = { text: it.text, idx: [] }; list.push(map[it.text]); }
            map[it.text].idx.push(i);
        });
        return list;
    }
    var COLORS = ['var(--accent)', 'var(--orange)', '#5b9bd5', '#b07cc6', '#d4a72c'];
    function colorOf(k, text) {
        var g = groups(k).map(function (x) { return x.text; });
        return COLORS[g.indexOf(text) % COLORS.length];
    }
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

    // ---- ボード（パターン1つ分） ----
    function Board(grid) {
        this.grid = grid;
        this.pattern = grid.dataset.pattern;
        this.key = 'koma-mock-v2-' + grid.dataset.key;
        this.cards = +grid.dataset.cards || 3;
        this.total = document.querySelector('[data-total="' + grid.dataset.key + '"]');
        this.open = {};  // 開いている畳み（保存しない）
        // A は前の版（koma-mock-v2）のデータを引き継ぐ
        if (grid.dataset.key === 'A' && !localStorage.getItem(this.key) && localStorage.getItem('koma-mock-v2')) {
            localStorage.setItem(this.key, localStorage.getItem('koma-mock-v2'));
            localStorage.removeItem('koma-mock-v2');
        }
        this.state = this.load();
        this.render();
    }
    Board.prototype.newKoma = function () {
        return { id: String(Date.now() + Math.random()), items: [], project: '', status: 'idle', segments: [] };
    };
    Board.prototype.load = function () {
        try {
            var s = JSON.parse(localStorage.getItem(this.key) || 'null');
            if (s && Array.isArray(s.komas)) return s;
        } catch (e) { /* 壊れていたら作り直す */ }
        var komas = [];
        for (var i = 0; i < this.cards; i++) komas.push(this.newKoma());
        return { komas: komas };
    };
    Board.prototype.save = function () { localStorage.setItem(this.key, JSON.stringify(this.state)); };
    Board.prototype.reset = function () { localStorage.removeItem(this.key); this.state = this.load(); this.open = {}; this.render(); };

    Board.prototype.render = function (focusIx) {
        var self = this;
        this.grid.innerHTML = '';
        this.state.komas.forEach(function (k, ix) { self.grid.appendChild(self.buildCard(k, ix)); });
        var add = el('button', 'koma-add-btn');
        add.innerHTML = '<span class="koma-add-btn__icon">+</span><span class="koma-add-btn__label">コマを追加</span>';
        add.addEventListener('click', function () { self.state.komas.push(self.newKoma()); self.save(); self.render(); });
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
        card.classList.add('is-' + this.pattern);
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
            var n = groups(k).length;
            fold.textContent = folded
                ? '▸ ' + k.items[top].text + (n > 1 ? '　ほか' + (n - 1) + '件' : '')
                : '▾ 畳む';
            fold.addEventListener('click', function () { self.open[k.id] = !self.open[k.id]; self.render(); });
        }
        area.hidden = folded;
        next.hidden = done;

        // 押したら入力欄に写す（完了したコマでは写さない）
        var copyTo = function (text) {
            if (done) return;
            next.value = text;
            next.focus();
            next.setSelectionRange(text.length, text.length);
        };
        PATTERNS[this.pattern].call(this, area, k, card, copyTo, done);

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
        ref(card, 'remove').hidden = k.status !== 'idle' || k.segments.length > 0;

        bStart.addEventListener('click', function () { k.segments.push({ s: Date.now() }); k.status = 'running'; self.save(); self.render(); });
        bPause.addEventListener('click', function () { stop(k); k.status = 'paused'; self.save(); self.render(); });
        bDone.addEventListener('click', function () { stop(k); k.status = 'completed'; self.save(); self.render(); });
        ref(card, 'remove').addEventListener('click', function () { self.state.komas.splice(ix, 1); self.save(); self.render(); });
        return card;
    };

    // 毎秒: 時間・分数・帯の幅だけ書き換える（入力中のフォーカスを壊さないよう作り直さない）
    Board.prototype.tick = function () {
        var self = this, total = 0;
        this.state.komas.forEach(function (k, ix) {
            total += komaValue(k);
            var card = self.grid.querySelector('.mock-card[data-ix="' + ix + '"]');
            if (!card) return;
            var sec = elapsedSec(k);
            var pct = Math.floor(sec / KOMA_SEC * 100);
            ref(card, 'fill').style.width = Math.min(pct, 100) + '%';
            ref(card, 'pct').textContent = pct + '%';
            ref(card, 'over').textContent = sec > KOMA_SEC ? '+' + Math.floor((sec - KOMA_SEC) / 60) + '分超過' : '';
            ref(card, 'elapsed').textContent = fmt(sec);
            ref(card, 'remaining').textContent = fmt(KOMA_SEC - sec);
            var secs = itemSecs(k);
            var sum = function (s) { return s.split(',').reduce(function (a, i) { return a + (secs[+i] || 0); }, 0); };
            card.querySelectorAll('[data-laps]').forEach(function (e) { e.textContent = mins(sum(e.dataset.laps)); });
            card.querySelectorAll('[data-bar]').forEach(function (e) { e.style.flexGrow = Math.max(sum(e.dataset.bar), 1); });
        });
        if (this.total) this.total.textContent = '（' + total.toFixed(1) + 'コマ）';
    };

    // ---- パターンごとの「やったこと」の見せ方 ----
    function copyIcon(label) {
        var b = el('button', 'mock-item__copy');
        b.type = 'button';
        b.innerHTML = COPY_SVG;
        b.setAttribute('aria-label', '「' + label + '」を入力欄に写す');
        return b;
    }
    function row(k, i, copyTo, done, isCurrent) {
        var it = k.items[i];
        var li = el('li', 'mock-item' + (isCurrent ? ' is-current' : ''));
        li.append(el('span', 'mock-item__text', it.text));
        var lap = el('span', 'mock-item__lap');
        lap.dataset.laps = String(i);
        li.append(lap);
        if (!done) {
            li.classList.add('is-copyable');
            li.title = '押すと入力欄に写す（Enter でもう一度始める）';
            li.addEventListener('click', function () { copyTo(it.text); });
            li.append(copyIcon(it.text));
        }
        return li;
    }
    function chip(k, g, copyTo, done, isCurrent, withDot) {
        var c = el('button', 'mock-chip' + (isCurrent ? ' is-current' : ''));
        c.type = 'button';
        if (withDot) {
            var dot = el('span', 'mock-chip__dot');
            dot.style.background = colorOf(k, g.text);
            c.append(dot);
        }
        c.append(el('span', 'mock-chip__text', g.text));
        var lap = el('span', 'mock-chip__lap');
        lap.dataset.laps = g.idx.join(',');
        c.append(lap);
        if (done) { c.disabled = true; } else {
            c.title = '押すと入力欄に写す';
            c.addEventListener('click', function () { copyTo(g.text); });
        }
        return c;
    }
    function nowLine(k, done) {
        var last = k.items.length - 1;
        var box = el('div', 'mock-now');
        box.append(el('span', 'mock-now__label', done ? '最後' : (k.status === 'running' ? 'いま' : '止めた所')));
        box.append(el('span', 'mock-now__text', k.items[last].text));
        var lap = el('span', 'mock-now__lap');
        lap.dataset.laps = String(last);
        box.append(lap);
        return box;
    }

    var PATTERNS = {
        // A: 行を並べる
        list: function (area, k, card, copyTo, done) {
            var ol = el('ol', 'mock-items');
            var last = k.items.length - 1;
            k.items.forEach(function (_, i) { ol.append(row(k, i, copyTo, done, i === last && k.status === 'running')); });
            area.append(ol);
        },
        // B: 今だけ大きく・前はチップ（同じ内容はまとめる）
        chips: function (area, k, card, copyTo, done) {
            if (!k.items.length) return;
            area.append(nowLine(k, done));
            var lastText = k.items[k.items.length - 1].text;
            var wrap = el('div', 'mock-chips');
            groups(k).forEach(function (g) {
                if (g.text === lastText && g.idx.length === 1) return;  // 今の1回だけなら上の大きい行で足りる
                wrap.append(chip(k, g, copyTo, done, false, false));
            });
            if (wrap.children.length) area.append(wrap);
        },
        // C: 直近3行だけ（それより前は開く）
        recent: function (area, k, card, copyTo, done) {
            var self = this;
            var n = k.items.length, hide = Math.max(0, n - 3);
            var openKey = k.id + ':recent';
            var showAll = !!this.open[openKey];
            if (hide > 0) {
                var more = el('button', 'mock-more', showAll ? '▾ 前の' + hide + '件を閉じる' : '▸ ほか ' + hide + '件');
                more.type = 'button';
                more.addEventListener('click', function () { self.open[openKey] = !showAll; self.render(); });
                area.append(more);
            }
            var ol = el('ol', 'mock-items');
            for (var i = showAll ? 0 : hide; i < n; i++) ol.append(row(k, i, copyTo, done, i === n - 1 && k.status === 'running'));
            area.append(ol);
        },
        // D: 帯で見る（やったことごとに色分け）＋色付きチップ
        bar: function (area, k, card, copyTo, done) {
            if (!k.items.length) return;
            var bar = el('div', 'mock-bar');
            k.items.forEach(function (it, i) {
                var seg = el('span', 'mock-bar__seg');
                seg.dataset.bar = String(i);
                seg.style.background = colorOf(k, it.text);
                seg.title = it.text;
                bar.append(seg);
            });
            area.append(bar);
            var lastText = k.items[k.items.length - 1].text;
            var wrap = el('div', 'mock-chips');
            groups(k).forEach(function (g) { wrap.append(chip(k, g, copyTo, done, g.text === lastText && k.status === 'running', true)); });
            area.append(wrap);
        },
        // E: 入力欄1つだけ。前にやったことは入力欄の候補と「履歴」ボタンから
        input: function (area, k, card, copyTo, done) {
            var self = this;
            var next = ref(card, 'next');
            var list = el('datalist');
            list.id = 'mock-hist-' + (++uid);
            groups(k).forEach(function (g) { var o = el('option'); o.value = g.text; list.append(o); });
            next.setAttribute('list', list.id);
            area.append(list);
            if (!k.items.length) return;
            var line = nowLine(k, done);
            var g = groups(k);
            if (k.items.length > 1) {
                var openKey = k.id + ':hist';
                var hb = el('button', 'mock-hist-btn', '履歴 ' + g.length + '件 ' + (this.open[openKey] ? '▴' : '▾'));
                hb.type = 'button';
                hb.addEventListener('click', function () { self.open[openKey] = !self.open[openKey]; self.render(); });
                line.append(hb);
                area.append(line);
                if (this.open[openKey]) {
                    var wrap = el('div', 'mock-chips mock-hist');
                    g.forEach(function (x) { wrap.append(chip(k, x, copyTo, done, false, false)); });
                    area.append(wrap);
                }
            } else {
                area.append(line);
            }
        },
    };

    // ---- 起動 ----
    var boards = Array.prototype.map.call(document.querySelectorAll('.mock-board'), function (g) { return new Board(g); });
    document.getElementById('mock-reset').addEventListener('click', function () {
        if (!confirm('モックの入力を全部消しますか？（A〜E すべて。本物のコマには影響しません）')) return;
        boards.forEach(function (b) { b.reset(); });
    });
    setInterval(function () { boards.forEach(function (b) { b.tick(); }); }, 1000);
})();
