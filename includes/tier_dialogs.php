<?php
/**
 * Tier と休日タブで共通のモーダル（メモ・取り消しの確認・日付の修正）と、演出・トーストの置き場。
 */
?>
<dialog id="memo-dialog" class="tier-dialog">
    <form method="dialog">
        <h2 id="memo-title"></h2>
        <textarea id="memo-text" aria-label="メモ" maxlength="<?= TIER_MEMO_MAX ?>"></textarea>
        <div class="tier-dialog__row">
            <button value="cancel">閉じる</button>
            <button class="is-primary" value="save">保存</button>
        </div>
    </form>
</dialog>

<dialog id="confirm-dialog" class="tier-dialog tier-confirm" aria-labelledby="confirm-title">
    <form method="dialog">
        <div class="tier-confirm__icon" id="confirm-icon"></div>
        <h2 id="confirm-title"></h2>
        <p id="confirm-text"></p>
        <div class="tier-dialog__row">
            <button value="cancel" autofocus>やめる</button>
            <button class="is-danger" value="ok">取り消す</button>
        </div>
    </form>
</dialog>

<dialog id="fix-dialog" class="tier-dialog" aria-labelledby="fix-title">
    <form method="dialog">
        <h2 id="fix-title">完了日の修正</h2>
        <p class="tier-fix__note">日付を入れると完了、空にすると取り消しになります。</p>
        <div id="fix-rows" class="tier-fix"></div>
        <div class="tier-dialog__row">
            <button value="cancel">閉じる</button>
            <button class="is-primary" value="save">保存</button>
        </div>
    </form>
</dialog>

<canvas id="fx-canvas" class="tier-fx"></canvas>
<div class="tier-toast" id="tier-toast" role="status" aria-live="polite"></div>
