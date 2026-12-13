# 時間管理タブ（time-manage の iframe 表示）

ID: T-036

- 「矢印で移動できるタブ」は SPA ではなく、ページごとに分かれたヘッダーのナビ。なので iframe 用に専用ページ `timemanage.php` を足し、ナビと矢印キーの対象に入れた。iframe を初めて開いたときだけ読むという要件は、ページが別なので自然に満たされる。
- 並びは タイマー・Tier・ボード・時間管理・統計…。矢印キーの輪は 時間管理 のあとでタイマーへ戻る。
- URL は設定値1か所（`time_manage_url`）。ローカルは既定のとき time-manage.local を指す。config.json に書けば両方を上書きできる。
- 却下: 矢印キーを iframe の中からも効かせる案。別オリジンなので postMessage で time-manage 側に手を入れる必要があり、今回は見送り。
