// ステージのデバッグページ（stage_debug.php。#T-016）。サンプルの週のデータを作って StageWidget に渡すだけ。
(() => {
    const $ = (id) => document.getElementById(id);
    const root = $('sd');
    const weekStart = root.dataset.weekStart;
    const initialOff = JSON.parse(root.dataset.offDays || '[]');
    const DOW = ['日', '月', '火', '水', '木', '金', '土'];

    const addDays = (ymd, n) => {
        const [y, m, d] = ymd.split('-').map(Number);
        const t = new Date(y, m - 1, d + n);
        return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    };
    const offSet = () => new Set([...document.querySelectorAll('#sd-offs input:checked')].map(c => +c.value));

    function syncToday() {
        const off = offSet(), sel = $('sd-today'), cur = sel.value;
        sel.innerHTML = '';
        for (let i = 0; i < 7; i++) {
            const o = document.createElement('option');
            o.value = i; o.textContent = `${DOW[i]}曜${off.has(i) ? '（休み）' : ''}`;
            sel.appendChild(o);
        }
        sel.value = cur !== '' ? cur : '2';
    }

    function draw() {
        const stage = Math.max(1, +$('sd-stage').value || 1);
        const goal  = Math.max(1, +$('sd-goal').value || 30);
        const off   = offSet();
        const work  = 7 - off.size;
        const perDay = work > 0 ? goal / work : 0;
        const todayIx = +$('sd-today').value;
        const todayKoma = +$('sd-koma').value;
        const past = $('sd-past').value;
        $('sd-koma-o').textContent = todayKoma.toFixed(1);

        let missed = false;
        const days = [];
        for (let i = 0; i < 7; i++) {
            let koma = 0;
            if (i < todayIx && !off.has(i)) {
                if (past === 'all') koma = Math.ceil(perDay) + (i % 2 ? 0.5 : 0);
                else if (past === 'miss') { koma = missed ? Math.ceil(perDay) : Math.max(0, perDay - 2); missed = true; }
            }
            days.push({ date: addDays(weekStart, i), off: off.has(i), koma });
        }
        const w = {
            goal, perDay, stage, weekStart, days,
            pastWeekTotal: days.filter((d, i) => i < todayIx).reduce((a, d) => a + d.koma, 0),
        };
        // 今日が休みの日でも、今日のコマ数は週の合計に入る（本番の週の状況と同じ）
        StageWidget.render($('stage-panel'), w, todayKoma, days[todayIx].date);
    }

    function setClear() {
        // 今日を最後の稼働日にして、今日の分を1日の目標にそろえる
        const off = offSet();
        let last = -1;
        for (let i = 0; i < 7; i++) if (!off.has(i)) last = i;
        if (last < 0) return;
        $('sd-today').value = last;
        $('sd-past').value = 'all';
        const perDay = (+$('sd-goal').value || 30) / (7 - off.size);
        $('sd-koma').value = Math.min(12, Math.ceil(perDay * 2) / 2);
        draw();
    }

    function reset() {
        $('sd-stage').value = 7; $('sd-goal').value = 30;
        document.querySelectorAll('#sd-offs input').forEach(c => { c.checked = initialOff.includes(+c.value); });
        syncToday(); $('sd-today').value = '2'; $('sd-koma').value = 3.5; $('sd-past').value = 'all';
        draw();
    }

    document.querySelectorAll('#sd-offs input').forEach(c => c.addEventListener('change', () => { syncToday(); draw(); }));
    ['sd-stage', 'sd-goal', 'sd-today', 'sd-koma', 'sd-past'].forEach(id => { $(id).addEventListener('input', draw); $(id).addEventListener('change', draw); });
    $('sd-clear').addEventListener('click', setClear);
    $('sd-reset').addEventListener('click', reset);
    syncToday(); $('sd-today').value = '2'; draw();
})();
