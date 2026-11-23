/**
 * カレンダー（休み・稼働日と日ごとの目標コマ数の登録。#T-014 / #T-025）
 * 日付をクリックすると編集欄が開き、既定 / 休み / 稼働（目標コマ数つき）を api/timer.php の set_day_type で保存する。
 * 週の目標の上書きは set_week_goal。日付を変えたら、その週の「合算」を描き直す。
 */
(function () {
    const grid    = document.getElementById('cal-grid');
    const errEl   = document.getElementById('cal-error');
    const pop     = document.getElementById('cal-pop');
    const popTtl  = document.getElementById('cal-pop-title');
    const popForm = document.getElementById('cal-pop-goal');
    const popIn   = document.getElementById('cal-pop-input');
    const weekErr = document.getElementById('cal-week-error');
    if (!grid) return;
    const DAY_GOAL = +grid.dataset.dayGoal || 6;
    const DOW = ['日', '月', '火', '水', '木', '金', '土'];
    let current = null;   // 編集中の日のセル

    // data-exception: '' = 既定 / 'off' / 'work'（目標は既定）/ 数字（その日の目標コマ数で稼働）
    const isNum = (exc) => /^\d+$/.test(exc);
    function goalOf(cell) {
        const exc = cell.dataset.exception;
        if (exc === 'off') return 0;
        if (isNum(exc)) return +exc;
        if (exc === 'work') return DAY_GOAL;
        return cell.dataset.defaultOff === '1' ? 0 : DAY_GOAL;
    }

    function render(cell) {
        const exc    = cell.dataset.exception;
        const defOff = cell.dataset.defaultOff === '1';
        const work   = exc === 'work' || isNum(exc);
        cell.classList.toggle('is-off', exc === 'off');
        cell.classList.toggle('is-work', work);
        cell.classList.toggle('is-default-off', exc === '' && defOff);
        cell.querySelector('.cal-day__label').textContent = exc === 'off' ? '休み' : (work ? '稼働' : (defOff ? '休(曜日)' : ''));
        const g = goalOf(cell), goalEl = cell.querySelector('.cal-day__goal');
        goalEl.textContent = g > 0 ? `目標 ${g}` : '';
        goalEl.classList.toggle('is-custom', isNum(exc));
        const state = exc === 'off' ? '休み（登録）' : (work ? `稼働（登録・目標 ${g} コマ）` : (defOff ? '休み（曜日の既定）' : `稼働（既定・目標 ${g} コマ）`));
        cell.setAttribute('aria-label', `${cell.dataset.date} ${state}`);
    }

    function renderWeekSums() {
        const sums = {};
        grid.querySelectorAll('.cal-day[data-date]').forEach(c => { sums[c.dataset.week] = (sums[c.dataset.week] || 0) + goalOf(c); });
        // 前後の月の日はこのページにないので、表示したときの合算との差だけを足す
        document.querySelectorAll('.cal-week').forEach(f => {
            const b = f.querySelector('[data-sum]');
            if (b.dataset.base === undefined) { b.dataset.base = b.textContent; b.dataset.shown = String(sums[f.dataset.week] || 0); }
            b.textContent = String(+b.dataset.base + (sums[f.dataset.week] || 0) - +b.dataset.shown);
        });
    }

    function showError(el, msg) { el.textContent = msg; el.hidden = !msg; }

    async function post(body) {
        return fetch('/api/timer.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        }).then(r => r.json()).catch(() => ({ ok: false, error: '通信に失敗しました' }));
    }

    function openPop(cell) {
        if (current) current.classList.remove('is-selected');
        current = cell;
        cell.classList.add('is-selected');
        const [y, m, d] = cell.dataset.date.split('-').map(Number);
        popTtl.textContent = `${m}/${d}（${DOW[new Date(y, m - 1, d).getDay()]}）`;
        const exc = cell.dataset.exception;
        pop.querySelectorAll('[data-type]').forEach(b => {
            const t = b.dataset.type;
            b.classList.toggle('is-current', (t === 'default' && exc === '') || (t === 'off' && exc === 'off') || (t === 'work' && exc === 'work'));
        });
        popIn.value = isNum(exc) ? exc : '';
        // クリックした日の週の行のすぐ下に差し込む（曜日の見出しも7マスなので、7つずつで行が切れる）
        const cells = [...grid.children].filter(c => c !== pop);
        const rowEnd = cells[Math.min(cells.length, Math.ceil((cells.indexOf(cell) + 1) / 7) * 7) - 1];
        rowEnd.after(pop);
        pop.hidden = false;
        popIn.focus({ preventScroll: true });
    }

    function closePop() {
        if (current) current.classList.remove('is-selected');
        current = null;
        pop.hidden = true;
    }

    async function save(type, goal) {
        const cell = current;
        if (!cell) return;
        const prev = cell.dataset.exception;
        cell.dataset.exception = goal != null ? String(goal) : (type === 'default' ? '' : type);
        render(cell);
        renderWeekSums();
        cell.disabled = true;
        showError(errEl, '');
        const res = await post({ action: 'set_day_type', date: cell.dataset.date, type, goal });
        cell.disabled = false;
        if (!res.ok) {
            cell.dataset.exception = prev;   // 保存できなかったので元に戻す
            render(cell);
            renderWeekSums();
            showError(errEl, res.error || '保存に失敗しました');
            return;
        }
        closePop();
    }

    grid.querySelectorAll('.cal-day[data-date]').forEach(render);
    renderWeekSums();

    grid.addEventListener('click', e => {
        const cell = e.target.closest('.cal-day[data-date]');
        if (!cell || cell.disabled) return;
        if (cell === current) { closePop(); return; }
        openPop(cell);
    });
    pop.querySelectorAll('[data-type]').forEach(b => b.addEventListener('click', () => save(b.dataset.type, null)));
    popForm.addEventListener('submit', e => {
        e.preventDefault();
        const v = popIn.value.trim();
        if (v === '') { save('work', null); return; }   // 空なら既定の目標で稼働
        if (!/^\d+$/.test(v) || +v < 1 || +v > 24) { showError(errEl, '目標コマ数は 1〜24 の整数で入れてください'); return; }
        save('work', +v);
    });
    document.getElementById('cal-pop-close').addEventListener('click', closePop);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && current) closePop(); });

    // 週の目標の上書き
    document.querySelectorAll('.cal-week').forEach(f => f.addEventListener('submit', async e => {
        e.preventDefault();
        const input = f.elements.goal, v = input.value.trim();
        if (v !== '' && (!/^\d+$/.test(v) || +v < 1 || +v > 200)) { showError(weekErr, '週の目標は 1〜200 の整数で入れてください（空にすると上書きを消します）'); return; }
        const btn = f.querySelector('button');
        btn.disabled = true;
        showError(weekErr, '');
        const res = await post({ action: 'set_week_goal', week: f.dataset.week, goal: v === '' ? null : +v });
        btn.disabled = false;
        if (!res.ok) { showError(weekErr, res.error || '保存に失敗しました'); return; }
        input.value = res.goal ?? '';
        f.querySelector('[data-state]').textContent = res.goal != null ? '上書き中' : '';
    }));
})();
