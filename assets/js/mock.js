/**
 * モックタブ（#T-037）: 1コマに内容を複数入れられるコマ画面の案。
 * 保存は localStorage だけ（本物のコマには触れない）。案ごとに別のデータ。
 *
 * どの案も共通:
 * - やったことは「そのときやっていたこと」の記録（ToDo ではない）
 * - 入力欄に入れて Enter → その作業を始める（前のは終わっていなくても次へ進む）。止まっていたらタイマーも動かす
 * - 前にやったことを押す → その文字を入力欄に写してフォーカス。そのまま Enter／書き換えてから Enter
 * - 1つの作業の分数 = 始めてから次を始めるまでの経過（停止中は数えない）
 *
 * A: カード（Board）。B〜E: カードをやめた別の作り（View。1日を1本の流れで持ち、動いているコマは常に1つ）
 *   B focus    集中画面
 *   C timeline 1日のタイムライン
 *   D chat     チャットのように書く
 *   E ring     時計の円
 */
(function () {
    'use strict';

    var KOMA_SEC = 80 * 60;
    var COPY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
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
    // 経過の何秒目が、実際の何時何分か（停止中を飛ばして数える）
    function clockAt(k, offsetSec) {
        var now = Date.now(), acc = 0, ms = offsetSec * 1000;
        for (var i = 0; i < k.segments.length; i++) {
            var g = k.segments[i], len = (g.e || now) - g.s;
            if (ms <= acc + len) return new Date(g.s + (ms - acc));
            acc += len;
        }
        var last = k.segments[k.segments.length - 1];
        return new Date(last ? (last.e || now) : now);
    }
    function hm(d) { return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }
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
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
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
    // A: カード（行を並べる・プログレスバーを色分け）
    // =========================================================
    var tpl = document.getElementById('mock-card-tpl');

    function Board(grid) {
        this.grid = grid;
        this.keyName = grid.dataset.key;
        this.key = 'koma-mock-v2-' + this.keyName;
        this.cards = +grid.dataset.cards || 6;
        this.open = {};
        // 前の版（koma-mock-v2）のデータを引き継ぐ
        if (!localStorage.getItem(this.key) && localStorage.getItem('koma-mock-v2')) {
            localStorage.setItem(this.key, localStorage.getItem('koma-mock-v2'));
            localStorage.removeItem('koma-mock-v2');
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
            var n = groups(k).length;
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
        ref(card, 'remove').hidden = k.status !== 'idle' || k.segments.length > 0;

        bStart.addEventListener('click', function () { k.segments.push({ s: Date.now() }); k.status = 'running'; self.save(); self.render(); });
        bPause.addEventListener('click', function () { stop(k); k.status = 'paused'; self.save(); self.render(); });
        bDone.addEventListener('click', function () { stop(k); k.status = 'completed'; self.save(); self.render(); });
        ref(card, 'remove').addEventListener('click', function () { self.state.komas.splice(ix, 1); self.save(); self.render(); });
        return card;
    };

    // 毎秒: 時間・分数・バーの幅だけ書き換える（入力中のフォーカスを壊さないよう作り直さない）
    Board.prototype.tick = function () {
        var self = this;
        this.state.komas.forEach(function (k, ix) {
            var card = self.grid.querySelector('.mock-card[data-ix="' + ix + '"]');
            if (!card) return;
            var sec = elapsedSec(k);
            var pct = Math.floor(sec / KOMA_SEC * 100);
            ref(card, 'fill') && (ref(card, 'fill').style.width = Math.min(pct, 100) + '%');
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

    // =========================================================
    // B〜E: 1日を1本の流れで持つ案
    // =========================================================
    function View(root) {
        var self = this;
        this.root = root;
        this.kind = root.dataset.view;
        this.keyName = root.dataset.key;
        // v1.18.0 の B〜E（カード版）とはデータの形が違うので別キー。古いキーは消す
        this.key = 'koma-mock-v3-' + this.keyName;
        localStorage.removeItem('koma-mock-v2-' + this.keyName);
        this.state = loadKomas(this.key, 0);
        root.classList.add('mxv-' + this.kind);  // mx-focus などの中身のクラスとぶつけない
        root.innerHTML =
            '<div class="mx-display" data-ref="display"></div>' +
            '<div class="mx-controls">' +
            '  <input type="text" class="koma-card__name-input mx-input" data-ref="input" placeholder="やることを入れて Enter で開始">' +
            '  <div class="mx-buttons">' +
            '    <button type="button" class="btn btn-pause" data-ref="pause">停止</button>' +
            '    <button type="button" class="btn btn-start" data-ref="resume">再開</button>' +
            '    <button type="button" class="btn btn-complete" data-ref="complete">このコマを完了</button>' +
            '  </div>' +
            '</div>';
        this.display = ref(root, 'display');
        this.input = ref(root, 'input');
        if (this.kind === 'chat') root.insertBefore(this.display, root.firstChild);  // チャットは入力欄が下

        // Enter でその作業を始める（動いているコマがなければ新しいコマ）
        this.input.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' || e.isComposing) return;
            e.preventDefault();
            var v = self.input.value.trim();
            if (!v) return;
            var k = self.current();
            if (!k) { k = newKoma(); self.state.komas.push(k); }
            if (k.status !== 'running') k.segments.push({ s: Date.now() });
            k.status = 'running';
            k.items.push({ text: v, start: elapsedSec(k) });
            self.input.value = '';
            self.save(); self.draw();
        });
        ref(root, 'pause').addEventListener('click', function () { var k = self.current(); if (k) { stop(k); k.status = 'paused'; self.save(); self.draw(); } });
        ref(root, 'resume').addEventListener('click', function () { var k = self.current(); if (k) { k.segments.push({ s: Date.now() }); k.status = 'running'; self.save(); self.draw(); } });
        ref(root, 'complete').addEventListener('click', function () { var k = self.current(); if (k) { stop(k); k.status = 'completed'; self.save(); self.draw(); } });
        // 前にやったことを押したら入力欄に写す
        root.addEventListener('click', function (e) {
            var c = e.target.closest('[data-copy]');
            if (!c) return;
            self.input.value = c.dataset.copy;
            self.input.focus();
            self.input.setSelectionRange(self.input.value.length, self.input.value.length);
        });
        this.draw();
    }
    View.prototype.current = function () {
        var ks = this.state.komas;
        var k = ks[ks.length - 1];
        return k && k.status !== 'completed' ? k : null;
    };
    View.prototype.save = function () { localStorage.setItem(this.key, JSON.stringify(this.state)); };
    View.prototype.reset = function () { localStorage.removeItem(this.key); this.state = loadKomas(this.key, 0); this.draw(); };
    View.prototype.draw = function () {
        var k = this.current();
        ref(this.root, 'pause').hidden = !k || k.status !== 'running';
        ref(this.root, 'resume').hidden = !k || k.status !== 'paused';
        ref(this.root, 'complete').hidden = !k;
        this.input.placeholder = k ? 'やることを入れて Enter（今のコマの続き）' : 'やることを入れて Enter で新しいコマを開始';
        this.display.innerHTML = VIEWS[this.kind].call(this, this.state.komas, k);
        // チャットは書き足したときだけ下へ送る（毎秒は送らない。上を読んでいても戻されないように）
        var n = this.state.komas.reduce(function (a, x) { return a + x.items.length + (x.status === 'completed' ? 1 : 0); }, 0);
        if (this.kind === 'chat' && n !== this.lastN) this.display.scrollTop = this.display.scrollHeight;
        this.lastN = n;
        setTotal(this.keyName, this.state.komas);
    };

    function copyAttr(text) { return ' data-copy="' + esc(text) + '" title="押すと入力欄に写す"'; }
    function nowItem(k) { return k && k.items.length ? k.items[k.items.length - 1] : null; }
    function itemColorByKoma(ix) { return COLORS[ix % COLORS.length]; }

    var VIEWS = {
        // B: 集中画面
        focus: function (komas, k) {
            var dots = komas.map(function (x, i) {
                var cls = x.status === 'completed' ? 'is-done' : (x === k ? 'is-now' : '');
                return '<span class="mx-dot ' + cls + '" title="コマ' + (i + 1) + ' ' + mins(elapsedSec(x)) + '">' + (i + 1) + '</span>';
            }).join('');
            var head = '<div class="mx-dots">' + (dots || '<span class="mx-muted">まだコマはありません</span>') + '</div>';
            if (!k) return head + '<div class="mx-focus-empty">下に今からやることを入れると、ここに大きく出ます</div>';
            var sec = elapsedSec(k), secs = itemSecs(k), it = nowItem(k);
            var crumbs = k.items.map(function (x, i) {
                return '<button type="button" class="mx-crumb' + (i === k.items.length - 1 ? ' is-now' : '') + '"' + copyAttr(x.text) + '>' + esc(x.text) + ' <small>' + mins(secs[i]) + '</small></button>';
            }).join('<span class="mx-arrow">→</span>');
            var used = 0;
            var bar = k.items.map(function (x, i) {
                var w = Math.max(0, Math.min(secs[i], KOMA_SEC - used)); used += w;
                return '<span style="width:' + (w / KOMA_SEC * 100) + '%;background:' + colorOf(k, x.text) + '"></span>';
            }).join('');
            return head +
                '<div class="mx-focus">' +
                '  <div class="mx-focus__label">' + (k.status === 'running' ? 'いまやっていること' : '一時停止中') + '　コマ' + komas.length + '</div>' +
                '  <div class="mx-focus__now">' + esc(it ? it.text : '') + '</div>' +
                '  <div class="mx-focus__time">' + fmt(sec) + '<small> / 1:20:00' + (sec > KOMA_SEC ? '（+' + Math.floor((sec - KOMA_SEC) / 60) + '分）' : '') + '</small></div>' +
                '  <div class="mx-seg-bar">' + bar + '</div>' +
                '  <div class="mx-crumbs">' + crumbs + '</div>' +
                '</div>';
        },

        // C: 1日のタイムライン
        timeline: function (komas, k) {
            if (!komas.length) return '<div class="mx-muted mx-pad">今日はまだ何もしていません。下に入れて始めると、ここに時間の流れができます。</div>';
            var html = '';
            komas.forEach(function (x, ki) {
                var secs = itemSecs(x);
                html += '<div class="mx-tl-koma" style="--c:' + itemColorByKoma(ki) + '">' +
                    '<div class="mx-tl-koma__head">コマ' + (ki + 1) + '　' + (x.status === 'completed' ? '完了 ' : '') + mins(elapsedSec(x)) + '</div>';
                x.items.forEach(function (it, i) {
                    var h = Math.max(30, Math.min(160, secs[i] / 60 * 2));  // 1分 = 2px（30〜160px）
                    var isNow = x === k && i === x.items.length - 1 && x.status === 'running';
                    html += '<div class="mx-tl-item' + (isNow ? ' is-now' : '') + '" style="height:' + h + 'px">' +
                        '<span class="mx-tl-item__time">' + hm(clockAt(x, it.start)) + '</span>' +
                        '<button type="button" class="mx-tl-item__body"' + copyAttr(it.text) + '>' + esc(it.text) + ' <small>' + mins(secs[i]) + '</small></button>' +
                        '</div>';
                });
                html += '</div>';
            });
            var now = new Date();
            html += '<div class="mx-tl-now"><span>' + hm(now) + '</span>いま' + (k ? '（コマ' + komas.length + ' ' + fmt(elapsedSec(k)) + '）' : '') + '</div>';
            return html;
        },

        // D: チャットのように書く
        chat: function (komas, k) {
            if (!komas.length) return '<div class="mx-muted mx-pad">今やっていることを、下の欄に送ってください。</div>';
            var html = '';
            komas.forEach(function (x, ki) {
                var secs = itemSecs(x);
                x.items.forEach(function (it, i) {
                    var isNow = x === k && i === x.items.length - 1;
                    html += '<div class="mx-msg' + (isNow ? ' is-now' : '') + '">' +
                        '<button type="button" class="mx-msg__bubble"' + copyAttr(it.text) + '>' + esc(it.text) + '</button>' +
                        '<span class="mx-msg__meta">' + hm(clockAt(x, it.start)) + '・' + mins(secs[i]) + (isNow && x.status === 'running' ? '（作業中）' : '') + '</span>' +
                        '</div>';
                });
                if (x.status === 'completed') {
                    html += '<div class="mx-sep"><span>コマ' + (ki + 1) + ' 完了　' + mins(elapsedSec(x)) + '</span></div>';
                } else if (x.status === 'paused') {
                    html += '<div class="mx-sep is-pause"><span>一時停止中</span></div>';
                }
            });
            return html;
        },

        // E: 時計の円
        ring: function (komas, k) {
            function ring(x, size, stroke, withText) {
                var r = (size - stroke) / 2, c = 2 * Math.PI * r, secs = itemSecs(x), used = 0;
                var arcs = x.items.map(function (it, i) {
                    var w = Math.max(0, Math.min(secs[i], KOMA_SEC - used));
                    var a = '<circle r="' + r + '" cx="' + size / 2 + '" cy="' + size / 2 + '" fill="none" stroke="' + colorOf(x, it.text) + '" stroke-width="' + stroke +
                        '" stroke-dasharray="' + (w / KOMA_SEC * c) + ' ' + c + '" stroke-dashoffset="' + (-used / KOMA_SEC * c) + '"/>';
                    used += w;
                    return a;
                }).join('');
                return '<svg class="mx-ring__svg" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
                    '<g transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')">' +
                    '<circle r="' + r + '" cx="' + size / 2 + '" cy="' + size / 2 + '" fill="none" stroke="var(--bg-input)" stroke-width="' + stroke + '"/>' + arcs +
                    '</g></svg>';
            }
            var past = komas.filter(function (x) { return x !== k; }).map(function (x) {
                var top = itemSecs(x), i = top.indexOf(Math.max.apply(null, top));
                return '<div class="mx-ring-mini" title="' + esc(x.items.map(function (t) { return t.text; }).join(' / ')) + '">' + ring(x, 56, 8) +
                    '<span>' + (x.items[i] ? esc(x.items[i].text) : '') + '<small>' + mins(elapsedSec(x)) + '</small></span></div>';
            }).join('');
            var main;
            if (k) {
                var sec = elapsedSec(k), secs = itemSecs(k), it = nowItem(k);
                var legend = groups(k).map(function (g) {
                    var s = g.idx.reduce(function (a, i) { return a + secs[i]; }, 0);
                    return '<button type="button" class="mx-legend"' + copyAttr(g.text) + '><i style="background:' + colorOf(k, g.text) + '"></i>' + esc(g.text) + '<small>' + mins(s) + '</small></button>';
                }).join('');
                main = '<div class="mx-ring-main">' +
                    '<div class="mx-ring-wrap">' + ring(k, 220, 18) +
                    '<div class="mx-ring-center"><small>' + (k.status === 'running' ? 'いま' : '停止中') + '</small><b>' + esc(it ? it.text : '') + '</b><span>' + fmt(sec) + '</span>' +
                    (sec > KOMA_SEC ? '<em>+' + Math.floor((sec - KOMA_SEC) / 60) + '分超過</em>' : '') + '</div></div>' +
                    '<div class="mx-legends">' + legend + '</div></div>';
            } else {
                main = '<div class="mx-muted mx-pad">下に入れて始めると、ここに円が埋まっていきます。</div>';
            }
            return main + (past ? '<div class="mx-ring-past">' + past + '</div>' : '');
        },
    };

    // ---- 起動 ----
    var all = [];
    document.querySelectorAll('.mock-board').forEach(function (g) { all.push(new Board(g)); });
    document.querySelectorAll('.mx-view').forEach(function (r) { all.push(new View(r)); });
    document.getElementById('mock-reset').addEventListener('click', function () {
        if (!confirm('モックの入力を全部消しますか？（A〜E すべて。本物のコマには影響しません）')) return;
        all.forEach(function (b) { b.reset(); });
    });
    setInterval(function () {
        all.forEach(function (b) { if (b instanceof Board) b.tick(); else b.draw(); });
    }, 1000);
})();
