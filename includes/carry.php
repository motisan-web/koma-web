<?php
/**
 * 日をまたいだコマの入力の持ち越し。
 * - 未開始コマの引き継ぎ（#T-033）: 直近の記録日の未開始コマの入力を、その日の最初の表示で今日へ写す
 * - 中止したコマの転記（#T-031）: 前の日のコマを中止したら、同じ内容を今日の空きコマへ写す
 * どちらも空いているコマにだけ書くので、入力済みのコマや互いの結果は上書きしない。
 */

require_once __DIR__ . '/data.php';

/** 開始していないコマ（記録した区間がない） */
function koma_is_unstarted(array $k): bool {
    return ($k['status'] ?? 'idle') === 'idle' && empty($k['segments']);
}

/** 作業内容かプロジェクトが入っている */
function koma_has_input(array $k): bool {
    return ($k['name'] ?? '') !== '' || ($k['project_id'] ?? '') !== '';
}

/**
 * 空きコマに作業内容を書き込む。$prefer が空いていればそこ、なければ番号の小さい空きコマ。
 * 返り値: 書き込んだコマ。空きがなければ null
 */
function koma_put_input(array &$session, array $src, ?int $prefer = null, array $skipSlots = [], int $maxSlot = 20): ?array {
    $slots = range(1, $maxSlot);
    if ($prefer !== null && $prefer >= 1 && $prefer <= $maxSlot) array_unshift($slots, $prefer);
    foreach ($slots as $slot) {
        if (in_array($slot, $skipSlots, true)) continue;
        $idx = find_koma_index($session, $slot);
        if ($idx !== -1) {
            $cur = $session['koma'][$idx];
            if (!koma_is_unstarted($cur) || koma_has_input($cur)) continue;
        }
        $koma = [
            'id'               => $slot,
            'name'             => (string)($src['name'] ?? ''),
            'project_id'       => (string)($src['project_id'] ?? ''),
            'status'           => 'idle',
            'break_after'      => (bool)($src['break_after'] ?? false),
            'segments'         => [],
            'total_seconds'    => 0,
            'overtime_seconds' => 0,
            'completed_at'     => null,
            'date'             => $session['date'],
        ];
        if ($idx === -1) $session['koma'][] = $koma;
        else $session['koma'][$idx] = $koma;
        return $koma;
    }
    return null;
}

/** $date より前で、いちばん新しい記録のある日。なければ null */
function koma_previous_session_date(string $date): ?string {
    $prev = null;
    foreach (glob(__DIR__ . '/../data/sessions/*/*/data.json') ?: [] as $file) {
        if (!preg_match('#(\d{4})/(\d{2}-\d{2})/data\.json$#', str_replace('\\', '/', $file), $m)) continue;
        $d = $m[1] . '-' . $m[2];
        if ($d < $date && ($prev === null || $d > $prev)) $prev = $d;
    }
    return $prev;
}

/**
 * 未開始コマの入力を $today へ引き継ぐ（1日1回）。元の日の記録は変えない。
 * 引き継いだら `carried_from` を残し、あとで消した入力が戻らないようにする。
 */
function koma_carry_over(string $today): void {
    $session = load_session($today);
    if (isset($session['carried_from'])) return;
    $from = koma_previous_session_date($today);
    if ($from === null) return;

    $source = array_filter(load_session($from)['koma'] ?? [], fn($k) => koma_is_unstarted($k) && koma_has_input($k));
    if (!$source) return;
    usort($source, fn($a, $b) => (int)$a['id'] <=> (int)$b['id']);

    foreach ($source as $k) {
        koma_put_input($session, $k, (int)$k['id']);
    }
    $session['carried_from'] = $from;
    save_session($session);
}
