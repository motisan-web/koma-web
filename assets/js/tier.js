/**
 * Tier（#T-021）
 * window.TIER（tier.php が作業日.md と data/tier/<週>.json から作る）を描き、操作を api/tier.php に保存する。
 * 見た目と演出の元は mock/tier-v7.html。
 */
(function () {
    const T = window.TIER;
    if (!T) return;
    const HOLIDAY = T.mode === 'holiday';
    let spareOpen = !!T.spareOpen;
    const SPARE = /^【余力があれば】/;
    const IMG = ['img1', 'img2', 'img3'];
    const WORDS = ['すごい！', 'その調子！', 'ナイス！', 'えらい！', 'いいね！', 'さすが！', 'やったね！', '天才！', 'グッジョブ！', 'かんぺき！'];
    const BTN_WORDS = { ring: ['ナイス運動！', 'えらい！', 'いい汗！', 'その調子！'], img: ['スッキリ！', 'えらい！', 'ナイス！', 'かんぺき！'] };
    const COLORS = ['#e9824f', '#f5c04a', '#7cc561', '#3987e5', '#d55181', '#1baf7a'];
    const RING_SVG = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3"><circle cx="16" cy="16" r="11"/><rect x="11" y="2" width="10" height="6" rx="2" fill="currentColor" stroke="none"/><rect x="11" y="24" width="10" height="6" rx="2" fill="currentColor" stroke="none"/></svg>';
    const PHOTO_SVG = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><rect x="4" y="7" width="24" height="19" rx="4"/><circle cx="12" cy="14" r="2.5" fill="currentColor" stroke="none"/><path d="M6 24l7-7 5 5 3-3 5 5"/></svg>';

    let state = normalize(T.state);
    let entering = {};
    let editing = null;
    const openInfo = {};   // 説明を開いている項目（一覧を描き直しても閉じない）

    const $ = id => document.getElementById(id);
    function el(tag, cls, text) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }
    function normalize(s) {
        // PHP の空配列は [] で来ることがあるので、checks と memos はオブジェクトにそろえる
        const obj = v => (v && !Array.isArray(v) && typeof v === 'object') ? v : {};
        return { week_start: s.week_start, checks: obj(s.checks), memos: obj(s.memos), usage: s.usage || [], ring: s.ring || [] };
    }
    function md(iso) { const d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate(); }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    function center(n) { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function addTemp(n, ms) { document.body.appendChild(n); setTimeout(() => n.remove(), ms); }

    function showError(msg) {
        $('tier-error').textContent = msg;
        $('tier-error').hidden = !msg;
    }
    async function api(action, params) {
        showError('');
        const res = await fetch('/api/tier.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ action, week: T.start, mode: T.mode }, params || {})),
        }).then(r => r.json()).catch(() => ({ ok: false, error: '通信に失敗しました' }));
        if (res.ok) { state = normalize(res.state); spareOpen = !!res.spareOpen; }
        else showError(res.error || '保存に失敗しました');
        return res.ok;
    }

    // ===== 一覧 =====
    function isDone(it) { return it.done || !!state.checks[it.id]; }
    function tierItems() { return T.items.filter(it => !it.spare && !it.image && !isDone(it)); }
    function spareItems() { return T.items.filter(it => it.spare && !it.image && !isDone(it)); }
    // 週の進捗: Tier の項目（余力・画像整理は除く）のうち完了した割合。md の [x] も数える
    function progress() {
        const all = T.items.filter(it => !it.spare && !it.image);
        const done = all.filter(isDone).length;
        return { done, total: all.length, pct: all.length ? Math.round(done / all.length * 100) : 0 };
    }

    function row(it) {
        const li = el('li', entering[it.id] ? 'is-entering' : '');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.disabled = !it.id;   // 休日.md の id がない行はチェックできない
        cb.setAttribute('aria-label', it.title + ' を完了にする');
        cb.onchange = async () => {
            cb.disabled = true;
            // 余力の項目は進捗に数えないので、+●% と節目は出さない
            const before = progress();
            const after = HOLIDAY || it.spare ? before.pct : (before.total ? Math.round((before.done + 1) / before.total * 100) : 0);
            celebrate(cb, after - before.pct, after, before.pct);
            const saved = api('check', { id: it.id });
            setTimeout(() => li.classList.add('is-leaving'), 230);
            await Promise.all([saved, new Promise(r => setTimeout(r, 450))]);
            const next = HOLIDAY ? null : tierItems()[T.limit - 1];
            if (next) entering[next.id] = true;
            render(true);
        };
        li.appendChild(cb);
        li.appendChild(el('span', 'tier-tasks__title', it.title.replace(SPARE, '')));
        let info = null;
        if (it.info && it.info.length) {
            info = el('div', 'tier-info');
            info.id = 'info-' + it.id;
            it.info.forEach(line => info.appendChild(el('p', '', line)));
            info.hidden = !openInfo[it.id];
            const i = el('button', 'tier-info-btn', 'i');
            i.type = 'button';
            i.setAttribute('aria-label', it.title + ' の説明');
            i.setAttribute('aria-controls', info.id);
            i.setAttribute('aria-expanded', String(!info.hidden));
            i.onclick = () => {
                info.hidden = !info.hidden;
                openInfo[it.id] = !info.hidden;
                i.setAttribute('aria-expanded', String(!info.hidden));
            };
            li.appendChild(i);
        }
        const memo = state.memos[it.id];
        const m = el('button', 'tier-memo-btn' + (memo ? ' has' : ''), memo ? 'メモ ●' : 'メモ');
        m.type = 'button';
        m.setAttribute('aria-label', it.title + ' のメモ');
        m.onclick = () => {
            editing = it;
            $('memo-title').textContent = it.title;
            $('memo-text').value = memo || '';
            $('memo-dialog').showModal();
        };
        if (it.id) li.appendChild(m);
        if (info) li.appendChild(info);
        // Ctrl（⌘）+クリックで、今日の空いているコマに入れる（#T-042）。チェックやボタンの動きは止める
        li.title = 'Ctrl+クリックでコマに反映';
        li.addEventListener('click', e => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            e.stopPropagation();
            putKoma(it);
        }, true);
        return li;
    }

    let toastTimer = null;
    function toast(msg) {
        const n = $('tier-toast');
        n.textContent = msg;
        n.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => n.classList.remove('is-on'), 2500);
    }
    let putting = false;
    async function putKoma(it) {
        if (putting) return;
        putting = true;
        const res = await fetch('/api/timer.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'put_input', name: it.title.replace(SPARE, ''), project_id: it.project || '' }),
        }).then(r => r.json()).catch(() => ({ ok: false, error: '通信に失敗しました' }));
        putting = false;
        toast(res.ok ? res.koma.id + '番のコマに入れました' : (res.error || 'コマに入れられませんでした'));
    }

    // ===== 日付の修正（#T-041。「,」キー） =====
    const ymd = iso => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(iso ? new Date(iso) : new Date());
    function openFix() {
        const box = $('fix-rows');
        box.textContent = '';
        const add = (label, value, data) => {
            const row = el('label', 'tier-fix__row');
            row.appendChild(el('span', '', label));
            const input = el('input');
            input.type = 'date';
            input.max = ymd();
            input.value = value;
            input.dataset.before = value;
            Object.assign(input.dataset, data);
            row.appendChild(input);
            box.appendChild(row);
        };
        // md で [x] のものは md が正なので出さない。隠れている余力の項目も、記録がなければ出さない
        T.items.filter(it => it.id && !it.done && (!it.spare || it.image || spareOpen || state.checks[it.id]))
            .forEach(it => add(it.title.replace(SPARE, ''), state.checks[it.id] ? ymd(state.checks[it.id].done_at) : '', { id: it.id }));
        if (!HOLIDAY) {
            for (let i = 0; i < T.ringMax; i++) add('リングフィット ' + (i + 1) + '回目', state.ring[i] ? ymd(state.ring[i].t) : '', { ring: i });
        }
        const d = $('fix-dialog');
        d.returnValue = '';
        d.showModal();
    }
    $('fix-dialog').addEventListener('close', async () => {
        if ($('fix-dialog').returnValue !== 'save') return;
        const inputs = Array.from($('fix-rows').querySelectorAll('input'));
        const changed = inputs.filter(i => i.value !== i.dataset.before);
        let ok = true;
        for (const i of changed.filter(i => i.dataset.id)) {
            ok = await api('set_date', { id: i.dataset.id, date: i.value || null });
            if (!ok) break;
        }
        if (ok && changed.some(i => i.dataset.ring !== undefined)) {
            ok = await api('ring_set', { dates: inputs.filter(i => i.dataset.ring !== undefined).map(i => i.value || null) });
        }
        render();
        if (ok && changed.length) toast('保存しました');
    });
    document.addEventListener('keydown', e => {
        if (e.key !== ',' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return;
        const t = e.target;
        if (t && (/^(input|textarea|select)$/i.test(t.tagName) && t.type !== 'checkbox' || t.isContentEditable)) return;
        if (document.querySelector('dialog[open]')) return;
        e.preventDefault();
        openFix();
    });

    function renderProg(animate) {
        const p = progress();
        $('prog-fill').style.width = p.pct + '%';
        $('prog-bar').setAttribute('aria-valuenow', p.pct);
        $('prog-count').textContent = p.done + ' / ' + p.total + ' 完了';
        $('prog-pct').textContent = p.pct + '%';
        $('prog').classList.toggle('is-full', p.total > 0 && p.pct >= 100);
        if (animate) {
            [['prog', 'is-shine'], ['prog-pct', 'is-bump']].forEach(([id, c]) => {
                const n = $(id);
                n.classList.remove(c); void n.offsetWidth; n.classList.add(c);
            });
        }
    }

    // 解除の前に確認する。OK のときだけ onOk を呼ぶ
    function confirmUndo(opt, onOk) {
        const d = $('confirm-dialog');
        $('confirm-icon').innerHTML = opt.icon;
        $('confirm-icon').className = 'tier-confirm__icon' + (opt.img ? ' is-img' : '');
        $('confirm-title').textContent = opt.title;
        $('confirm-text').textContent = opt.text;
        d.returnValue = '';
        d.onclose = () => { d.onclose = null; if (d.returnValue === 'ok') onOk(); };
        d.showModal();
    }

    function renderRing() {
        const box = $('ring');
        box.textContent = '';
        for (let i = 0; i < T.ringMax; i++) {
            const r = state.ring[i];
            const b = el('button', 'tier-ib' + (r ? ' is-on' : ''));
            b.type = 'button';
            b.setAttribute('aria-pressed', String(!!r));
            b.setAttribute('aria-label', 'リングフィット ' + (i + 1) + '回目' + (r ? '（' + md(r.t) + '）' : ''));
            b.innerHTML = RING_SVG;
            if (r) b.appendChild(el('span', 'tier-chip num', md(r.t)));
            // 押すと記録（何回目かは押した順）、記録のあるボタンは確認してから取り消す
            b.onclick = async () => {
                if (!r) {
                    b.disabled = true;
                    if (await api('ring_add')) {
                        renderRing();
                        stampButton(box.querySelectorAll('.tier-ib')[state.ring.length - 1], 'ring');
                    } else renderRing();
                    return;
                }
                confirmUndo({ icon: RING_SVG, title: md(r.t) + ' のリングフィットを取り消しますか？', text: 'あとの記録がある場合は、1つ前に繰り上がります。' }, async () => {
                    await api('ring_remove', { index: i });
                    renderRing();
                });
            };
            box.appendChild(b);
        }
    }

    function renderImage() {
        const box = $('image');
        box.textContent = '';
        IMG.forEach(id => {
            const it = T.items.find(x => x.id === id);
            if (!it) return;
            const c = state.checks[id];
            const done = isDone(it);
            const b = el('button', 'tier-ib' + (done ? ' is-on' : ''));
            b.type = 'button';
            b.setAttribute('aria-pressed', String(done));
            b.setAttribute('aria-label', it.title + (done ? '（完了）' : ''));
            b.innerHTML = PHOTO_SVG;
            b.appendChild(el('span', 'tier-ib__n num', '500'));
            if (done) b.appendChild(el('span', 'tier-chip num', c ? md(c.done_at) : '済'));
            b.onclick = async () => {
                if (it.done) return;   // md で [x] のものは md が正なので戻せない
                if (!c) {
                    b.disabled = true;
                    const ok = await api('check', { id });
                    renderImage();
                    if (ok) stampButton(box.querySelectorAll('.tier-ib')[IMG.indexOf(id)], 'img');
                    return;
                }
                confirmUndo({ icon: PHOTO_SVG, img: true, title: it.title.replace(SPARE, '') + ' の完了を取り消しますか？', text: md(c.done_at) + ' に完了した記録が消えます。' }, async () => {
                    await api('uncheck', { id });
                    renderImage();
                });
            };
            box.appendChild(b);
        });
    }

    function renderUsage() {
        // 前の週の記録（usagePast）も合わせて、週が変わっても最後の値を出し続ける（#T-028）
        const time = p => new Date(p.t).getTime();
        const all = (T.usagePast || []).concat(state.usage).sort((a, b) => time(a) - time(b));
        const last = all.length ? all[all.length - 1] : null;
        // 推移は今日を含む直近 T.usageDays 日分
        const jst = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
        const t0 = new Date(jst + 'T00:00:00+09:00').getTime() - (T.usageDays - 1) * 864e5, span = T.usageDays * 864e5;
        const log = all.filter(p => time(p) >= t0);
        const v = last ? last.pct : 0;
        $('usage-fill').style.width = v + '%';
        $('usage-bar').classList.toggle('is-high', v >= 80);
        $('usage-bar').setAttribute('aria-valuenow', v);
        if (document.activeElement !== $('usage-input')) $('usage-input').value = last ? v : '';
        $('usage-meta').textContent = last ? md(last.t) + ' 時点・直近' + T.usageDays + '日で' + log.length + '件' : 'まだ入力がありません';
        const svg = $('usage-spark');
        if (log.length < 2) { svg.innerHTML = ''; return; }
        const pts = log.map(p => {
            const x = Math.max(0, Math.min(100, (time(p) - t0) / span * 100));
            return x.toFixed(1) + ',' + (26 - p.pct * .24).toFixed(1);
        });
        svg.innerHTML = '<polyline points="' + pts.join(' ') + '" fill="none" stroke="var(--accent)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>';
    }

    // 休日は見出し（Tier1〜3）ごとに、未完了を全部出す
    function renderHoliday() {
        const box = $('holiday-list');
        box.textContent = '';
        const open = T.items.filter(it => !isDone(it));
        if (!open.length) {
            const ul = el('ul', 'tier-tasks');
            ul.appendChild(el('li', 'tier-tasks__empty', '休日のやりたい事はぜんぶ完了！'));
            box.appendChild(ul);
        }
        Array.from(new Set(open.map(it => it.group))).forEach(group => {
            if (group) box.appendChild(el('h2', 'tier-group', group));
            const ul = el('ul', 'tier-tasks');
            open.filter(it => it.group === group).forEach(it => ul.appendChild(row(it)));
            box.appendChild(ul);
        });
    }

    function render(animate) {
        if (HOLIDAY) { renderHoliday(); return; }
        renderProg(animate);
        const t = $('tier-list');
        t.textContent = '';
        const list = tierItems().slice(0, T.limit);
        if (!list.length) t.appendChild(el('li', 'tier-tasks__empty', '今週の Tier はぜんぶ完了！'));
        list.forEach(it => t.appendChild(row(it)));
        const s = $('spare-list');
        s.textContent = '';
        const sp = spareItems();
        // 今日の目標に届くまでは、余力の項目をまるごと隠す（#T-040）
        const showSpare = spareOpen && sp.length > 0;
        $('spare-wrap').hidden = !showSpare;
        if (!showSpare) {
            s.hidden = true;
            $('spare-toggle').setAttribute('aria-expanded', 'false');
        }
        if (showSpare) sp.forEach(it => s.appendChild(row(it)));
        entering = {};
        renderUsage();
        renderRing();
        renderImage();
    }

    if (!HOLIDAY) {
        $('spare-toggle').onclick = function () {
            const open = $('spare-list').hidden;
            $('spare-list').hidden = !open;
            this.setAttribute('aria-expanded', String(open));
        };
        $('usage-input').onchange = async function () {
            const v = parseInt(this.value, 10);
            if (isNaN(v)) { renderUsage(); return; }
            await api('usage', { pct: Math.max(0, Math.min(100, v)) });
            renderUsage();
        };
    }
    $('memo-dialog').addEventListener('close', async () => {
        const it = editing;
        editing = null;
        if ($('memo-dialog').returnValue !== 'save' || !it) return;
        await api('memo', { id: it.id, text: $('memo-text').value });
        render();
    });

    // ===== 演出 =====
    // チェックしたとき: +●%、チェックの位置から紙吹雪と星、少し遅れて中央に大きな文字と上から紙吹雪
    function celebrate(cb, inc, after, before) {
        const c = center(cb);
        if (inc > 0) {
            const plus = el('span', 'tier-plus num', '+' + inc + '%');
            plus.style.left = c.x + 'px';
            plus.style.top = (c.y - 28) + 'px';
            addTemp(plus, 1200);
        }
        burst(c.x, c.y, 50, 'confetti');
        burst(c.x, c.y, 14, 'star');
        setTimeout(() => {
            const g = el('div', 'tier-big');
            g.appendChild(el('span', '', pick(WORDS)));
            addTemp(g, 1600);
            rain(45);
        }, 180);
        // 節目（50%・100% をまたいだとき）は大きめに
        if (before < 100 && after >= 100) setTimeout(() => { milestone(T.week + ' 完全制覇！', '今週の Tier をぜんぶ終えました'); rain(220); }, 800);
        else if (before < 50 && after >= 50) setTimeout(() => { milestone('半分クリア！', 'この調子でいこう'); rain(120); }, 800);
    }
    // リングフィット・画像整理を押したとき: ボタンにハンコ＋キラキラ
    function stampButton(btn, kind) {
        if (!btn) return;
        const c = center(btn);
        const st = el('span', 'tier-stamp' + (kind === 'ring' ? ' is-ring' : ''), pick(BTN_WORDS[kind]));
        st.style.left = c.x + 'px';
        st.style.top = (c.y - 6) + 'px';
        addTemp(st, 1450);
        burst(c.x, c.y, 22, 'sparkle');
    }
    function milestone(title, sub) {
        const m = el('div', 'tier-milestone'), d = el('div');
        d.appendChild(el('b', '', title));
        d.appendChild(el('small', '', sub));
        m.appendChild(d);
        addTemp(m, 2700);
    }

    // 紙吹雪（canvas）
    const cv = $('fx-canvas'), ctx = cv.getContext('2d');
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let parts = [], running = false;
    function resize() {
        const d = window.devicePixelRatio || 1;
        cv.width = innerWidth * d; cv.height = innerHeight * d;
        ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    addEventListener('resize', resize);
    resize();
    function burst(x, y, n, kind) {
        if (reduce) return;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, sp = (kind === 'sparkle' ? 2 : 4) + Math.random() * (kind === 'confetti' ? 8 : 5);
            parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'confetti' ? 4 : 1), g: kind === 'confetti' ? .25 : .08,
                rot: Math.random() * 6, vr: (Math.random() - .5) * .4, size: kind === 'star' ? 10 + Math.random() * 8 : 6 + Math.random() * 6,
                color: kind === 'sparkle' ? pick(['#f5c04a', '#ffe27a', '#e9824f']) : pick(COLORS), kind, life: 0, max: 60 + Math.random() * 40 });
        }
        loop();
    }
    function rain(n) {
        if (reduce) return;
        for (let i = 0; i < n; i++) {
            parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, g: .05,
                rot: Math.random() * 6, vr: (Math.random() - .5) * .3, size: 7 + Math.random() * 6, color: pick(COLORS), kind: 'confetti', life: 0, max: 240, sway: Math.random() * 6 });
        }
        loop();
    }
    function drawStar(spikes, outer, inner) {
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
            const rr = i % 2 ? inner : outer, a = i * Math.PI / spikes - Math.PI / 2;
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
    }
    function loop() {
        if (running) return;
        running = true;
        (function tick() {
            ctx.clearRect(0, 0, innerWidth, innerHeight);
            parts = parts.filter(p => p.life < p.max && p.y < innerHeight + 40);
            parts.forEach(p => {
                p.life++; p.vy += p.g; p.vx *= .985; p.x += p.vx + (p.sway ? Math.sin(p.life / 10 + p.sway) * .8 : 0); p.y += p.vy; p.rot += p.vr;
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
                ctx.globalAlpha = Math.min(1, (p.max - p.life) / 20);
                ctx.fillStyle = p.color;
                if (p.kind === 'confetti') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * (0.4 + Math.abs(Math.sin(p.life / 6))));
                else if (p.kind === 'star') drawStar(5, p.size / 2, p.size / 4.5);
                else drawStar(4, p.size / 2, p.size / 8);
                ctx.restore();
            });
            if (parts.length) requestAnimationFrame(tick);
            else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
        })();
    }

    render();

    // 別のタブでコマを終えて戻ってきたら、余力の表示を確かめ直す
    document.addEventListener('visibilitychange', async () => {
        if (document.hidden || HOLIDAY || document.querySelector('dialog[open]')) return;
        const before = spareOpen;
        if (await api('refresh') && spareOpen !== before) render();
    });
})();
