# CURRENT

## 進行中
- なし

## 次にやること
- トップの見た目は今後さらに作り込む予定（ユーザーの指摘待ち）。モックは `mock/index.html`（工房・航海スキン、最初の4案は `mock/v1.html`）、ステージ表示は `mock/stage.html`。ステージの描画は `assets/js/stage.js`、見た目の確認は `stage_debug.php`
- ステージ表示のキャラクターは仮画像（`assets/img/stage-char.svg`）。本番の見た目はこれから差し替える。本番で実機確認していない（ダーク・ライト、モバイル幅、稼働日数1〜7日）
- 決定済みの前提: 今日の終わりは0時（日またぎのずれは考慮しない）、週は日曜始まり。コマ数の規則と実績の判定は `specs/dev-notes.md` を参照

- 未確認（実機で見ていない）: モバイル幅のカレンダータブ、ライトテーマでの `#project/` 接頭辞の表示、Safari 等。見つかったら issue に登録する
- 本番の Claude API（`api/claude.php`）は動作確認済み（2026-10-13、`day` 取得）。トークンは本番の設定画面で発行し、手元の `~/.claude/koma-web.env`（`KOMA_BASE` / `KOMA_TOKEN`）に書いてある。値はチャット・リポジトリに書かない

- Tier タブ（v1.7.0）は本番で確認済み（2026-11-04。作業日.md の読み込み、Claude API の `tier` を本番トークンで取得）。次は Tier を取得するスキルを作る（Vault 側の後続作業は obsidian-vault セッション）
- Tier の見た目（ポップさ）は後で作り込む予定。演出の案は `mock/tier-v3.html`（A〜D の比較）、完成形は `mock/tier-v7.html`

## 注意事項
- ボードタブ（`board.php`。ローカル専用）は `mock/project-board` ブランチにあり、まだ `main` に入っていない（本番に出ない前提。main へ入れるかはユーザーと決める）
- 本番に残っていた旧ファイル（`.claude-codex/` など）はユーザーが手動削除する。`.htaccess` の遮断ルールは消さないこと。
- コードを変える作業では、最初に `.ai-docs/specs/dev-notes.md` を読む。
