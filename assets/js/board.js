/**
 * ボード（board.php）。データは window.BOARD（PHP が backlog を読んで渡す）。保存は /api/board.php。
 * 列: 1 プロジェクト / 2 チャンネル（レーン）/ 3 項目 / 4 スレッド（詳細と操作）。見た目の元は mock/board-chat.html。
 */
(() => {
const B = window.BOARD;
const STALE = 14;
/* レーン = チャンネル。move は「その項目がどこへ移るか」（3列目の見出しに出す） */
const L = {
    ask:    { ch: '回答待ち', move: '回答後 To Claude へ移動' },
    me:     { ch: '作業待ち', move: '作業の結果を送ると To Claude へ移動' },
    ai:     { ch: '進行可能', move: '進めると完了して消える' },
    design: { ch: '設計待ち', move: '設計が決まると 回答待ち か To Claude へ移動' },
    wait:   { ch: '実行待ち', move: '依存先が終わると To Claude へ移動' },
    hold:   { ch: '保留中',   move: '再開すると 設計待ち へ移動' },
    none:   { ch: '未分類',   move: 'レーンのタグがない。そのプロジェクトで doc-check を見る' },
};
const ORDER = ['ask', 'me', 'ai', 'design', 'wait', 'hold'];
const TO_ME = ['ask', 'me'];
const KIND = { idea: '投稿', answer: '回答', result: '作業結果', move: 'レーンの変更' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const nameOf = p => p.name.replace(/（.*?）/g, '').trim() || p.folder;
const days = d => d == null ? '—' : d === 0 ? '今日' : d + '日前';
const PROJ = B.projects;
const COLORS = ['#4f9e3c', '#3f86c7', '#c95a8a', '#e9824f', '#8a6fc7', '#2e9c94', '#b8862b', '#d0564d', '#5b7fa8', '#7a9a3a', '#a65fa0'];
const color = p => COLORS[PROJ.indexOf(p) % COLORS.length];
const initials = p => { const n = nameOf(p); return /^[\x00-\x7F]/.test(n) ? n.replace(/[^A-Za-z0-9 -]/g, '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || n[0] : n.slice(0, 2); };
const face = p => B.icons[p.folder] ? `<img class="face" src="/api/board.php?icon=${encodeURIComponent(p.folder)}&v=${B.icons[p.folder]}" alt="">` : esc(initials(p));
const chip = l => l === 'done' ? `<span class="chip is-done">完了</span>` : `<span class="chip" style="--c:var(--l-${l})"># ${L[l].ch}</span>`;
const band = d => d >= 30 ? '30日以上前' : d >= STALE ? '2週間以上前' : d >= 7 ? '1週間以上前' : '今週';
const same = (a, b) => (a || '').replace(/[`\s？?。]/g, '') === (b || '').replace(/[`\s？?。]/g, '');
const whatOf = i => (i.lines.find(([k]) => k === '何') || i.lines.find(([k]) => !['問い', '案'].includes(k)) || [, ''])[1];
const projOf = f => PROJ.find(p => p.folder === f);

/* 受付箱: まだ取り込まれていない投稿。その項目宛ての投稿があれば「送信済み」として To me などの数から外す */
const posts = p => B.inbox[p.folder] || [];
const pendingFor = (p, id) => posts(p).filter(x => x.target === id);
const isSent = (p, i) => pendingFor(p, i.id).length > 0;
const live = (p, l) => p.items.filter(i => i.lane === l && !isSent(p, i));
const cnt = (p, l) => live(p, l).length;
const allPosts = () => PROJ.flatMap(p => posts(p).map(x => ({ p, x })));

/* 非表示はサーバーに保存（hidden: folder → 'forever' か期限の UNIX 秒） */
const isHidden = p => { const h = B.prefs.hidden[p.folder]; return h === 'forever' || (typeof h === 'number' && h * 1000 > Date.now()); };
const visible = () => PROJ.filter(p => !isHidden(p));

const st = { pj: 'home', ch: 'ask', item: null };
const app = document.getElementById('app');
const $ = id => document.getElementById(id);

async function api(body) {
    try {
        const r = await fetch('/api/board.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({ ok: false, error: '応答を読めませんでした' }));
        if (!j.ok) { toast(j.error || '失敗しました', true); return null; }
        B.inbox = j.inbox; B.prefs = j.prefs;
        if (j.icon) B.icons[body.folder] = j.icon; else delete B.icons[body.folder];
        return j;
    } catch (e) { toast('通信できませんでした', true); return null; }
}

/* ---------- 1列目 ---------- */
function rail() {
    const vis = visible();
    const toMe = vis.reduce((n, p) => n + TO_ME.reduce((m, l) => m + cnt(p, l), 0), 0);
    let h = `<button class="pj pj--home${st.pj === 'home' ? ' is-on' : ''}" data-pj="home" data-tip="ALL（表示中の全プロジェクト）">ALL${toMe ? `<span class="pj__badge num">${toMe}</span>` : ''}</button><hr>`;
    const list = vis.filter(p => p.items.length).sort((a, b) => TO_ME.reduce((m, l) => m + cnt(b, l), 0) - TO_ME.reduce((m, l) => m + cnt(a, l), 0));
    for (const p of list) {
        const you = TO_ME.reduce((m, l) => m + cnt(p, l), 0), ai = cnt(p, 'ai');
        const stale = p.lastDays >= STALE && you + ai > 0;
        h += `<button class="pj${st.pj === p.folder ? ' is-on' : ''}${stale ? ' is-stale' : ''}" data-pj="${esc(p.folder)}" data-ctx="${esc(p.folder)}" style="background:${color(p)}"
            data-tip="${esc(nameOf(p))} ・ To me ${you} ・ To Claude ${ai}${stale ? ` ・ ${p.lastDays}日動いていない` : ''}（右クリックでメニュー）" aria-label="${esc(nameOf(p))}">${face(p)}
            ${ai ? '<span class="pj__dot"></span>' : ''}${you ? `<span class="pj__badge num">${you}</span>` : ''}</button>`;
    }
    const quiet = vis.filter(p => !p.items.length);
    if (quiet.length) h += `<hr>` + quiet.map(p => `<button class="pj is-dim" data-pj="${esc(p.folder)}" data-ctx="${esc(p.folder)}" style="background:${color(p)}" data-tip="${esc(nameOf(p))} ・ やることなし" aria-label="${esc(nameOf(p))}">${face(p)}</button>`).join('');
    const hidden = PROJ.filter(isHidden);
    if (hidden.length) h += `<hr><span class="rail__label">非表示</span>` + hidden.map(p => { const u = B.prefs.hidden[p.folder];
        const left = u === 'forever' ? '' : Math.ceil((u * 1000 - Date.now()) / 864e5) + '日';
        return `<button class="pj is-dim" data-ctx="${esc(p.folder)}" style="background:${color(p)}" data-tip="${esc(nameOf(p))} ・ 非表示${left ? `（あと${left}）` : ''}（右クリックで戻す）" aria-label="${esc(nameOf(p))}（非表示）">${face(p)}${left ? `<span class="pj__clock">${left}</span>` : ''}</button>`; }).join('');
    const n = s => B.others.filter(o => o.state === s).length;
    h += `<button class="pj is-dim" style="background:var(--dim)" data-tip="凍結 ${n('frozen')} ・ 未移行 ${n('legacy')} ・ 対象外 ${n('skip')}（ボードには出さない）" aria-label="ボードに出していないフォルダ">…</button>`;
    $('rail').innerHTML = h;
}

/* ---------- 2列目 ---------- */
const HOME_CH = { ask: '回答待ち', me: '作業待ち', ai: '進行可能一覧', all: '全ての一覧', sent: '取り込み待ち' };
function homeItems(ch) {
    const all = visible().flatMap(p => p.items.map(i => ({ p, i })));
    if (ch === 'all') return all.sort((a, b) => a.i.days - b.i.days);
    return all.filter(({ p, i }) => i.lane === ch && !isSent(p, i)).sort((a, b) => b.i.days - a.i.days);
}
function chBtn(id, name, n, unreadIfAny, c) {
    return `<button class="ch${st.ch === id ? ' is-on' : ''}${unreadIfAny && n ? ' is-unread' : ''}" data-ch="${id}" style="--c:${c}"><span class="ch__hash">#</span><span class="ch__name">${esc(name)}</span>${n ? `<span class="ch__n num">${n}</span>` : ''}</button>`;
}
function side() {
    let h;
    if (st.pj === 'home') {
        const sent = allPosts().length;
        h = `<div class="side__hd"><b>ALL</b><small>${visible().filter(p => p.items.length).length} プロジェクト</small></div><div class="side__list scroll">`;
        h += `<div class="side__group">受付箱</div>` + chBtn('sent', HOME_CH.sent, sent, false, 'var(--muted)');
        h += `<div class="side__group">To me</div>` + ['ask', 'me'].map(c => chBtn(c, HOME_CH[c], homeItems(c).length, true, `var(--l-${c})`)).join('');
        h += `<div class="side__group">To Claude</div>` + chBtn('ai', HOME_CH.ai, homeItems('ai').length, false, 'var(--l-ai)');
        h += `<div class="side__group">Time Line</div>` + chBtn('all', HOME_CH.all, homeItems('all').length, false, 'var(--muted)');
        h += `</div>`;
    } else {
        const p = projOf(st.pj);
        h = `<button class="side__hd is-link${st.ch === 'about' ? ' is-on' : ''}" data-ch="about" title="このプロジェクトの概要を見る"><b>${esc(nameOf(p))}<span class="side__i" aria-hidden="true">i</span></b><small>${p.pj ? 'pj:' + esc(p.pj) : esc(p.folder) + '（ID 未設定）'} ・ 最後のコミット ${days(p.lastDays)}</small></button><div class="side__list scroll">`;
        if (p.inProgress.length) h += `<div class="side__group">ピン留め</div>` + chBtn('prog', '進行中', p.inProgress.length, false, 'var(--accent)');
        h += `<div class="side__group">受付箱</div>` + chBtn('sent', '取り込み待ち', posts(p).length, false, 'var(--muted)');
        h += `<div class="side__group">To me</div>` + TO_ME.map(l => chBtn(l, L[l].ch, cnt(p, l), true, `var(--l-${l})`)).join('');
        h += `<div class="side__group">To Claude</div>` + chBtn('ai', L.ai.ch, cnt(p, 'ai'), false, 'var(--l-ai)');
        h += `<div class="side__group">スタック中</div>` + ['design', 'wait', 'hold'].map(l => chBtn(l, L[l].ch, cnt(p, l), l === 'design', `var(--l-${l})`)).join('');
        if (cnt(p, 'none')) h += chBtn('none', L.none.ch, cnt(p, 'none'), true, 'var(--muted)');
        h += `<div class="side__group">Time Line</div>` + chBtn('all', '全ての一覧', p.items.length, false, 'var(--muted)');
        h += `</div>`;
    }
    $('side').innerHTML = h;
}

/* ---------- 3列目 ---------- */
const head = (title, sub, c, hash = true) => `<div class="main__hd"><button class="menu" data-menu aria-label="プロジェクトとチャンネル">≡</button><h2 style="--c:${c}">${hash ? '<span>#</span> ' : ''}${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
function sentFeed(list, isHome) {
    if (!list.length) return '<div class="empty">取り込み待ちの投稿はありません</div>';
    return list.map(({ p, x }) => {
        const it = x.target ? p.items.find(i => i.id === x.target) : null;
        const what = x.kind === 'move' ? (x.to === 'hold' ? '保留にする' : '再開する') : x.choice ? `「${x.choice}」` : '';
        return `<div class="msg" style="--c:var(--muted)"><div class="msg__av" style="background:${color(p)}">${face(p)}</div><div class="msg__body">
            <div class="msg__meta"><b>${KIND[x.kind] || esc(x.kind)}</b>${x.target ? `<span>${esc(x.target)}</span>` : ''}${isHome ? `<span class="pjn">${esc(nameOf(p))}</span>` : ''}<span class="t">${esc(x.created)}</span>${x.ai ? '<span class="ln" style="--c:var(--l-ai)">Claude だけで進行可</span>' : ''}${x.after ? `<span class="t">${esc(x.after)} より後</span>` : ''}</div>
            ${it ? `<div class="msg__peek">${md(it.title)}</div>` : ''}${what ? `<div class="msg__text">${esc(what)}</div>` : ''}${x.body ? `<div class="msg__text">${esc(x.body)}</div>` : ''}
            <button class="msg__undo" data-unpost="${esc(p.folder)}|${esc(x.file)}">取り消す</button></div></div>`;
    }).join('');
}
/** プロジェクトへの投稿欄（todo・issue を区別せず送る。取り込むセッションが ID とレーンを付ける） */
const composerOf = p => `<form class="composer" data-compose><textarea name="body" placeholder="${esc(nameOf(p))} に送る（todo・issue・思いつき。長文でOK）" aria-label="${esc(nameOf(p))} への投稿"></textarea>
    <div class="composer__bar"><label class="switch"><input type="checkbox" name="ai" role="switch"><span class="switch__track"></span>Claude だけで進行可</label>
    <label class="dep-in">依存関係:<input type="text" name="after" placeholder="T-030" autocomplete="off">より後</label><button class="send" type="submit">送信</button></div></form>`;
function main() {
    const isHome = st.pj === 'home';
    let items, title, sub = '', c, composer = '';
    if (isHome) {
        if (st.ch === 'sent') { $('main').innerHTML = head(HOME_CH.sent, '次にそのプロジェクトを開いた Claude が backlog に取り込む', 'var(--muted)') + `<div class="feed scroll">${sentFeed(allPosts(), true)}</div>`; return; }
        items = homeItems(st.ch); title = HOME_CH[st.ch];
        c = st.ch === 'all' ? 'var(--muted)' : `var(--l-${st.ch})`;
        sub = st.ch === 'all' ? '新しく動いた順' : L[st.ch].move;
    } else {
        const p = projOf(st.pj);
        if (st.ch === 'about') { $('main').innerHTML = about(p); return; }
        if (st.ch === 'sent') { $('main').innerHTML = head('取り込み待ち', '次にこのプロジェクトを開いた Claude が backlog に取り込む', 'var(--muted)') + `<div class="feed scroll">${sentFeed(posts(p).map(x => ({ p, x })), false)}</div>${composerOf(p)}`; return; }
        if (st.ch === 'prog') {
            $('main').innerHTML = head('進行中', '前のセッションが残した作業中のもの', 'var(--accent)') +
                `<div class="feed scroll">${p.inProgress.map(t => `<div class="msg" style="--c:var(--accent)"><div class="msg__av">進</div><div class="msg__body"><div class="msg__title">${md(t)}</div></div></div>`).join('')}</div>`;
            return;
        }
        items = (st.ch === 'all' ? [...p.items].sort((a, b) => a.days - b.days) : live(p, st.ch).sort((a, b) => b.days - a.days)).map(i => ({ p, i }));
        title = st.ch === 'all' ? '全ての一覧' : L[st.ch].ch;
        c = st.ch === 'all' ? 'var(--muted)' : `var(--l-${st.ch})`;
        sub = st.ch === 'all' ? '新しく動いた順' : L[st.ch].move;
        composer = composerOf(p);
    }
    const showLane = st.ch === 'all';
    let feed = '', last = null;
    for (const { p, i } of items) {
        const b = band(i.days), sent = isSent(p, i);
        if (b !== last) { feed += `<div class="day">${b}</div>`; last = b; }
        let peek = i.lane === 'ask' ? (i.lines.find(([k]) => k === '問い') || [, whatOf(i)])[1] : whatOf(i);
        if (same(peek, i.title)) peek = whatOf(i);
        if (same(peek, i.title)) peek = '';
        feed += `<button class="msg${st.item === p.folder + '|' + i.id ? ' is-on' : ''}${sent ? ' is-sent' : ''}" data-item="${esc(p.folder)}|${esc(i.id)}" style="--c:var(--l-${i.lane})">
            <div class="msg__av" style="background:${isHome ? color(p) : `var(--l-${i.lane})`}">${isHome ? face(p) : esc(i.id.split('-')[0])}</div>
            <div class="msg__body"><div class="msg__meta"><b>${esc(i.id)}</b>${isHome ? `<span class="pjn">${esc(nameOf(p))}</span>` : ''}${showLane ? `<span class="ln">${L[i.lane].ch}</span>` : ''}${sent ? '<span class="sent">送信済み</span>' : ''}<span class="${i.days >= STALE ? 'old' : 't'}">${days(i.days)}</span></div>
            <div class="msg__title">${md(i.title)}</div>${peek ? `<div class="msg__peek">${esc(peek.replace(/`/g, ''))}</div>` : ''}
            ${i.lane === 'wait' ? `<div class="msg__wait">${i.wait.map(esc).join(', ')} が終わると To Claude へ移動</div>` : ''}</div></button>`;
    }
    $('main').innerHTML = head(title, sub, c) + `<div class="feed scroll">${feed || '<div class="empty">ここには何もありません</div>'}</div>${composer}`;
}

/* ---------- プロジェクトの概要 ---------- */
function mdBlock(s) {
    return s.split('\n').reduce((h, line) => {
        const t = line.trim(); if (!t) return h;
        const inline = md(t.replace(/^- /, '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
        return h + (t.startsWith('- ') ? `<li>${inline}</li>` : `<p>${inline}</p>`);
    }, '').replace(/(<li>.*?<\/li>)+/gs, m => `<ul>${m}</ul>`);
}
function about(p) {
    const tiles = ORDER.map(l => `<button class="tile" data-ch="${l}" style="--c:var(--l-${l})"${cnt(p, l) ? '' : ' disabled'}><b class="num">${cnt(p, l)}</b><span>${L[l].ch}</span></button>`).join('');
    return head(nameOf(p), 'プロジェクトの概要', 'var(--muted)', false) + `<div class="feed scroll"><div class="about">
        <div class="about__top"><button class="about__face" data-icon="${esc(p.folder)}" style="background:${color(p)}" title="アイコンを変更" aria-label="アイコンを変更">${face(p)}</button>
        <div class="about__tags">${p.pj ? `<span class="tag">pj:${esc(p.pj)}</span>` : '<span class="tag is-warn">ID 未設定</span>'}<span class="tag">${esc(p.folder)}</span>${p.host ? `<a class="tag" href="https://${esc(p.host)}/" target="_blank" rel="noopener">${esc(p.host)}</a>` : ''}<span class="tag">最後のコミット ${days(p.lastDays)}</span></div></div>
        <section><h3>何のプロジェクトか</h3><div class="about__text">${p.purpose ? mdBlock(p.purpose) : '<p class="muted">CLAUDE.md に「目的」がない</p>'}</div></section>
        <section><h3>やること</h3><div class="tiles">${tiles}</div></section>
        ${p.inProgress.length ? `<section><h3>進行中</h3><div class="about__text"><ul>${p.inProgress.map(t => `<li>${md(t)}</li>`).join('')}</ul></div></section>` : ''}
        ${p.next?.length ? `<section><h3>次にやること</h3><div class="about__text"><ul>${p.next.map(t => `<li>${md(t)}</li>`).join('')}</ul></div></section>` : ''}
        <section><h3>表示</h3><div class="about__ops"><button data-op="hide" data-f="${esc(p.folder)}">非表示にする</button><button data-op="hide7" data-f="${esc(p.folder)}">1週間非表示にする</button><button data-op="copy" data-f="${esc(p.folder)}">ラベルをコピー</button><button class="is-danger" data-op="freeze" data-f="${esc(p.folder)}">凍結する</button></div></section>
    </div></div>`;
}

/* ---------- 4列目 ---------- */
function thread() {
    if (!st.item) { app.classList.remove('has-thread'); return; }
    const [f, id] = st.item.split('|');
    const p = projOf(f), i = p && p.items.find(x => x.id === id);
    if (!i) { st.item = null; app.classList.remove('has-thread'); return; }
    app.classList.add('has-thread');
    const l = i.lane;
    const what = i.lines.find(([k]) => k === '何');
    const facts = i.lines.filter(x => x !== what && !['問い', '案'].includes(x[0])).map(([k, v]) => `<dt>${esc(k || '・')}</dt><dd>${md(v)}</dd>`).join('');
    const q = i.lines.find(([k]) => k === '問い'), opts = i.lines.find(([k]) => k === '案');
    const c = l === 'none' ? 'var(--muted)' : `var(--l-${l})`;
    const A = (t, attrs = '', primary = false) => `<button class="act${primary ? ' is-primary' : ''}" style="--c:${c}" ${attrs}>${t}</button>`;
    const pend = pendingFor(p, id);
    /* レーンごとの入力欄の見出しと中身。見出しが空なら出さない。送信済みなら操作の代わりに送った内容を出す */
    let actLabel = '', acts = '';
    if (pend.length) {
        acts = `<div class="sent-box"><b>送信済み（次にこのプロジェクトを開いた Claude が取り込む）</b>${pend.map(x => `<p>${KIND[x.kind] || ''}${x.kind === 'move' ? `：${x.to === 'hold' ? '保留にする' : '再開する'}` : ''}${x.choice ? `：「${esc(x.choice)}」` : ''}${x.body ? `\n${esc(x.body)}` : ''}</p><small>${esc(x.created)}</small> <button data-unpost="${esc(f)}|${esc(x.file)}">取り消す</button>`).join('<hr style="border:0;border-top:1px solid var(--border);margin:8px 0">')}</div>`;
    } else {
        if (l === 'ai') acts = A('Claude で進めるコマンドをコピー', `data-copy="${esc(f)}|${esc(id)} を進めて"`, true) + A('保留にする', 'data-move="hold"');
        if (l === 'ask') { actLabel = opts ? '選択肢' : '回答';
            acts = `<div class="answer">${q && !same(q[1], i.title) ? `<div class="q">${md(q[1])}</div>` : ''}
            ${opts ? `<div class="opts">${opts[1].split('/').map(o => `<button type="button" data-opt aria-pressed="false">${esc(o.trim())}</button>`).join('')}</div>` : ''}
            <textarea data-answer placeholder="${opts ? '選んだ案に添えて、または自由に答える' : '自由に答える'}" aria-label="回答"></textarea></div>` + A('回答を送信', 'data-send="answer"', true); }
        if (l === 'design') acts = A('相談を始めるコマンドをコピー', `data-copy="${esc(f)}|${esc(id)} の方針を一緒に決めたい"`, true) + A('保留にする', 'data-move="hold"');
        if (l === 'me') { actLabel = '作業結果';
            acts = `<div class="answer"><textarea data-answer placeholder="見たこと・気づいたこと" aria-label="作業結果"></textarea></div>` + A('結果を送信', 'data-send="result"', true); }
        if (l === 'hold') acts = A('再開する', 'data-move="design"', true);
    }
    let deps = '';
    if (l === 'wait') deps = `<div class="label-s">先に終わらせるもの</div>` + i.wait.map(w => { const d = p.items.find(x => x.id === w);
        return d ? `<button class="dep" data-item="${esc(f)}|${esc(w)}">${chip(d.lane === 'none' ? 'done' : d.lane)}<span><b>${esc(w)}</b> ${md(d.title)}</span></button>` : `<div class="dep"><span class="chip is-done">完了</span><span><b>${esc(w)}</b> は完了済み。To Claude へ移せる</span></div>`; }).join('');
    const waitedBy = p.items.filter(x => x.wait.includes(id));
    const unlock = waitedBy.length ? `<div class="label-s">これが終わると動き出すもの</div>` + waitedBy.map(x => `<button class="dep" data-item="${esc(f)}|${esc(x.id)}">${chip('wait')}<span><b>${esc(x.id)}</b> ${md(x.title)}</span></button>`).join('') : '';
    $('thread').innerHTML = `<div class="thread__grip" data-grip title="ドラッグで幅を変える"></div>
        <div class="thread__hd"><button class="back" data-close>‹ 戻る</button><span><b>${esc(i.id)}</b> <small>${esc(nameOf(p))} ・ ${days(i.days)}</small></span><button class="close" data-close aria-label="閉じる">×</button></div>
        <div class="thread__body scroll"><h3>${md(i.title)}</h3>${what ? `<p class="lead">${md(what[1])}</p>` : ''}<dl class="facts">${facts}</dl>
        <div class="move">${l === 'none' ? '<span class="chip is-done">未分類</span>' : chip(l)}</div>
        ${deps}${unlock}${actLabel ? `<div class="label-s">${actLabel}</div>` : ''}${acts ? `<div class="acts${actLabel ? '' : ' is-gap'}">${acts}</div>` : ''}</div>`;
}

/* ---------- 右クリック（スマホは長押し）のメニュー ---------- */
const ctx = $('ctx');
function openCtx(p, x, y) {
    const hid = isHidden(p);
    ctx.innerHTML = `<div class="ctx__hd">${esc(nameOf(p))}</div>
        ${hid ? `<button data-op="show">表示に戻す</button>` : `<button data-op="open">開く</button><hr>
        <button data-op="hide">非表示にする <small>戻すまで</small></button>
        <button data-op="hide7">1週間非表示にする <small>${new Date(Date.now() + 7 * 864e5).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })} まで</small></button>`}
        <hr><button data-op="icon">アイコンを変更 <small>${B.icons[p.folder] ? '画像あり' : '頭文字'}</small></button>
        <button data-op="copy">ラベルをコピー <small>${p.pj ? 'pj:' + esc(p.pj) : 'ID 未設定'}</small></button>
        <button class="is-danger" data-op="freeze">凍結する <small>FROZEN.md</small></button>`;
    ctx.querySelectorAll('[data-op]').forEach(b => b.dataset.f = p.folder);
    ctx.classList.add('is-on');
    const r = ctx.getBoundingClientRect();
    ctx.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    ctx.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
}
document.addEventListener('contextmenu', e => {
    const el = e.target.closest('[data-ctx]'); if (!el) return;
    e.preventDefault(); tip.classList.remove('is-on');
    openCtx(projOf(el.dataset.ctx), e.clientX, e.clientY);
});
const leave = f => { if (st.pj === f) { st.pj = 'home'; st.ch = 'ask'; st.item = null; } };
async function op(d, p) {
    ctx.classList.remove('is-on');
    if (d === 'open') { go(p.folder); return; }
    if (d === 'icon') { openCrop(p); return; }
    if (d === 'copy') { copyText(p.pj ? 'pj:' + p.pj : p.folder); return; }
    if (d === 'show') { if (await api({ action: 'show', folder: p.folder })) toast(`${nameOf(p)} を表示に戻しました`); }
    if (d === 'hide') { if (await api({ action: 'hide', folder: p.folder })) { leave(p.folder); toast(`${nameOf(p)} を非表示にしました（左の列の下から戻せます）`); } }
    if (d === 'hide7') { if (await api({ action: 'hide', folder: p.folder, days: 7 })) { leave(p.folder); toast(`${nameOf(p)} を1週間非表示にしました`); } }
    if (d === 'freeze') {
        if (!confirm(`${nameOf(p)} を凍結しますか？\nフォルダに FROZEN.md を置き、ボードから外します。そのフォルダで Claude を開くと「凍結中」と伝えられます。\n戻すときは FROZEN.md を消します。`)) return;
        if (await api({ action: 'freeze', folder: p.folder })) { toast(`${nameOf(p)} を凍結しました`); setTimeout(() => location.reload(), 700); }
        return;
    }
    render();
}

/* ---------- アイコンの切り抜き（正方形 256px の PNG にする） ---------- */
const cr = { el: $('crop'), view: $('crop-view'), img: $('crop-img'), zoom: $('crop-zoom'), file: $('crop-file'), drop: $('crop-drop'),
    ok: $('crop-ok'), del: $('crop-del'), p: null, base: 1, s: 1, x: 0, y: 0, url: null };
const OUT = 256;
const viewSize = () => cr.view.clientWidth;
function openCrop(p) {
    cr.p = p; cr.img.hidden = true; cr.img.removeAttribute('src'); cr.drop.hidden = false; cr.ok.disabled = true; cr.zoom.disabled = true; cr.zoom.value = 1;
    cr.del.hidden = !B.icons[p.folder];
    $('crop-sub').textContent = `${nameOf(p)} ・ ドラッグで位置、つまみで大きさ。円の中が左の列に出ます`;
    cr.el.classList.add('is-on');
}
const closeCrop = () => { cr.el.classList.remove('is-on'); cr.file.value = ''; if (cr.url) { URL.revokeObjectURL(cr.url); cr.url = null; } };
function clampCrop() {
    const V = viewSize(), w = cr.img.naturalWidth * cr.s, h = cr.img.naturalHeight * cr.s;
    cr.x = Math.min(0, Math.max(V - w, cr.x)); cr.y = Math.min(0, Math.max(V - h, cr.y));
    cr.img.style.transform = `translate(${cr.x}px, ${cr.y}px) scale(${cr.s})`;
}
function loadCrop(f) {
    if (!f || !/^image\/(png|jpeg|webp)$/.test(f.type)) { toast('PNG・JPEG・WebP の画像を選んでください', true); return; }
    if (cr.url) URL.revokeObjectURL(cr.url);
    cr.url = URL.createObjectURL(f);
    cr.img.onload = () => {
        const V = viewSize();
        cr.base = V / Math.min(cr.img.naturalWidth, cr.img.naturalHeight); cr.s = cr.base; cr.zoom.value = 1;
        cr.x = (V - cr.img.naturalWidth * cr.s) / 2; cr.y = (V - cr.img.naturalHeight * cr.s) / 2;
        cr.img.hidden = false; cr.drop.hidden = true; cr.ok.disabled = false; cr.zoom.disabled = false; clampCrop();
    };
    cr.img.src = cr.url;
}
cr.zoom.addEventListener('input', () => { const old = cr.s, c = viewSize() / 2; cr.s = cr.base * +cr.zoom.value;
    cr.x = c - (c - cr.x) * cr.s / old; cr.y = c - (c - cr.y) * cr.s / old; clampCrop(); });
cr.view.addEventListener('wheel', e => { if (cr.img.hidden) return; e.preventDefault();
    cr.zoom.value = Math.min(4, Math.max(1, +cr.zoom.value - e.deltaY / 500)); cr.zoom.dispatchEvent(new Event('input')); }, { passive: false });
cr.view.addEventListener('pointerdown', e => {
    if (cr.img.hidden) { cr.file.click(); return; }
    const sx = e.clientX - cr.x, sy = e.clientY - cr.y; cr.view.classList.add('is-drag'); cr.view.setPointerCapture(e.pointerId);
    const mv = ev => { cr.x = ev.clientX - sx; cr.y = ev.clientY - sy; clampCrop(); };
    const up = () => { cr.view.classList.remove('is-drag'); cr.view.removeEventListener('pointermove', mv); cr.view.removeEventListener('pointerup', up); cr.view.removeEventListener('pointercancel', up); };
    cr.view.addEventListener('pointermove', mv); cr.view.addEventListener('pointerup', up); cr.view.addEventListener('pointercancel', up);
});
cr.view.addEventListener('dragover', e => e.preventDefault());
cr.view.addEventListener('drop', e => { e.preventDefault(); loadCrop(e.dataTransfer.files[0]); });
cr.file.addEventListener('change', () => loadCrop(cr.file.files[0]));
$('crop-pick').onclick = () => cr.file.click();
$('crop-cancel').onclick = closeCrop;
cr.el.addEventListener('pointerdown', e => { if (e.target === cr.el) closeCrop(); });
cr.ok.onclick = async () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = OUT;
    const k = OUT / viewSize(), g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(cr.img, cr.x * k, cr.y * k, cr.img.naturalWidth * cr.s * k, cr.img.naturalHeight * cr.s * k);
    cr.ok.disabled = true;
    const p = cr.p;
    if (await api({ action: 'icon', folder: p.folder, data: cv.toDataURL('image/png') })) { toast(`${nameOf(p)} のアイコンを変えました`); closeCrop(); render(); }
    else cr.ok.disabled = false;
};
cr.del.onclick = async () => { const p = cr.p; if (await api({ action: 'icon_delete', folder: p.folder })) { closeCrop(); render(); toast('頭文字に戻しました'); } };

/* ---------- スレッドの幅（PC だけ） ---------- */
try { const w = localStorage.getItem('board-thread-w'); if (w) app.style.setProperty('--tw', w); } catch (e) {}
document.addEventListener('pointerdown', e => {
    if (!e.target.closest('[data-grip]')) return;
    e.preventDefault(); app.classList.add('is-resizing');
    const move = ev => { const w = Math.max(280, Math.min(innerWidth * .7, innerWidth - ev.clientX)); app.style.setProperty('--tw', w + 'px'); };
    const up = () => { app.classList.remove('is-resizing'); removeEventListener('pointermove', move); removeEventListener('pointerup', up);
        try { localStorage.setItem('board-thread-w', app.style.getPropertyValue('--tw')); } catch (e) {} };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
});

/* ---------- 操作 ---------- */
function render() { rail(); side(); main(); thread(); }
function go(pj) {
    st.pj = pj;
    st.ch = pj === 'home' ? 'ask' : (ORDER.find(l => cnt(projOf(pj), l)) || 'all');
    st.item = null; app.classList.remove('show-side'); render();
}
/* http の仮想ホストでは navigator.clipboard が使えないので execCommand に切り替える */
function copyText(s) {
    const done = () => toast('コピーしました: ' + s);
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(s).then(done, () => fallback()); return; }
    fallback();
    function fallback() {
        const t = document.createElement('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast('コピーできませんでした', true); }
        t.remove();
    }
}
async function send(btn, body, okMsg) {
    btn.disabled = true;
    const j = await api(body);
    btn.disabled = false;
    if (j) { toast(okMsg); render(); }
    return j;
}
const tip = $('tip');
document.addEventListener('click', async e => {
    const t = e.target;
    tip.classList.remove('is-on');
    if (!t.closest('#ctx')) ctx.classList.remove('is-on');
    const o = t.closest('[data-op]'); if (o) { op(o.dataset.op, projOf(o.dataset.f)); return; }
    const ic = t.closest('[data-icon]'); if (ic) { openCrop(projOf(ic.dataset.icon)); return; }
    const pj = t.closest('[data-pj]'); if (pj) { go(pj.dataset.pj); return; }
    const ch = t.closest('[data-ch]'); if (ch) { st.ch = ch.dataset.ch; st.item = null; app.classList.remove('show-side'); render(); return; }
    const it = t.closest('[data-item]'); if (it) { st.item = it.dataset.item; main(); thread(); return; }
    if (t.closest('[data-close]')) { st.item = null; main(); thread(); return; }
    if (t.closest('[data-menu]')) { app.classList.toggle('show-side'); return; }
    if (t.closest('[data-menu-close]')) { app.classList.remove('show-side'); return; }
    const opt = t.closest('[data-opt]'); if (opt) { const on = !opt.classList.contains('is-on');
        opt.parentElement.querySelectorAll('button').forEach(b => { const v = b === opt && on; b.classList.toggle('is-on', v); b.setAttribute('aria-pressed', v); }); return; }
    const c = t.closest('[data-copy]'); if (c) { const [f, msg] = c.dataset.copy.split('|'); copyText(`cd "${B.root}\\${f.replace(/\//g, '\\')}"; claude "${msg}"`); return; }
    const un = t.closest('[data-unpost]'); if (un) { const [f, file] = un.dataset.unpost.split('|'); if (await api({ action: 'unpost', folder: f, file })) { toast('取り消しました'); render(); } return; }
    const [f, id] = (st.item || '|').split('|');
    const mv = t.closest('[data-move]'); if (mv) { send(mv, { action: 'post', folder: f, kind: 'move', target: id, to: mv.dataset.move }, mv.dataset.move === 'hold' ? '保留にするよう送りました' : '再開するよう送りました'); return; }
    const sd = t.closest('[data-send]'); if (sd) {
        const box = $('thread'), text = box.querySelector('[data-answer]')?.value || '', choice = box.querySelector('[data-opt].is-on')?.textContent || '';
        const kind = sd.dataset.send;
        if (kind === 'answer' && !text.trim() && !choice) { toast('選択肢を選ぶか、回答を書いてください', true); return; }
        if (kind === 'result' && !text.trim()) { toast('作業結果を書いてください', true); return; }
        send(sd, { action: 'post', folder: f, kind, target: id, body: text, choice }, kind === 'answer' ? '回答を送信しました' : '結果を送信しました');
    }
});
document.addEventListener('submit', async e => {
    if (!e.target.matches('[data-compose]')) return;
    e.preventDefault();
    const fm = e.target, btn = fm.querySelector('.send');
    if (!fm.elements.body.value.trim()) { toast('本文を書いてください', true); return; }
    const j = await send(btn, { action: 'post', folder: st.pj, kind: 'idea', body: fm.elements.body.value, ai: fm.elements.ai.checked, after: fm.elements.after.value }, '送信しました。次にこのプロジェクトを開いた Claude が backlog に登録します');
    if (j) fm.reset();
});
/* 投稿欄: Ctrl+Enter（Mac は ⌘+Enter）で送信 */
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { ctx.classList.remove('is-on'); closeCrop(); app.classList.remove('show-side'); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.closest('[data-compose]')) { e.preventDefault(); e.target.closest('form').requestSubmit(); }
});
document.addEventListener('mouseover', e => { const el = e.target.closest('[data-tip]'); if (!el || ctx.classList.contains('is-on')) { tip.classList.remove('is-on'); return; } const r = el.getBoundingClientRect(); tip.textContent = el.dataset.tip; tip.style.left = r.right + 12 + 'px'; tip.style.top = r.top + r.height / 2 - 14 + 'px'; tip.classList.add('is-on'); });
let tt; function toast(s, err = false) { const el = $('toast'); el.textContent = s; el.classList.toggle('is-err', err); el.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('is-on'), err ? 4000 : 2600); }
render();
})();
