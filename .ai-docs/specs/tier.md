# Tier（今週の Tier。#T-021〜T-023）

ヘッダーの「Tier」タブ（`tier.php`）。Obsidian の Vault にある作業日 md から今週の Tier を読み、チェック・メモ・Claude 使用量・リングフィット・画像整理の状態を koma-web 側の JSON に保存する。見た目の元は `mock/tier-v7.html`。

## データの流れ
- **md は読むだけ。PHP は md へ書き戻さない。** Vault の同期は PC → Xserver の一方向で、md への反映（`[x]`＋`✅ 日付`、リングフィットの回数）は週レビューで Claude が API から状態を取って行う。
- Vault の場所は `data/config.json` の `tier_vault_dir`（koma-web のルートからの相対パス）。既定は本番の `../../vault-mirror`。ローカルは `../../../../dev/obsidian-vault`（`C:/dev/obsidian-vault`）を config に書いてある（config.json は git 管理外）。
- 状態は週ごとに `data/tier/<週の始まり>.json`（git 管理外・`/data/` は HTTP 遮断済み）。形式:
  `{"week_start", "checks": {id: {"done_at"}}, "memos": {id: 本文}, "usage": [{"t", "pct"}], "ring": [{"t"}]}`。`checks` / `memos` は空でもオブジェクト（`tier_state_export()`）。

## 作業日.md の読み方（`includes/tier.php` の `tier_read_md()`）
- `00-index/作業日.md` の `<!-- time-manage:container-progress:start -->`〜`end` の間だけを見る。
- 対象は行頭が `数字. [ ] / [x] id:xxxx-題名` の行。字下げされた行（プールの中身）・id のない行（13番のプール）・リングフィット行・not todo・📎🔗 の行は項目にしない。題名末尾の `✅ YYYY-MM-DD` は外す。
- 項目行のすぐ下に続く「タブ1段の字下げ + `- info: 本文`」の行は、その項目の説明（`info`。行の配列）。ほかの行を挟んだあとの `info:` 行と、本文が空の行は使わない。記法の正本は Vault の `08-claude/container-flow.md`「作業日mdのTierブロックの形式」。
- `【余力があれば】` で始まるものは「余力」、id が `img1`〜`img3` のものは画像整理（ボタン）。画像整理は余力の一覧にも Tier にも出さない。
- 週: 📎 行の `WeekN の集計週は MM-DD〜MM-DD` から読む。年は書かれていないので、今日にいちばん近い年を選ぶ。📎 行がなければ今日を含む日曜始まりの週・見出し「今週」。
- 完了 = md で `[x]`、または JSON の `checks` に id がある。md で `[x]` のものは画面から戻せない（md が正）。

## 画面（`tier.php` / `assets/js/tier.js` / `assets/css/tier.css`）
- Tier: 余力・画像整理を除いた未完了を上から最大6個（`TIER_LIMIT`）。完了すると消えて次が補充される。
- 項目の説明: `info` がある行だけに i ボタンを出し、押すと行の下に開閉する（はじめは閉じる。開いた状態は一覧を描き直しても保ち、再読み込みで閉じる）。本文は文字のまま出し、markdown は解釈しない。余力の一覧も同じ。画像整理（ボタン）には出さない。Claude 用 API の `tier` は `info` を返さない。
- 進捗バー: 余力・画像整理を除いた Tier の項目のうち完了した割合（md の `[x]` も数える）。PHP の `tier_progress()` と JS の `progress()` に同じ規則があるので、変えるときは両方直す。
- 演出: チェックで「+●%」、チェックの位置から紙吹雪と星、少し遅れて中央に大きな言葉と上から紙吹雪。50%・100% をまたいだら節目の演出。余力の項目は進捗に数えないので +●% と節目は出ない。リングフィット・画像整理を押したときはボタンにハンコ（右下がり）＋キラキラ。`prefers-reduced-motion` では紙吹雪を出さない。
- リングフィット: ボタン2個（`TIER_RING_MAX`）。押した順に記録し、記録のあるボタンは確認モーダルのあと取り消す（あとの記録は繰り上がる）。画像整理も完了の取り消しは確認モーダルを出す。
- Claude 使用量: 数値を入れるたびに `usage` に1件足す（最大500件）。週が変わっても値が消えないよう、表示は前の週の記録も合わせる（`tier_usage_past()`）。バーと数値は最後の記録（日付つき。14日より古くても出す）、推移は今日を含む直近14日（`TIER_USAGE_DAYS`）を横幅にした線。保存先は週ごとのまま。
- 保存は `api/tier.php`（ログイン認証 `auth_require_api()`）。リクエストには画面を開いたときの `week` を付け、作業日.md の週が変わっていたら 409 で拒む（古い画面から新しい週へ書かないため）。id は md にあるものだけ受け付ける。

## 矢印キー（#T-023。`includes/header.php`）
- 対象ページはトップ（`index`）・Tier・ボード（ローカルだけ）・時間管理で、ヘッダーのタブの並び順に ← → で移り、端からは反対の端へ回る。統計・設定などでは動かない。
- 入力欄・`<dialog>`・実績の宝箱モーダルが開いているとき、修飾キー付き、押しっぱなしの連続入力（`e.repeat`）では動かない。押しっぱなしで行ったり来たりしないようにするため。

## Claude 用 API（#T-022）
- `api/claude.php` の `tier`。仕様は `specs/claude-api.md`。
