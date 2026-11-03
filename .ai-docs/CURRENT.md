# CURRENT

## 進行中
- T-021 / T-023: Tier タブ。モックは `mock/tier.html`〜`tier-v5.html`（最新 v5: 週の進捗バー、チェック時の演出＝中央の大きな文字＋紙吹雪・星、解除の確認モーダル）で確認中（「実装を開始」の合図待ち。順番は T-021 → T-023 → T-022）。決定済み: Vault は本番で koma-web から `../../vault-mirror`、ローカルは `C:/dev/obsidian-vault`（パスは設定で持たせる）／JSON は週ごとに別ファイル（`data/tier/<週の日曜>.json`）／← → はどちらでもトップ ⇔ Tier の反対側へ（入力欄・モーダル中は無効）

## 次にやること
- トップの見た目は今後さらに作り込む予定（ユーザーの指摘待ち）。モックは `mock/index.html`（工房・航海スキン、最初の4案は `mock/v1.html`）、ステージ表示は `mock/stage.html`。ステージの描画は `assets/js/stage.js`、見た目の確認は `stage_debug.php`
- ステージ表示のキャラクターは仮画像（`assets/img/stage-char.svg`）。本番の見た目はこれから差し替える。本番で実機確認していない（ダーク・ライト、モバイル幅、稼働日数1〜7日）
- 決定済みの前提: 今日の終わりは0時（日またぎのずれは考慮しない）、週は日曜始まり。コマ数の規則と実績の判定は `specs/dev-notes.md` を参照

- 未確認（実機で見ていない）: モバイル幅のカレンダータブ、ライトテーマでの `#project/` 接頭辞の表示、Safari 等。見つかったら issue に登録する
- 本番の Claude API（`api/claude.php`）は動作確認済み（2026-10-13、`day` 取得）。トークンは本番の設定画面で発行し、手元の `~/.claude/koma-web.env`（`KOMA_BASE` / `KOMA_TOKEN`）に書いてある。値はチャット・リポジトリに書かない

## 注意事項
- 本番に残っていた旧ファイル（`.claude-codex/` など）はユーザーが手動削除する。`.htaccess` の遮断ルールは消さないこと。
- コードを変える作業では、最初に `.ai-docs/specs/dev-notes.md` を読む。
