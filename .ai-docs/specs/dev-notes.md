# 実装上の約束事・既知の仕様

コードを変える作業の前に読む。

## API（`api/timer.php`）
- 全アクションは `date` パラメータを受け付ける（省略時は今日）。前日コマ操作時は JS が `date` を付けてリクエストする。
- スロット上限は `SLOT_MAX = 20`（config.json の `koma_count` とは別）。
- 2日以上前の作業中・一時停止中のコマは `koma_auto_close_stale()`（`includes/koma_stats.php`）が自動中止（`auto_closed`）にする。全期間が対象で、トップ・統計の表示時と `get_state` で走る。開いたままの区間は今の時刻で閉じるので、実行中のまま放置したコマは異常値になり、統計の日別表示で時間を直す。
- `set_theme` / `get_state` は slot バリデーション前に処理する（slot 不要なアクション）。
- `reset` アクションは `segments` が空のコマ専用。開始済みコマには適用不可。
- `round_to_100min` アクションは完了済み + 100分超過コマのみ対象。
- `edit_koma` アクション（統計の日別表示から呼ぶ）は開始したコマ（completed / closed / auto_closed / running / paused / overtime）が対象。時間は合計分数（0〜999の整数）で受け取り、`total_seconds` と `overtime_seconds` を書き換える。`status`（completed / closed）で完了・中止を選べて、作業中・一時停止中のコマでは必須（`closed` 指定でも auto_closed はそのまま）。終わったコマの segments は変えない。作業中・一時停止中のコマは segments の合計が指定の分数になるよう後ろを切り詰めて終了する（指定が記録より長ければ閉じるだけ）。終わったコマへの `notify_*` は hook を送らない。最初の編集時だけ元の値を `original_total_seconds` に残し、`edited_at` を記録する。
- `put_input`（Tier・休日タブの Ctrl+クリック。slot 不要）は、引き継ぎを済ませてから今日の空きコマに `name` / `project_id` を入れる。空きがなければ 409。
- `set_slot_count` は JS から `CFG.today` を受け取る（深夜をまたいだとき翌日に書き込まないため）。

## 日をまたぐ入力の持ち越し（`includes/carry.php`。#T-031 / #T-033）
- 未開始コマ＝`status` が `idle` で `segments` がないもの。作業内容かプロジェクトがあれば引き継ぎの対象。
- 引き継ぎ（`koma_carry_over()`）は、今日の最初の表示（`index.php` / `get_state`）で、**直近の記録がある日**（前日とは限らない）の未開始コマを今日へ写す。元の記録は変えない。同じ番号が空いていればそこへ、埋まっていれば番号の小さい空きコマへ（`break_after` も写す）。写した日のセッションに `carried_from`（元の日付）を残し、1日1回にする（今日消した入力が戻らないように）。
- 中止の転記: `close` で今日より前のコマを中止すると、引き継ぎを済ませたうえで、作業内容・プロジェクトを今日の空きコマへ写す（入力があるときだけ。同じ内容があっても別のコマに入れる）。JS は中止するカードの入力値と、画面で入力中のスロット（`busy_slots`）を送る。応答は `copied` / `copied_date`、空きがなければ `copy_failed`。自動中止（`auto_closed`）は転記しない。
- 空きコマ＝未開始で作業内容もプロジェクトもないコマ。どちらの持ち越しも空き以外は上書きしない。
- 消しゴムボタン（`.koma-card__clear`）は未開始のコマだけに出し、`clear_meta` で作業内容とプロジェクトを空にする（開始済みは API が拒む）。確認は出さず、消した内容をページ内に積んでトースト「リセットしました（Ctrl+Z で戻す）」を出す（「戻す」ボタンはキーボードのない端末用）。Ctrl+Z / ⌘Z は新しい順に1件ずつ戻し、再読み込みで消える。文字入力欄にいるときは、消した直後で未入力の場合だけ横取りする。消したあとに使ったコマは上書きしない。`reset` アクション（中身のない完了コマを未実行に戻す）とは別物。

## Claude 用 API
- `api/claude.php`（Bearer トークン認証。読み取りと、コマの作業内容・プロジェクト・静音タグの修正だけ）の仕様は `specs/claude-api.md`。プロジェクトIDの正規化は `koma_project_normalize()` を通す。

## Hook
- 送信は `includes/hook.php` の `dispatch_hook()` に一本化。timer.php は応答を待たせないようタイムアウト3秒（接続2秒）で直接呼ぶ。設定画面のテスト送信は「有効」の有無に関係なく送る。
- `koma_80min` / `koma_100min` はコマ1つにつき1回だけ。`dispatch_koma_hook_once()` が送信済みをコマの `hooks_fired`（イベント名 → 送信時刻）に記録し、ブラウザの `notify_*` と cron のどちらが先でも二重に送らない。hook が無効でも「送信済み」として記録される。

## データ
- コマのステータス全種: `idle` / `running` / `paused` / `overtime` / `completed` / `closed` / `auto_closed`
  - `overtime_max` は廃止（既存データの互換性のためステータス定義は残る）。
  - 100分自動完了は廃止済み。100分経過時は `koma_100min` hook の発火のみ（cron_check.php も状態を変えない）。
- 「終わったコマ」（`koma_is_ended()`: completed / overtime_max / closed / auto_closed）は経過時間を `total_seconds` で確定させる。「完了したコマ」（`koma_is_completed()`: completed / overtime_max）だけが `[x]`・80分への切り上げ・統計の「完了したコマ」個数の対象。中止（`closed` / `auto_closed`）は実分数を数えるだけで、完了扱いにしない（#I-017）。JS は `isDone()`（終わった）と `isCompleted()`（完了）に分けてある。
- 1000分以上のコマは異常値（完了扱いは `total_seconds`、作業中・一時停止中は今までの経過で判定）（`includes/koma_stats.php` の `KOMA_ANOMALY_MINUTES`）。統計画面の全タブ上部に全期間の一覧を出し、日別表示で行を強調する。集計ルールは `includes/koma_stats.php` に集める。
- コマ数の換算は `koma_value()`: 分数 ÷ 80。完了（completed / overtime_max）で20分超〜80分未満は80分扱い、20分以下は実分数。中止（closed / auto_closed）は切り上げず常に実分数（`total_seconds`）。作業中・一時停止中は segments から今の時刻までの実分数。0分と異常値は0。JS（`timer.js` の `komaValue()`）にも同じ規則があるので、変えるときは両方直す。
- `koma_daily_all()` は全セッションを読んで日別のコマ数とプロジェクト別のコマ数を返す（トップ表示のたびに走る）。
- `KOMA_DAY_TIERS`（6 フルデイ / 8 オーバードライブ / 10 ハイパードライブ / 12 リミットブレイク）が1日のコマ数による実績の段階。カレンダーの色の段階（0 / 〜3 / 〜6 / 6+ / 8+ / 10+）もこれにそろえる。
- `koma_streak($daily, $today, $min)` は $min コマ以上の日の連続。今日がまだ満たしていなければ昨日までを数える。トップの「連続」は1コマ以上（休みの日も数える）。
- 「フルデイ連続」と実績「フルデイ3連」は稼働日だけで数える（`koma_streak_workdays()`。#T-020）。休みの日（日付の例外 → 曜日の既定。今の設定で判定）は数えも途切れもせず、休みの日に6コマ以上やっても数えない。フルデイの基準は6コマ固定（日ごとの目標とは連動しない）。
- `break_notify` hook はコマ完了時に即発火（「10分後に叩く」遅延は hook 受け取り側で実装する想定）。
- project_id 履歴は datalist 補完のみ（サーバーサイド fetch 補完なし）。履歴は保存値（`#project/xxx`）のまま持ち、datalist の候補には接頭辞を除いた続きだけを出す。
- プロジェクトID（#T-012）: 保存値は `#project/xxx` か空。入力欄（トップのコマカード・前日コマ・動的追加コマ・統計の事後編集）は `#project/` を固定表示の接頭辞ラベルにして続きだけ入れる。正規化は `koma_project_normalize()`（`includes/koma_stats.php`）の1つで、空・`#project/` だけは空、`#project/` で始まらなければ補う、重なっていれば1つにする、100文字まで。`update_meta` / `edit_koma` はこれを通して保存する。JS 側は `KomaProject.full()` / `suffix()`（`assets/js/project-id.js`。stats.php でも読み込む）で同じ規則を持つので、変えるときは両方直す。入力・貼り付けで `#project/` 付きが来たら `project-id.js` の capture 付き input リスナーが入力欄から外す。履歴の表示・統計・マークダウン出力は保存値のまま。
- JSON エンコードは `JSON_UNESCAPED_UNICODE` で統一。

## 実績（`includes/achievements.php`）
- `achievements_build($daily, $today)` が全期間を判定する。同じ実績は何度でも獲得でき、獲得1回を「イベント」として id を振る（例: `full:2026-04-29`、`week30:<週の日曜>`、`month120:2026-04`、`total:3`、`proj:<project_id>:2`、`streak7:<届いた日>`）。id の形を変えると開封済みの記録とずれるので変えない。
- 種類: 今日（6 / 8 / 10 / 12コマ）、期間（ウィークリー30・ステージクリア・マンスリー120・皆勤＝日〜土の7日すべて1コマ以上）、累計（100コマごと・100時間ごと・職人＝同じプロジェクトで50コマごと）、連続（1コマ以上の日が7日・30日続くたび、稼働日のフルデイが3日続くたび）。累計時間はコマ数 × 80分で数える。
- 職人は直近7日にコマ数のあるプロジェクトだけ一覧・進捗に出す（獲得の判定と宝箱には隠れたものも含む）。
- 宝箱: 開封したイベントの id だけを `data/users/<id>_achievements.json`（git 管理外）に保存する。ファイルがない＝一度も開けていないときは、過去分をまとめた大きな宝箱1つとして出す。`open_achievements` アクションはサーバー側で判定し直した未開封分をすべて開封済みにする（クライアントから id は受け取らない）。
- 実績の進捗はページ表示時の値を `CFG.homeStats.progress` で渡し、JS が「今日のコマ数の増分 × `live`」を足して毎秒並べ直す。今日の実績（6 / 8 / 10 / 12）の進捗は JS が `dayTiers` から作る。

## マークダウン出力（`api/output.php`）
- 統計の日別表示と、トップのサイドバー「コマデータをコピー」（今日・昨日・一昨日。`timer.js` の `initCopyMarkdown()`）が同じ API を使う。
- 最終行: `合計作業時間 N分(YYYY/n/j) コマ数 X.X silentコマ Y.Y`。コマ数は `koma_value()` の合計、silentコマは作業内容に `KOMA_SILENT_TAGS`（`@無音` `@音楽` `@ブラウンノイズ`）を含むコマの `koma_value()` 合計（`koma_is_silent()`）。定義の出どころは Obsidian の `08-claude/frontmatter-daily.md`。
- http の仮想ホストでは `navigator.clipboard` が使えないので、`copyText()` が `execCommand('copy')` に切り替える。

## 統計（`stats.php` / `assets/js/stats.js`）
- タブ: 日別（PHP で描く。事後編集・マークダウン出力あり）/ 期間 / プロジェクト / 時間帯 / 集中度 / 記録。日別以外は PHP が `koma_stats_records()` で全コマを1コマ1行（`d s p n st m v a seg`）にして `window.STATS` に渡し、`stats.js` が集計してグラフを描く。データが増えて重くなったら、ここを日別の集計に置き換える。
- URL: `?tab=period&unit=week|month&offset=N`（N 期間前）、`?tab=project&p=<project_id>` で単体プロジェクト。旧 URL の `?tab=week` / `?tab=month` は「期間」に寄せる。
- コマ数はトップと同じ `koma_value()`（`v`）。分数を使う集計（長さ・時間帯・作業時間）は異常値を除き、長さと時間帯は作業中のコマも除く。
- 週は日曜始まり。進行中の期間の「前の期間比」は、前の期間も同じ日数までで比べる。
- `seg` はその日の0時からの分数。0時をまたいだ分は時間帯のヒートマップで翌日に入れる。4時より前に始めたコマは前の晩の続きとみなし「始業」に数えない。
- プロジェクトの色は全期間の上位5件に固定で割り当て（表示中の順位で塗り直さない）、ほかは「その他」の灰色。配色はダーク・ライトそれぞれ色覚多様性の検証を通したもの（`--p1`〜`--p5`）。量の色は緑の単色ランプ（`--seq0`〜`--seq5`）。
- 日別のサマリーは「コマ数」（`koma_value` の合計）と「完了したコマ」（個数）を並べる。

## お知らせ（トップのサイドバー）
- 常に出す: 0時までの残り時間とコマ数（80分換算）、次の今日の実績まで（締め切り: 今日 0:00）、ウィークリー30まで（締め切り: 土曜 24:00）。JS の `renderInfo()` が今日のコマ数の変化と30秒ごとの時計で更新する。
- 異常値があるときだけ件数と先頭3件を出し、統計の日別表示（`stats.php?tab=day&date=...#koma-row-N`）へリンクする。
- 未開封の実績があるときだけ宝箱を最後に出す。
- 既存の `.notice`（統計・設定の注意書き）とクラス名がぶつかるので、お知らせの行は `.info-row` を使う。

## 週の状況（トップのサイドバー先頭。#T-011 / #T-025 / #T-026）
- 週は日曜始まり。各日の稼働日・休みは「日付の例外（`data/calendar.json`。#T-014）→ 曜日の既定（`week_off_days`。デフォルト木・金）」の順で決める。7日すべて休みの曜日は設定できない。
- 日ごとの目標（`koma_day_goal()`）: 休みは 0、カレンダーで目標コマ数を登録した日はその値、それ以外の稼働日は「作業日の目標コマ数」（`data/config.json` の `day_goal`。1〜24、デフォルト6。設定画面で変える）。
- 週の目標 = その週の日ごとの目標の合算（`goal`）。週ごとの上書き（`data/week_goals.json`。`{"<週の日曜>": 40}`。1〜200）がある週は、合算の行とは別に「週の目標 X / 上書き値（あと Y）」の行を出す。上書きはペースにも日ごとの達成にも使わない（合算より大きい目標を持つ週のためのもの）。旧設定の `week_goal` はもう読まない。
- 「今週 X / 合算（あと Y）」: X は日曜〜今日のコマ数の合計（休みの日の作業も入る）。Y = max(0, 合算 − X)。到達したら「達成」。稼働日が0の週は合算が0なので「今週 X コマ」と「今週は休み」だけを出す。
- ペース（「今日まで 足りている / 足りていない」）: 差 = （日曜〜昨日の実績 − 日曜〜昨日の目標の合算）＋ max(0, 今日の実績 − 今日の目標)。今日の作業は今日の目標に届くまで差を動かさず、超えた分だけが遅れの取り戻し・進みに入る。日付が変わると前日までの差から数え直す。小数1桁で0なら「足りている（ちょうど）」。必要ペース・昨日までの目標の内訳は出さない。
- PHP と JS の分担: `koma_week_status()`（`includes/koma_stats.php`）が `goal` / `goalOverride` / `dayGoal` / `todayGoal` / `pastTarget`（昨日までの目標の合算）/ `pastWeekTotal` / `workDays` / `todayOff` / `days`（`[date, off, goal, koma]`）/ `stage` を `CFG.homeStats.week` で渡す。JS の `weekStatus()` / `renderWeek()`（`timer.js`）が今日の分（`todayKoma()`）を足して `updateSummary()` から毎秒描き直す。前日の未完了コマは今日の分に含めない。**差の規則は PHP（`koma_week_progress()`。Claude API 用）と JS（`weekStatus()`）の両方にあるので、変えるときは両方直す。**
- お知らせの「ウィークリー30まで」（`info-week`。実績の判定。目標は30固定・締め切り土曜）とは別物。目標を変えても、ウィークリー30の実績条件は変わらない。表示は `.week-stat*` クラス（`.info-row` はお知らせ専用）。
## ステージ表示（週の目標の可視化。#T-015）
- サイドバーの週の状況の下。ピクミン ブルームのステージ画面が元ネタ。立体の足場の道を今週の稼働日の数で等分し、日ごとに「その日の目標（`days[].goal`）以上」で達成（#T-025）。達成した区間に花が咲き、キャラクター（仮画像 `assets/img/stage-char.svg`）は今日の区間（今日が休みなら次の稼働日の始まり、稼働日が残っていなければ道の終わり）にいる。全稼働日が達成で中央の芽が開花し「ステージクリア」。
- ステージ番号は通し番号: 最初にコマを記録した週（日曜始まり）を1とし、今週が何週目か（`koma_stage_number()`。記録がなければ今週が1）。
- 下のミッション欄は2行: 「今週のコマ X / 合算」（週の状況と同じ数え方。休みの日の作業も入る）と「今日のコマ X / 今日の目標」（丸は今日の目標の数、最大12。今日が休みなら「今日は休みの日です」）。日ごとの札は稼働日だけを出し、達成・未達は文字でも示す。休みの日の作業は日ごとの達成には数えない。
- PHP と JS の分担: `koma_week_status()` の `days`（`koma` は今日より前だけで、今日以降は 0）と `goal`・`stage` を `CFG.homeStats.week` で渡し、`timer.js` の `renderStage()` が今日の分を足して `StageWidget.render()`（`assets/js/stage.js`）に渡して描く（`updateSummary()` から毎秒。HTML が変わったときだけ差し替える）。描画は `stage.js` に集めてあり、デバッグページ（`stage_debug.php` / `assets/js/stage-debug.js`）も同じものを使う。達成の規則（`koma >= goal`）は JS と PHP の `koma_week_cleared()` の両方にあるので、変えるときは両方直す。
- 実績「ステージクリア」（`stage:<週の日曜>`）は `koma_week_cleared()` が判定する。今週は全稼働日の分が終わってから（未来の稼働日は 0 コマ）。稼働日が0の週は獲得できない。ウィークリー30（30コマ固定）とは別の実績。**作業日の目標・休みの曜日・日付の例外（目標を含む）は今の設定で過去の週も判定する**ので、設定を変えると過去の獲得が増減する（未開封の宝箱に出る）。ステージ表示のクリア演出は JS が即時に出すが、実績としては次の表示から数える。
- デバッグページ `stage_debug.php`（ログイン必要。ヘッダーには出さず設定ページ末尾の「開発用」からリンク）: サンプルの週のデータ（ステージ番号・1日の目標・休みの曜日・今日・今日のコマ数・過去の稼働日の達成）を作って `StageWidget.render()` に渡す。データは保存しない。見た目を変える作業（#T-017〜T-019）はここで確かめる。
- 見た目の確認用モックは `mock/stage.html`（サンプルデータ。稼働日数・進み具合を動かせる）。色は `timer.css` の変数を使い、足場と空は固定色（ライトは空だけ淡い色）。

## カレンダー（休み・稼働日と目標の登録。#T-014 / #T-025）
- 日付単位の例外は `data/calendar.json`（git 管理外・HTTP 遮断済み）。形式 `{"2026-10-15": "work", "2026-10-17": "off", "2026-10-18": 8}`。値は `off`（休み）/ `work`（稼働。目標は既定）/ 整数 1〜24（稼働。その日の目標コマ数）。曜日の既定（`week_off_days`）より日付の値が優先する。**目標を入れた日は稼働日**（休みの日に目標だけを持つことはない）。例外を消す＝キーを消す（既定に戻る）。読み書きは `includes/calendar.php`（`koma_calendar_load()` / `koma_calendar_set($date, $type, $goal)` / `koma_day_is_off()` / `koma_day_goal()`）。登録できる件数は5000まで。
- 週の目標の上書きは `data/week_goals.json`（git 管理外・HTTP 遮断済み。キーは週の日曜）。`koma_week_goals_load()` / `koma_week_goal_set($weekStart, $goal|null)`。
- 人間の入力は専用ページ `calendar.php`（ヘッダーのナビ「カレンダー」。トップのカレンダーとは別）。月表示で日付をクリックすると、その週の行の下に編集欄が開き、既定に戻す / 休み / 稼働（既定の目標）/ 目標コマ数を入れて稼働 を選ぶ。保存は `api/timer.php` の `set_day_type`（`date` / `type`: `off` / `work` / `default` / `goal`: 任意の整数。slot 不要でログイン認証・既存の流儀）。各日に「目標 N」を出し、日付で登録した目標は強調する。見た目は、稼働（既定）= 無地、休み（曜日の既定）= 灰色・点線、休み（日付で登録）= 赤、稼働（日付で登録）= 緑。ラベル文字も付けて色だけに頼らない。
- 下の「週の目標」欄にその月にかかる週を並べ、合算（前後の月の日も含む7日分）と上書きの入力欄を出す。保存は `set_week_goal`（`week`: 週の日曜 / `goal`: 整数か null）。空で保存すると上書きを消す。
- Claude からは `api/claude.php` の `calendar`（取得）/ `set_day_type`（登録・解除。`goal` 付き）/ `set_week_goal`。仕様は `specs/claude-api.md`。

## ボード（`board.php`。プロジェクト横断の backlog ビュワー）
- `includes/board.php` が `board_projects_dir`（config。既定は koma-web の1つ上）の各フォルダの `.ai-docs/backlog.md`・`CURRENT.md`・`CLAUDE.md`/`AGENTS.md` を読み取り専用で読む。記法の正本は `~/.claude/project-docs/RULES.md`。読めない行は `lane: none`（未分類）。
- 結果は `data/board/cache.json` にプロジェクトごとに置き、HEAD（`.git` を直接読む）・各ファイルの更新時刻・今日の日付が同じなら git を呼ばない。git は `proc_open` で直接起動する（シェルを通さない）。
- 項目の経過日数は `git blame` で ID の行を最後に変えたコミットの日付。メッセージに `Board-Ignore:` を含むコミット（記法の一括書き換えなど）は `--ignore-rev` で飛ばす。
- 受付箱は `data/board/inbox/<フォルダ名>/*.md`（kind: idea / answer / result / move）。SessionStart フック（`session-start.sh`）が同じ場所を読み、そのプロジェクトの Claude が取り込んで消す。取り込まれるまでボードでは「送信済み」として To me などの数から外す。
- プロジェクトの識別子（`folder`）は、ルート直下ならフォルダ名、まとめ用のフォルダ（`.ai-docs`・`*.pj`・`FROZEN.md` を持たないフォルダ。例: `decaparty-runs`）の中なら `親/子`（1段まで）。受付箱も `inbox/親/子/`、フックはルート（`AI_BOARD_ROOT`）からの相対パスで探す。アイコンのファイル名は `/` を `__` にする。
- 経過日数は git blame で数え、git で分からない項目（未コミット・git 管理外の backlog）は、ボードが最初に見た時刻（`data/board/seen.json`）から数える。worktree（`.git` がファイル）の HEAD も読める。
- アイコンは `data/board/icons/<フォルダ名>.png`（正方形の PNG、512px・400KB まで）。`api/board.php?icon=` で返す。非表示は `data/board/prefs.json`。凍結はそのプロジェクトのフォルダに `FROZEN.md` を書く（ボードが他のフォルダに書くのはこれだけ）。
- スマホ（767px まで）は 1・2列目を引き出し、スレッドを全面に重ねる。見た目の元は `mock/board-chat.html`。
- Xserver には未対応（git も他のフォルダもないため）。本番で使うときは PC で作ったスナップショットを送る形にする。

## フロントエンド（`assets/js/timer.js`）
- `CFG.serverNow`: PHP がレンダリング時のサーバー時刻（ms）を出力。`_clockOffset = CFG.serverNow - Date.now()` でブラウザとのズレを補正し `liveElapsed` に使う。
- `prevKey(date, slot)` は `"YYYYMMDD s スロット番号"` 形式（例: `"20260418s7"`）— CSS セレクター用。
- `CFG.komaCount` はページロード時に PHP 側の `$renderSlotCount` で初期化。動的追加のたびに JS で更新される。
- 前日コマエリアは JS で動的生成（PHP は `prevIncomplete` 配列を CFG に渡すだけ）。前日未完了コマの `total_seconds` は PHP で再計算して渡す。
- 「リセット」ボタン（`btn-reset-{slot}`）は `completed` + `segments.length === 0` のときのみ表示。
- 「100分に丸める」ボタン（`btn-round-{slot}`）は `done && elapsed > maxDurationSec` のときのみ表示。
- 履歴エリアは過去14日・最大40件の完了コマを表示。「コピー」は、未実行かつ作業内容・プロジェクトが空（保存前の入力欄も含む）の先頭スロットに転記する。入力済みの未実行コマは上書きしない。
- トップ（index.php、埋め込み以外）の Lv は累計コマ数 ÷ 6 の切り捨て。PHP は今日以外の累計（`homeStats.pastTotal`）と連続記録・カレンダーの日別値を `CFG.homeStats` で渡し、今日の分は JS が `komaState` から毎秒計算して見出し「M/DD（N.Nコマ）」・Lv・累計を更新する（`updateSummary()`）。前日の未完了コマは今日の分に含めない。
- カレンダーは折りたたみ（`.fold`、初期は閉じる）で、初めて開いたときに描く。履歴と実績の進捗も同じ `.fold` の仕組みで開閉する。`data-remember` を付けた `.fold`（今は実績の進捗だけ。初期は開く）は開閉を localStorage（`koma-fold:<id>`）に覚える。
- ← → でヘッダーのタブの並び順に タイマー・Tier・ボード（ローカルだけ）・時間管理を移動する（`includes/header.php`。#T-023 / #T-024 / #T-036）。端からは反対の端へ回る。入力欄・モーダル中・修飾キー付き・押しっぱなしは無効。
- 0時を過ぎたら（日本時間の日付が `CFG.today` と変わったら）トップを再読み込みする（`initDayChange()`）。30秒ごと・タブに戻ったとき・入力欄を離れたときに確かめ、入力中は待つ。実行中のコマは前日のセッションに残り、再読み込み後は「前日の未完了コマ」に出る。
- ツールチップは `data-tip` 属性に入れた HTML を出す（`initTooltip()`）。innerHTML で入るので、利用者の入力を入れるときは必ずエスケープする。

## 時間管理タブ（`timemanage.php`。#T-036）
- 別アプリ time-manage を iframe で表示するだけのページ（ヘッダーあり・フッターなし。高さは画面からヘッダーを引いた分）。iframe はこのページを開いたときに読み込む（他のタブは読み込まない）。
- URL は `config.json` の `time_manage_url`（既定は `includes/config.php` の `https://i381.motisan.info/?embed=1`）。設定に値がなく、ローカルで開いているときは `time_manage_url()` が `https://time-manage.local/?embed=1` に替える。
- ログインは time-manage 側のもの（koma-web とは別）。同じ motisan.info の下で same-site なので iframe 内でも Cookie が使える。time-manage は `frame-ancestors` で `*.motisan.info` と `koma-web.local` だけ許す。
- iframe の中にフォーカスがあるあいだは ← → が koma-web に届かない（iframe 内をクリックしたあとは、枠の外をクリックすれば効く）。
- 内蔵ブラウザ（Claude のブラウザペイン）は iframe を描かない。確認は Chrome で行う。

## フッター
- `includes/footer.php` にプロジェクトラベル `pj:koma-web` を出す（サイト側でどのプロジェクトに紐づくか一目でわかるようにするため）。プロジェクト ID を変えたらここも直す。埋め込み（embed.php）では出ない。

## ヘッダー（`includes/header.php`）
- 767px まではロゴと三点リーダーだけ。ページの移動・テーマ切り替え・ログアウトは `<dialog id="header-menu">` に出す。768px 以上は横並びのナビのまま。
- ページの一覧は `$navItems` の1つから両方を作る。メニューのテーマ切り替えは、隠れている `#btn-theme-toggle` を押す。

## テーマ
- `data/config.json` の `theme` フィールドに保存（`"dark"` / `"light"`）。
- `api/timer.php` の `set_theme` アクションで保存（slot バリデーション前に配置）。
- 全ページの `<html data-theme="...">` を PHP が config から出力。
