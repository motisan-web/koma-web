/**
 * モックタブ（#T-037）: 1コマに内容を複数入れられるコマ画面の案。
 * 保存は localStorage だけ（本物のコマには触れない）。案ごとに別のデータ。
 *
 * どの案も共通:
 * - やったことは「そのときやっていたこと」の記録（ToDo ではない）
 * - 入力欄に入れて Enter → その作業を始める（前のは終わっていなくても次へ進む）。止まっていたらタイマーも動かす
 * - 前にやったことを押す → その文字を入力欄に写してフォーカス。そのまま Enter／書き換えてから Enter
 * - 1つの作業の分数 = 始めてから次を始めるまでの経過（停止中は数えない）
 * - プログレスバーはやったことごとに色分け（同じ内容は同じ色）
 *
 * A がこれで行く形（カード・行を並べる）。B〜F は A をもとにした改善の案（data-variant）
 *   group 同じ内容は1行にまとめる
 *   bar   行をやめて帯に書く
 *   now   今やっていることを大きく
 *   shelf 完了したコマは上の棚へ・最近やったことを押してすぐ開始
 *   calm  ボタンを減らす
 */
(function () {
    'use strict';

    var KOMA_SEC = 80 * 60;
    var COPY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
    var LABEL = { idle: '未実行', running: '実行中', paused: '一時停止', completed: '完了' };
    var COLORS = ['#5fae4a', '#e0864f', '#5b9bd5', '#b07cc6', '#d4a72c', '#4fb3a9'];
    var COPY_TITLE = '押すと入力欄に写す（Enter でもう一度始める）';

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
    // 同じコマの中で、同じ内容は同じ色
    function colorOf(k, text) {
        var g = groups(k).map(function (x) { return x.text; });
        return COLORS[g.indexOf(text) % COLORS.length];
    }
    // 完了したコマの1行の要約（一番長くやったこと＋ほか N件）
    function summary(k) {
        if (!k.items.length) return '（内容なし）';
        var secs = itemSecs(k), top = secs.indexOf(Math.max.apply(null, secs)), n = groups(k).length;
        return k.items[top].text + (n > 1 ? '　ほか' + (n - 1) + '件' : '');
    }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function dot(color) { var d = el('span', 'mock-item__dot'); d.style.background = color; return d; }
    function ref(root, name) { return root.querySelector('[data-ref="' + name + '"]'); }
    function setText(root, name, text) { var e = ref(root, name); if (e) e.textContent = text; }
    function copyTo(input, text) {
        input.value = text;
        input.focus();
        input.setSelectionRange(text.length, text.length);
    }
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
    // 色分けしたバーの中身（やったことごとの帯）。幅は tick で入れる
    function fillSegs(bar, k, withLabel) {
        bar.classList.add('mock-pbar');
        bar.innerHTML = '';
        k.items.forEach(function (it, i) {
            var seg = el('span', 'mock-pbar__seg');
            seg.dataset.pbar = String(i);
            seg.style.background = colorOf(k, it.text);
            seg.title = it.text;
            if (withLabel) seg.append(el('span', 'mock-pbar__label', it.text));
            bar.append(seg);
        });
    }

    // =========================================================
    // カードの盤（A と、その改善案 B〜F）
    // =========================================================
    var tpl = document.getElementById('mock-card-tpl');

    function Board(grid) {
        this.grid = grid;
        this.keyName = grid.dataset.key;
        this.variant = grid.dataset.variant || '';
        this.cards = +grid.dataset.cards || 6;
        this.open = {};
        if (this.variant) {
            // v1.19.0 の B〜E（カードをやめた案）とはデータの形が違うので別キー。古いキーは消す
            this.key = 'koma-mock-v4-' + this.keyName;
            localStorage.removeItem('koma-mock-v3-' + this.keyName);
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
        var self = this, v = this.variant;
        this.grid.innerHTML = '';
        // E: 完了したコマは上の棚に1行ずつ
        if (v === 'shelf') {
            var shelf = el('div', 'mock-shelf');
            this.state.komas.forEach(function (k, ix) { if (k.status === 'completed') shelf.append(self.buildShelfRow(k, ix)); });
            if (shelf.children.length) this.grid.appendChild(shelf);
        }
        this.state.komas.forEach(function (k, ix) {
            if (v === 'shelf' && k.status === 'completed') return;
            self.grid.appendChild(self.buildCard(k, ix));
        });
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

    // その作業を始める（止まっていたらタイマーも動かす）
    Board.prototype.startItem = function (k, ix, text) {
        if (k.status !== 'running') k.segments.push({ s: Date.now() });
        k.status = 'running';
        k.items.push({ text: text, start: elapsedSec(k) });
        this.save(); this.render(ix);
    };

    Board.prototype.buildCard = function (k, ix) {
        var self = this, v = this.variant;
        var card = tpl.content.firstElementChild.cloneNode(true);
        card.dataset.ix = ix;
        card.classList.toggle('is-running', k.status === 'running');
        card.classList.toggle('is-paused', k.status === 'paused');
        card.classList.toggle('is-completed', k.status === 'completed');
        if (v) card.classList.add('mock-v-' + v);
        ref(card, 'slot').textContent = 'コマ ' + (ix + 1);
        var badge = ref(card, 'badge');
        badge.textContent = LABEL[k.status];
        badge.classList.add(k.status);

        var next = ref(card, 'next');
        var area = ref(card, 'area');
        var done = k.status === 'completed';
        var foldable = done && k.items.length > 0 && v !== 'bar';
        var folded = foldable && !this.open[k.id];

        // 完了したコマは畳む
        var fold = ref(card, 'fold');
        if (foldable) {
            fold.hidden = false;
            fold.textContent = folded ? '▸ ' + summary(k) : '▾ 畳む';
            fold.addEventListener('click', function () { self.open[k.id] = !self.open[k.id]; self.render(); });
        }
        area.hidden = folded;
        next.hidden = done;
        this.buildArea(k, area, next, done);

        // プログレスバーをやったことごとに色分け（やったことがなければ今までどおり緑1本）
        var bar = card.querySelector('.koma-card__progress-bar');
        if (k.items.length) fillSegs(bar, k, v === 'bar');
        if (v === 'bar') {
            // C: 帯を太くして上に出す。帯を押すと入力欄に写す
            card.insertBefore(card.querySelector('.koma-card__progress-wrap'), fold);
            bar.classList.add('mock-pbar--tall');
            if (!done) {
                bar.querySelectorAll('[data-pbar]').forEach(function (seg) {
                    var text = k.items[+seg.dataset.pbar].text;
                    seg.classList.add('is-copyable');
                    seg.title = text + '（' + COPY_TITLE + '）';
                    seg.addEventListener('click', function () { copyTo(next, text); });
                });
            }
            var last = bar.querySelector('[data-pbar="' + (k.items.length - 1) + '"]');
            if (last && k.status === 'running') last.classList.add('is-current');
        }

        next.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            var val = next.value.trim();
            if (val) self.startItem(k, ix, val);
        });

        // E: 最近やったことを入力欄の下に並べる。押すとすぐ始まる
        if (v === 'shelf' && !done) {
            var recent = this.recentTexts(k);
            if (recent.length) {
                var quick = el('div', 'mock-quick');
                quick.append(el('span', 'mock-quick__label', '最近：'));
                recent.forEach(function (text) {
                    var b = el('button', 'mock-quick__chip', text);
                    b.type = 'button';
                    b.title = '押すとすぐ「' + text + '」を始める';
                    b.addEventListener('click', function () { self.startItem(k, ix, text); });
                    quick.append(b);
                });
                next.after(quick);
            }
        }

        var proj = ref(card, 'project');
        proj.value = k.project;
        proj.addEventListener('change', function () { k.project = proj.value.trim(); self.save(); if (v === 'calm') self.render(); });

        var bStart = ref(card, 'start'), bPause = ref(card, 'pause'), bDone = ref(card, 'complete');
        bStart.textContent = k.status === 'paused' ? '再開' : '開始';
        bStart.hidden = !(k.status === 'idle' || k.status === 'paused');
        bPause.hidden = k.status !== 'running';
        bDone.hidden = done;
        bDone.disabled = k.status === 'idle';
        bStart.addEventListener('click', function () { k.segments.push({ s: Date.now() }); k.status = 'running'; self.save(); self.render(); });
        bPause.addEventListener('click', function () { stop(k); k.status = 'paused'; self.save(); self.render(); });
        bDone.addEventListener('click', function () { stop(k); k.status = 'completed'; self.save(); self.render(); });

        if (v === 'calm') this.calm(card, k, done);
        return card;
    };

    // やったことの見せ方（A・B は行、D は今を大きく＋チップ、C は帯に書くので何も出さない）
    Board.prototype.buildArea = function (k, area, next, done) {
        var v = this.variant, last = k.items.length - 1;
        function copyable(node, text) {
            if (done) return;
            node.classList.add('is-copyable');
            node.title = COPY_TITLE;
            node.addEventListener('click', function () { copyTo(next, text); });
        }
        if (v === 'bar' || !k.items.length) return;

        if (v === 'now') {
            var it = k.items[last];
            var now = el('div', 'mock-now' + (k.status === 'running' ? ' is-running' : ''));
            now.append(el('div', 'mock-now__label', done ? '最後にやっていたこと' : (k.status === 'running' ? 'いまやっていること' : '一時停止中')));
            var row = el('div', 'mock-now__row');
            row.append(dot(colorOf(k, it.text)), el('span', 'mock-now__text', it.text));
            var lap = el('span', 'mock-now__lap');
            lap.dataset.glaps = String(last);
            row.append(lap);
            now.append(row);
            area.append(now);
            if (last > 0) {
                var chips = el('div', 'mock-chips');
                k.items.slice(0, last).forEach(function (x, i) {
                    var c = el('button', 'mock-chip');
                    c.type = 'button';
                    c.append(dot(colorOf(k, x.text)), el('span', null, x.text));
                    var s = el('small');
                    s.dataset.glaps = String(i);
                    c.append(s);
                    copyable(c, x.text);
                    chips.append(c);
                });
                area.append(chips);
            }
            return;
        }

        // A は1件1行、B は同じ内容を1行にまとめる
        var rows = v === 'group'
            ? groups(k)
            : k.items.map(function (it, i) { return { text: it.text, idx: [i] }; });
        var ol = el('ol', 'mock-items');
        rows.forEach(function (r) {
            var isNow = r.idx.indexOf(last) >= 0 && k.status === 'running';
            var li = el('li', 'mock-item' + (isNow ? ' is-current' : ''));
            li.append(dot(colorOf(k, r.text)), el('span', 'mock-item__text', r.text));
            if (r.idx.length > 1) li.append(el('span', 'mock-item__count', '×' + r.idx.length));
            var lap = el('span', 'mock-item__lap');
            lap.dataset.glaps = r.idx.join(',');
            li.append(lap);
            if (!done) {
                copyable(li, r.text);
                var copy = el('button', 'mock-item__copy');
                copy.type = 'button';
                copy.innerHTML = COPY_SVG;
                copy.setAttribute('aria-label', '「' + r.text + '」を入力欄に写す');
                li.append(copy);
            }
            ol.append(li);
        });
        area.append(ol);
    };

    // E: 盤全体で最近やったこと（新しい順・重ならないように・今やっているものは除く）
    Board.prototype.recentTexts = function (k) {
        var all = [];
        this.state.komas.forEach(function (x) { x.items.forEach(function (it) { all.push(it); }); });
        var cur = k.items.length ? k.items[k.items.length - 1].text : null;
        var seen = {}, out = [];
        for (var i = all.length - 1; i >= 0 && out.length < 5; i--) {
            var t = all[i].text;
            if (t === cur || seen[t]) continue;
            seen[t] = true;
            out.push(t);
        }
        return out;
    };

    // E: 棚の1行（完了したコマ）。押すと中身が開く
    Board.prototype.buildShelfRow = function (k, ix) {
        var self = this;
        var row = el('div', 'mock-shelf__row');
        row.dataset.ix = ix;
        var head = el('button', 'mock-shelf__head');
        head.type = 'button';
        var minibar = el('span', 'mock-shelf__bar');
        if (k.items.length) fillSegs(minibar, k, false);
        var time = el('span', 'mock-shelf__time');
        time.dataset.ref = 'elapsed';
        head.append(
            el('span', 'mock-shelf__check', '✓'),
            el('span', 'mock-shelf__slot', 'コマ ' + (ix + 1)),
            el('span', 'mock-shelf__text', summary(k)),
            minibar,
            time
        );
        head.title = this.open[k.id] ? '畳む' : '中身を開く';
        head.addEventListener('click', function () { self.open[k.id] = !self.open[k.id]; self.render(); });
        row.append(head);
        if (this.open[k.id] && k.items.length) {
            var ol = el('ol', 'mock-items mock-shelf__items');
            k.items.forEach(function (it, i) {
                var li = el('li', 'mock-item');
                li.append(dot(colorOf(k, it.text)), el('span', 'mock-item__text', it.text));
                var lap = el('span', 'mock-item__lap');
                lap.dataset.glaps = String(i);
                li.append(lap);
                ol.append(li);
            });
            row.append(ol);
        }
        return row;
    };

    // F: ボタンを減らす。時間を押すと停止・再開、プロジェクト欄は必要なときだけ
    Board.prototype.calm = function (card, k, done) {
        var self = this;
        var time = card.querySelector('.koma-card__time');
        time.innerHTML = '';
        var tbtn = el('button', 'mock-calm-time');
        tbtn.type = 'button';
        var big = el('span', 'koma-card__time-elapsed');
        big.dataset.ref = 'elapsed';
        var left = el('span', 'mock-calm-time__left');
        left.dataset.ref = 'left';
        var hint = el('span', 'mock-calm-time__hint',
            done ? '' : k.status === 'running' ? '押すと一時停止' : k.status === 'paused' ? '押すと再開' : 'Enter で開始');
        tbtn.append(big, left, hint);
        tbtn.disabled = done || k.status === 'idle';
        tbtn.addEventListener('click', function () {
            if (k.status === 'running') { stop(k); k.status = 'paused'; }
            else if (k.status === 'paused') { k.segments.push({ s: Date.now() }); k.status = 'running'; }
            else return;
            self.save(); self.render();
        });
        time.append(tbtn);
        card.querySelector('.koma-card__progress-labels').hidden = true;
        ref(card, 'start').hidden = true;
        ref(card, 'pause').hidden = true;

        // プロジェクトは小さなタグにして、押したら欄を開く
        var field = card.querySelector('.koma-card__project-field');
        field.hidden = true;
        var tag = el('button', 'mock-calm-proj' + (k.project ? ' has-value' : ''), k.project ? '#' + k.project : '＋ プロジェクト');
        tag.type = 'button';
        tag.addEventListener('click', function () {
            tag.hidden = true;
            field.hidden = false;
            ref(card, 'project').focus();
        });
        field.before(tag);
    };

    // 毎秒: 時間・分数・バーの幅だけ書き換える（入力中のフォーカスを壊さないよう作り直さない）
    Board.prototype.tick = function () {
        var self = this;
        this.state.komas.forEach(function (k, ix) {
            var card = self.grid.querySelector('[data-ix="' + ix + '"]');
            if (!card) return;
            var sec = elapsedSec(k);
            var pct = Math.floor(sec / KOMA_SEC * 100);
            var fill = ref(card, 'fill');
            if (fill) fill.style.width = Math.min(pct, 100) + '%';
            setText(card, 'pct', pct + '%');
            setText(card, 'over', sec > KOMA_SEC ? '+' + Math.floor((sec - KOMA_SEC) / 60) + '分超過' : '');
            setText(card, 'elapsed', fmt(sec));
            setText(card, 'remaining', fmt(KOMA_SEC - sec));
            setText(card, 'left', k.status === 'completed' ? '' : sec > KOMA_SEC ? Math.floor((sec - KOMA_SEC) / 60) + '分超過' : '残り ' + Math.ceil((KOMA_SEC - sec) / 60) + '分');
            var secs = itemSecs(k);
            card.querySelectorAll('[data-glaps]').forEach(function (e) {
                e.textContent = mins(e.dataset.glaps.split(',').reduce(function (a, i) { return a + (secs[+i] || 0); }, 0));
            });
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
