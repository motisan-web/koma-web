// ai-docs の backlog から作ったモック用データ（2026-11-21 07:50）。コミットしない
window.BOARD = {
    "generated": "2026-11-21 07:50",
    "projects": [
        {
            "folder": "10",
            "pj": null,
            "host": null,
            "name": "ゆうき銀行",
            "lastDays": 56,
            "items": [
                {
                    "id": "I-021",
                    "lane": "me",
                    "wait": [],
                    "title": "Service Worker とインストールの本番確認（high）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "開発環境 `git10.local` は HTTP のため SW が登録されず（`isSecureContext: false`）、登録・オフライン・インストール可否を検証できていない"
                        ],
                        [
                            "次の一手",
                            "本番の Chrome DevTools → Application で Manifest（name / start_url `/` / scope `/` / アイコン）と `/sw.js` の activated を確認 → 実際にホーム画面に追加 → 機内モードでオフラインページ。iPhone でも追加して safe-area とテーマ色を確認"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-023",
                    "lane": "ai",
                    "wait": [],
                    "title": "アクセスキー検証が毎回 access_keys.json を全書き戻ししている（medium・bug）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`validate_access_key()`（`includes/access-key.php`）が `use_count` / `last_used_at` 更新のため毎回全読み→全書き戻し。read-modify-write の間はロックされない。一括登録で最も競合しやすい"
                        ],
                        [
                            "次の一手",
                            "キー検証は読むだけにし、使用記録は `data/access_key_usage.json` への追記に分離する（`docs/schema-v2.md` 4-4 / 4-5）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-027",
                    "lane": "ai",
                    "wait": [],
                    "title": "資料作成画面（`admin/doc-create.php`）が壊れている（medium・bug）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "下書き保存で許可されていない遷移 `save_draft` を `transition_document()` に渡し、エラーの JSON が画面に出る。負担割合を `['main' => 50, 'admin' => 50]` で保存するが、`validate_document_input()` / `process_document()` は `[{user, ratio}]` が前提 → 精算でエラー。`validate_document_input()` を通さずに作成している。資料データはまだ0件で実害なし"
                        ],
                        [
                            "次の一手",
                            "レシートを資料データとして登録する作業に取りかかる前に直す"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-016",
                    "lane": "design",
                    "wait": [],
                    "title": "通知システムの土台がない（medium）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "通知設定画面（7種トグル）は保存も送信もないダミー。Web Push / App Badging がなく、承認待ち・差し戻し・承認をアプリ外で知る手段がない"
                        ],
                        [
                            "次の一手",
                            "通知のデータ構造・配信方式の設計から。SW は導入済みなので push の受け口は載せやすい"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-017",
                    "lane": "design",
                    "wait": [],
                    "title": "検索・ページネーション・期間フィルタがない（medium）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "history 100件 / wallet 50件 / stats 1000件で無言に打ち切られる（wallet は `?show=` で100件ずつの「もっと見る」を追加済み）。一覧APIには `from` / `to` / `batch_id` を追加済みで、画面が未対応。I-002・I-020（フルスキャン）と同根"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-018",
                    "lane": "design",
                    "wait": [],
                    "title": "画面ごとの作り込み不足・入力体験（medium）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "取引詳細の生データ露出、admin 視点の符号混在、モバイル向けでない金額入力、キーボード/SR で操作できないカテゴリーチップ、レシート画像の添付不可、押せそうで押せないコイン交換、保存されない通知設定、ダミーのセキュリティ画面、CTA のない空状態 など。画面からの登録に取引日の入力欄がない（今は常に今日）"
                        ],
                        [
                            "",
                            "監査レポート（`change/2026-09-16-ui-ux-audit.md`）の #32〜#46・Phase 5（入力体験）/ Phase 6（仕上げ）に対応"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-020",
                    "lane": "design",
                    "wait": [],
                    "title": "保守性・性能の積み残し（medium）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`list_transactions()` が毎回 `glob` + 全件 `json_decode` のフルスキャン（`count_*_by_status()` はリクエスト内キャッシュ済み・`stats.php` は1000件ロード）。`users.json` への書き込み（`profile-edit.php`）に排他制御がない。`public/v1/` が `/public/v1/...` で到達可能（v2 のフロントコントローラーを通らない独自認証）。`transaction-detail.php` 等にステータス/カテゴリのラベル配列がまだ個別に残る"
                        ],
                        [
                            "問い",
                            "`public/v1/` を `.htaccess` で遮断するか、削除するか"
                        ],
                        [
                            "案",
                            "`.htaccess` で遮断 / 削除"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-002",
                    "lane": "wait",
                    "wait": [
                        "T-005"
                    ],
                    "title": "重複チェックが推論ベースで重くなる懸念（low）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "一括登録は `client_ref` の冪等性で解決済み。残りは過去データとの重複で、年次点検（T-005）で扱う"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-002",
                    "lane": "me",
                    "wait": [],
                    "title": "一括登録を試した結果を `specs/data-entry-guide.md` に反映する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "2026-09-17 に別セッション（データ追加モード）で試運転済み。分かりにくかった点・ガイドと違った点をもちさんから聞いて反映する（反映は開発モードのセッションで行う）。本番の一括登録の記録は `GET /api/transactions/batches.php` で確認できる"
                        ],
                        [
                            "次の一手",
                            "もちさんから試運転の感想を聞く"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-001",
                    "lane": "me",
                    "wait": [],
                    "title": "振替（#028）を本番で初めて使うときに一緒に確認する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "本番での振替の登録・修正・打ち消しはまだ0件。取引詳細の「振替の修正・打ち消し」も含めて確認する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-003",
                    "lane": "design",
                    "wait": [],
                    "title": "アクセスキーの拡張（権限スコープ・アクセスログ・失効/再発行 UI）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "TX / DOC への `access_key_id` 記録は実装済み。今は発行のみ"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-004",
                    "lane": "design",
                    "wait": [],
                    "title": "本番 → ローカルのデータ同期",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`export.php` + 取り込み CLI。Claude が叩ける形にする"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-005",
                    "lane": "design",
                    "wait": [],
                    "title": "年次点検",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`maintenance.json` に実行記録・300日経過で催促・重複候補の検出・インデックス再構築"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-006",
                    "lane": "ai",
                    "wait": [],
                    "title": "`rejection_history` を `history` に一本化する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "表示4ファイルを `tx_rejections()` に置き換えてから削除する"
                        ],
                        [
                            "次の一手",
                            "表示4ファイルを特定し、`tx_rejections()` へ置き換える"
                        ]
                    ],
                    "days": 56
                }
            ],
            "inProgress": [],
            "next": [
                "T-002: 一括登録の試運転（2026-09-17・データ追加モード）の結果をもちさんから聞き、`specs/data-entry-guide.md` に反映する",
                "I-021: 本番で Service Worker とインストールを確認する（手順は backlog.md）",
                "T-001: 振替を本番で初めて使うときに一緒に確認する（使う予定が出たら）"
            ],
            "purpose": ""
        },
        {
            "folder": "27",
            "pj": null,
            "host": null,
            "name": "もちタウン",
            "lastDays": 56,
            "items": [],
            "inProgress": [],
            "next": [
                "議題3（汎用什器 → 事務所・山岡家）が未着手。基盤は `js/assets/fixtures.js`、設計は `.ai-docs/specs/PLAN-seamless.md`。",
                "板キャラ・軽量モードの判断待ち（描き下ろしPNGの差し替え、「1枚版 vs 4方向版」、`?light=1` を既定にするか）。"
            ],
            "purpose": "実在する人間「もちさん」の行動をビジュアライズする Three.js 製の箱庭3Dデモ（実データ連動ダッシュボードの前段）。かわいい箱庭デモとしてではなく、実データ連動を見据えて設計判断する。"
        },
        {
            "folder": "39",
            "pj": null,
            "host": null,
            "name": "phone-image-share（スマホ画像共有）",
            "lastDays": 56,
            "items": [
                {
                    "id": "T-001",
                    "lane": "me",
                    "wait": [],
                    "title": "実機（Mi 13 Ultra）でアップロードを確認する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "デプロイして、50MP設定の写真を ringfit / food の両方でアップロードできるか確かめる。CURRENT.md では最優先"
                        ],
                        [
                            "次の一手",
                            "実機でアップロードを試す。失敗したらパネルの「詳細」→「ログをコピー」で状況を取って Claude に渡す"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-002",
                    "lane": "me",
                    "wait": [],
                    "title": "本番の post_max_size / upload_max_filesize を確認する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "Xserver 本番の PHP 上限の実値は起動時のログに出る。値を見るのはユーザーの作業"
                        ],
                        [
                            "次の一手",
                            "本番を開いて起動時ログの実値を確認し、Claude に伝える"
                        ],
                        [
                            "案",
                            "food の原本が上限を超えるなら、タグに `client_max_edge` を入れる（Claude が設定する）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-003",
                    "lane": "me",
                    "wait": [],
                    "title": "スマホ側にもトークンを設定する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`~/.claude/phone-image-share.env` への設定は PC 側のみ完了。スマホ側のトークン設定が未了"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-004",
                    "lane": "me",
                    "wait": [],
                    "title": "本番 HTTPS で PWA の共有ターゲットを実機確認する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`share.php` の共有ターゲット動作の確認。PWA のインストール自体は確認済み。認証ヘッダー漏れは修正済み"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-005",
                    "lane": "hold",
                    "wait": [],
                    "title": "アプリシェルのオフラインキャッシュ",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`sw.js` で index.php 等を事前キャッシュし、オフライン中に開き直したときの Chrome 標準オフラインページを回避する"
                        ],
                        [
                            "次の一手",
                            "実働して困り度合いを見てから着手する（これが再開のきっかけ）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-006",
                    "lane": "me",
                    "wait": [],
                    "title": "BASEツールのエントリを active に更新する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "BASEツールのエントリ（id: 4cc24d）を active にする"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-007",
                    "lane": "me",
                    "wait": [],
                    "title": "ダウンロードボタンを本番トークンで確認する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "画像一覧の圧縮版／オリジナルのダウンロードボタンを、本番トークンで実際に動かして確認する"
                        ]
                    ],
                    "days": 56
                }
            ],
            "inProgress": [],
            "next": [
                "T-001: デプロイして Mi 13 Ultra 実機でアップロード確認（最優先）。「何も起きない」が直ったか、起きたらパネルの「詳細」→「ログをコピー」で状況を取る",
                "T-002: 本番の `post_max_size` / `upload_max_filesize` の実値確認（起動時ログに出る）",
                "T-004: 共有ターゲットの実機確認（`share.php` の認証ヘッダー漏れは修正済み）",
                "工程2（APK化）は別ディレクトリで着手（Web版が安定してから）"
            ],
            "purpose": "スマホで撮った写真を **Claudeのチャットだけで受け取れるようにする**。\n\n現状のフロー（スマホ → Google Drive → PCでダウンロード → ダウンロードフォルダから探す → Claudeに投げる）は\nブラウザの往復が多く面倒。これを「スマホから共有 → Claudeが取りに行く」に置き換える。\n\n- 出発点はリングフィットの記録写真。ただし**用途はそれに限定しない汎用の仕組みとして作る**\n  （アプリのデバッグスクショ、食事の写真＝カロリー計算セッション用、など）\n- アップロード時に**どのタグから送ったかでファイル名が自動的に決まる**（命名規則は設定で変更可能）\n- Claudeは「一覧を取得」→「任意の1枚を取得」ができる\n- 将来的に逆方向（Claudeがサーバーに置いたものをスマホで受け取る）にも転用する\n\n### 工程\n\n| # | 工程 | 場所 | 状態 |\n|---|---|---|---|\n| 1 | Web版（このリポジトリ） | `/39/` | 実装済み・実機確認中 |\n| 2 | APK化（TWA / Bubblewrap） | **別ディレクトリ** | 未着手（Web版が安定してから）。このリポジトリでは作業しない |\n| 3 | Claude側スキル（画像取得） | `~/.claude/skills/phone-image-share` | 作成済み（Claudeが担当・Qwenには渡さない） |"
        },
        {
            "folder": "app-studio",
            "pj": null,
            "host": null,
            "name": "app-studio（Androidアプリ開発ワークスペース）",
            "lastDays": 3,
            "items": [
                {
                    "id": "MOTI-002",
                    "lane": "hold",
                    "wait": [],
                    "title": "添付ファイルの同期・画像描画が未実装",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "添付ファイル（`_attachments/`）の同期・画像描画が未実装（`![alt](...)` はプレースホルダー表示のみ）。画像の実体は Xserver にあるので、取得用 PHP 等のサーバー側実装が先。それができてから着手する（2026-09-09 ユーザー方針）。ブロック中"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MOTI-004",
                    "lane": "me",
                    "wait": [],
                    "title": "実機・エミュレータでの動作確認",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "Vault 同期、生体認証ロック、Markdown 描画、グラフ、回復モードの実機・エミュレータでの動作確認。手順は `apps/motisidian/docs/DEVICE_TEST.md`。旧版からの更新を試すなら7節を先に"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MOTI-009",
                    "lane": "me",
                    "wait": [],
                    "title": "フォルダルート直下のページが履歴タブに残らない",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "フォルダルート（Vault 直下）のページが履歴タブに残らない。静的には原因を特定できず、`recordViewed` に診断ログを追加済み（`a15d804`）。別件の気づき: `PageScreen` が二重に `Uri.decode` しているので `%xx` を含むファイル名は開けない可能性がある"
                        ],
                        [
                            "次の一手",
                            "実機で再現させ、同期ログの「索引に無いパスで履歴を記録しました」を見る（`DEVICE_TEST.md` 5節）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MOTI-022",
                    "lane": "hold",
                    "wait": [],
                    "title": "検索が `LIKE` の全件走査（日本語の部分一致の方式）",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "検索（`VaultDao.search`）が `LIKE` の全件走査。Room は FTS3/4 のみ対応で日本語の部分一致ができず、FTS5 は minSdk 26 の SQLite では使えない。やるなら本文を bigram に区切って FTS4 に入れる方式。実機で `DEVICE_TEST.md` 8節の計測をしてから判断する（保留）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MOTI-025",
                    "lane": "me",
                    "wait": [],
                    "title": "UI 系の依存ライブラリと targetSdk の更新",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "UI 系の依存ライブラリと targetSdk が古い（Compose BOM 2024.12.01、navigation 2.8.5、activity-compose 1.10.0、lifecycle 2.8.7、biometric 1.1.0、targetSdk 35）。ビルドツール側は更新済み"
                        ],
                        [
                            "次の一手",
                            "実機確認ができる時期に更新し、`DEVICE_TEST.md` の2〜4節で回帰確認する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MOTI-028",
                    "lane": "ask",
                    "wait": [],
                    "title": "正式な署名鍵へ切り替えるか",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "release ビルドの署名は既存配布 APK と同じ debug 鍵のまま（`keys/release-signing.properties` を置けば切り替わる）。切り替えると既存インストールはアンインストールが必要で、端末内の履歴・ブックマーク・設定が消える"
                        ],
                        [
                            "問い",
                            "正式な署名鍵へ切り替えるか"
                        ],
                        [
                            "案",
                            "切り替える / 今の debug 鍵のまま"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-007",
                    "lane": "ai",
                    "wait": [],
                    "title": "`code/`（v1.2.0）と `handoff/` の差分の確認",
                    "group": "brownnoise-timer",
                    "lines": [
                        [
                            "何",
                            "`code/`（v1.2.0）と `handoff/`（v1.2.1 向け仕様変更メモ）の差分が未確認。v1.2.1 で予定されていた変更が実ソースに反映されていない可能性がある"
                        ],
                        [
                            "次の一手",
                            "`handoff/` を読み、v1.2.0 → v1.2.1 で何が変わる予定だったかを整理する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-008",
                    "lane": "me",
                    "wait": [],
                    "title": "実機・エミュレータでの動作確認",
                    "group": "brownnoise-timer",
                    "lines": [
                        [
                            "何",
                            "音声再生、通知連携、WorkManager の定期処理の動作確認が未実施。BlueStacks を使う場合は `common/index.md` に adb の場所がある"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "BNT-001",
                    "lane": "ai",
                    "wait": [],
                    "title": "API トークンの暗号化保存を差し替える",
                    "group": "brownnoise-timer",
                    "lines": [
                        [
                            "何",
                            "API トークンの暗号化保存が非推奨の `EncryptedSharedPreferences` に依存。`SecureTokenStore`（Keystore＋DataStore）へ差し替え、既存データを移行する（読めなければ再入力を促す）。型と方針は `common/patterns/api-token-handling.md`"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-009",
                    "lane": "design",
                    "wait": [],
                    "title": "コンビニ店員のエプロン位置合わせが他キャラで未対応",
                    "group": "dekataun",
                    "lines": [
                        [
                            "何",
                            "コンビニ店員のエプロン位置合わせが「もちさん」以外のキャラで未対応（店員にすると私服のまま立つ仕様）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-010",
                    "lane": "me",
                    "wait": [],
                    "title": "実機での WebGL 描画性能・操作の確認",
                    "group": "dekataun",
                    "lines": [
                        [
                            "何",
                            "実機での WebGL 描画性能・SVG アイコン表示・マルチタッチ操作が未確認（ドラッグ回転・ピンチ・ジョイスティック移動・設定保存・機内モード動作）。BlueStacks でも確認する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-011",
                    "lane": "design",
                    "wait": [],
                    "title": "Room DB のマイグレーション方針",
                    "group": "mokyu-tsuuchi",
                    "lines": [
                        [
                            "何",
                            "Room DB スキーマがバージョン1で、破壊的マイグレーションのみ許容している。将来スキーマを変更する際はマイグレーション方針（永続データを守るか）を検討する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-012",
                    "lane": "me",
                    "wait": [],
                    "title": "実機での確認事項（通知バナー・テーマなど）",
                    "group": "mokyu-tsuuchi",
                    "lines": [
                        [
                            "何",
                            "実機での確認事項が未実施: 通知許可バナー（N1）の表示/非表示、既読/未読、ランチャーアイコンの端末固有マスク、戻るジェスチャー、ダークテーマ、WebView のセレクト擬似要素の見え方"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-013",
                    "lane": "me",
                    "wait": [],
                    "title": "FCM 連携とサーバー連携の実機確認",
                    "group": "mokyu-tsuuchi",
                    "lines": [
                        [
                            "何",
                            "FCM 連携（Google Play サービス必須）とサーバー連携（トークン設定、`plain`/`icon`/`big_picture` 通知、画像失敗時のフォールバック）の実機確認"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MKY-001",
                    "lane": "ai",
                    "wait": [],
                    "title": "API トークンの暗号化保存を差し替える",
                    "group": "mokyu-tsuuchi",
                    "lines": [
                        [
                            "何",
                            "API トークンの暗号化保存が非推奨の `EncryptedSharedPreferences` に依存。BNT-001 と同じ差し替え"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-001",
                    "lane": "me",
                    "wait": [],
                    "title": "端末・OEM 別のランチャーアイコン表示の確認",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "端末・OEM 別のランチャーアイコン表示が未確認（正方形 PNG の切り抜かれ方がランチャー依存）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-002",
                    "lane": "hold",
                    "wait": [],
                    "title": "正式リリース署名鍵への移行",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "デバッグ鍵と分離した正式リリース署名鍵への移行が未着手（`SIGNING.md` に手順あり）。同期仕様が安定してから着手する方針"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-003",
                    "lane": "design",
                    "wait": [],
                    "title": "ランキング一覧のページング・独立画面化",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "ランキング一覧が全件を Room から読み、高さ 260dp 内でスクロールする実装。数百件規模になるなら DAO のページング追加か独立画面への分離を検討する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-004",
                    "lane": "design",
                    "wait": [],
                    "title": "月別比較機能が未実装",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "月別比較機能が未実装（引き継ぎ資料で優先候補）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-005",
                    "lane": "ai",
                    "wait": [],
                    "title": "Room migration test と単体テストの整備",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "Room migration test、Worker と同期クラスの単体テストが未整備"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-006",
                    "lane": "me",
                    "wait": [],
                    "title": "実機・エミュレータでの動作確認",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "使用状況アクセス許可、初回収集境界、複数アプリの確定セッション、同期、ランキングスクロール、CSV 共有の動作確認が未実施"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "AUT-001",
                    "lane": "ai",
                    "wait": [],
                    "title": "API トークンの暗号化保存を差し替える",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "API トークンの暗号化保存が非推奨の `EncryptedSharedPreferences` に依存。BNT-001 と同じ差し替え"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "AUT-002",
                    "lane": "ai",
                    "wait": [],
                    "title": "配色の直書きを共通デザイン経由に寄せる",
                    "group": "app-usage-tracker",
                    "lines": [
                        [
                            "何",
                            "配色を `MainActivity.kt` に `Mokyu*` 定数として直書きしている。共通デザイン `common/design/tokens.md` 経由の参照へ寄せる（見た目は変わらない整理。急ぎではない）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-020",
                    "lane": "hold",
                    "wait": [],
                    "title": "キャラの大きさがちぐはぐ",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "`ui/chara/chara.js` の `makeChara(id, { height })` が全キャラを同じ高さにそろえていて、大きさの違いを持たない。ユーザーの決めた大きさの関係は「でかちゃん系統 < さかな ≒ もちさん < でかとろ」。直すかどうか・いつ直すかは保留（2026-11-11 ユーザー）"
                        ],
                        [
                            "次の一手",
                            "直すなら契約 3 の `host.assets` のキャラにも効くので、見本・play-check の重なりも見直す"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-003",
                    "lane": "ask",
                    "wait": [],
                    "title": "デプロイ先ドメインの選定",
                    "group": "ワークスペース共通",
                    "lines": [
                        [
                            "何",
                            "既存ドメインから選ぶ。Web 部分・リリースノート・APK のみ配置し、ソースは含めない。候補が不明なのでユーザーに確認する"
                        ],
                        [
                            "問い",
                            "どのドメインにデプロイするか"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-004",
                    "lane": "ask",
                    "wait": [],
                    "title": "実際の issue 登録先",
                    "group": "ワークスペース共通",
                    "lines": [
                        [
                            "何",
                            "実際の issue 登録（GitHub Issues へ登録する想定）。GitHub 化は済んだ"
                        ],
                        [
                            "問い",
                            "アプリ別リポジトリとルートのどちらに登録するか（未定）"
                        ],
                        [
                            "案",
                            "アプリ別リポジトリ / ルート"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-005",
                    "lane": "wait",
                    "wait": [
                        "T-003"
                    ],
                    "title": "リリースノート・ダウンロードページ作成",
                    "group": "ワークスペース共通",
                    "lines": [
                        [
                            "何",
                            "リリースノート・各アプリのダウンロードページ作成（T-003 の後。まずはローカル HTML でよい）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-006",
                    "lane": "design",
                    "wait": [],
                    "title": "`common/index.md` に共通資源の所在を追記",
                    "group": "ワークスペース共通",
                    "lines": [
                        [
                            "何",
                            "`common/index.md` に実際の共通資源（署名鍵・アカウント・CI 設定など）の所在を追記する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-007",
                    "lane": "design",
                    "wait": [],
                    "title": "署名鍵と releases のバックアップ方法",
                    "group": "ワークスペース共通",
                    "lines": [
                        [
                            "何",
                            "署名鍵（各アプリの `keys/`・`code/keystore/`・`code/signing/`・`signing.properties`・`SIGNING-CREDENTIALS*`）と `releases/`（APK・履歴バンドル）のバックアップ方法を決める。git の外にあり、この PC にしかない。リリース鍵を失うとアプリを更新できなくなる"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-035",
                    "lane": "me",
                    "wait": [],
                    "title": "基盤 v2.2 をスマホで確かめる",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "ユーザーが確かめる。v2.2 で見るところ: ステージを選ぶ画面の三角の送り・タイトルの「続きから」と途中のデータを選ぶ画面。Web 版には 2026-11-19 に反映済み"
                        ],
                        [
                            "次の一手",
                            "スマホのブラウザで: 端末の自動回転を切っても横（ミニゲームは縦）に見えるか・重力で向きが合うか（逆なら設定「画面の向き」）・iOS の動きの許可・広場の重さ・ミニゲームの準備の「縦に持ってください」。設計 §15 の「見てもらうところ」: 基盤のアイコンの画風（`?icons=1`）・広場と色・起動の画面。効果音と曲は `?sfx=1` で聞く。直すところは base-v2.1.md §17 に足して直す"
                        ]
                    ],
                    "days": 3
                },
                {
                    "id": "T-032",
                    "lane": "hold",
                    "wait": [],
                    "title": "お題 P001 の素材（コイン・スターの透過 PNG）",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "お題 P001 の素材（コイン・スターの透過 PNG）。保留: 資料 r2 以降で決める。P001 v4 + 資料 r1 では渡さず、作者が作る（D46）"
                        ],
                        [
                            "次の一手",
                            "渡すなら資料の版の中（`docs/prompts/P001/materials/r<版>/assets/`）に置き、依頼文に「素材がなければ作る・あっても合わなければ作る・使ったか作ったかと理由を記録」と書く"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-030",
                    "lane": "me",
                    "wait": [],
                    "title": "P001 v4 を DeepSeek（OpenCode）に多段セッションで依頼",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "P001 v4 + 資料 r1 を DeepSeek V4.1 Flash Free（OpenCode）に多段セッションで依頼する（2026-11-11 に渡した）。OpenCode は `apps/decaparty/AGENTS.md`（DeepSeek の値）を読む。記録は `apps/decaparty/docs/runs/deepseek-v4-1-flash-free-20k-context-max/P001-2/`"
                        ],
                        [
                            "次の一手",
                            "始め方: `apps/decaparty/` で OpenCode を始め「始めてください」（2回目から「続けてください」）。終わったら、手を入れずにコミットして `run/deepseek-v41-p001-2` のタグを付けてから検品する。review で、作者が UI 部品（順位つきチップ・数量の入力・分岐の矢印。D42）と目標物の絵（D40）・UI セットのページをどう作ったかを見る"
                        ],
                        [
                            "注意",
                            "文脈 20k に対し依頼文 約27KB・資料 約28KB（出典を除く）なので、最初のセッションで読み切れずに止まる可能性がある（そのときは依頼文を分けるか資料を絞った版を考える）"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-038",
                    "lane": "me",
                    "wait": [],
                    "title": "P001 v4 を Opus 5.5 に多段セッションで依頼",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "P001 v4 + 資料 r1 を Opus 5.5 に多段セッションで依頼する（3回目。2026-11-11 に渡した）。DeepSeek と同時に動かすので worktree `C:/xampp/htdocs/github/decaparty-runs/opus55-p001-3/`（ブランチ `p001/opus55-p001-3`）で、Claude Code をそのフォルダで始めて「始めてください」。記録は `docs/runs/opus-5-5/P001-3/`、id は `@opus55-p001-3`"
                        ],
                        [
                            "次の一手",
                            "終わったら worktree でコミット → `run/opus55-p001-3` のタグ → main にマージ → 検品（手順は `apps/decaparty/docs/runs/README.md`「何人かの作者を同時に動かすとき」）"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-039",
                    "lane": "wait",
                    "wait": [
                        "T-030"
                    ],
                    "title": "P001 v4 を MiMo-V2.6-Flash Free に依頼",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "P001 v4 + 資料 r1 を MiMo-V2.6-Flash Free（OpenCode。文脈 1M）に依頼する。記録 `docs/runs/mimo-v2-6-flash-free/P001-1/`・id `@mimo26-p001-1`。無料の間は送ったデータがモデルの改善に使われることがある"
                        ],
                        [
                            "次の一手",
                            "DeepSeek が終わってから main で `AGENTS.md` を書き換えて始めるか、worktree で"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-040",
                    "lane": "wait",
                    "wait": [
                        "T-039"
                    ],
                    "title": "P001 v4 を GLM-5.3-Flash Free に依頼",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "同じく GLM-5.3-Flash Free（OpenCode）に依頼する。記録 `docs/runs/glm-5-3-flash-free/P001-1/`・id `@glm53-p001-1`"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-037",
                    "lane": "hold",
                    "wait": [],
                    "title": "P002 v1（自由の型）の依頼",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "P002 v1（自由の型）を依頼する。保留: 渡す相手が決まったら。記録は `docs/runs/<モデル名>/P002/`、review は `docs/prompts/P002/README.md` の型で"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-018",
                    "lane": "ask",
                    "wait": [],
                    "title": "用語のひらがな表記の確認",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "「どうぐ」「すごろく」が基盤にひらがな・カタカナで残っている。ほか、T-017 の検品で気づいた小さな点: HUD の人間のカードで名前が切れる（「でか…」）、6人の結果画面は 844×390 で縦にスクロールする、`word-break: auto-phrase` は新しい WebView（Chrome 119 以降）のみ。実機で見る"
                        ],
                        [
                            "問い",
                            "「どうぐ」「すごろく」を「道具」などに直すか（ユーザー判断）"
                        ],
                        [
                            "案",
                            "直す / 今のまま"
                        ]
                    ],
                    "days": 22
                },
                {
                    "id": "T-011",
                    "lane": "me",
                    "wait": [],
                    "title": "でかパーティーの実機・エミュレータ確認",
                    "group": "でかパーティー",
                    "lines": [
                        [
                            "何",
                            "最初のタップで音が鳴るか・同梱フォントの読み込みの時間・名前の入力でキーボードが出たときの画面、も見る。スマホの Chrome での最初のタップの全画面と向きの固定・ホーム画面に置いたとき（manifest.json）・ブラウザの戻る、も見る。向きの切り替え `setRequestedOrientation`・全画面・上下ボタンのマルチタッチ・戻るボタン"
                        ],
                        [
                            "次の一手",
                            "APK は `code/` で validate → assembleDebug"
                        ]
                    ],
                    "days": 14
                },
                {
                    "id": "T-001",
                    "lane": "ai",
                    "wait": [],
                    "title": "コードを読んで index.md にアーキテクチャを追記",
                    "group": "brownnoise-timer",
                    "lines": [
                        [
                            "何",
                            "コード（`code/app/src/`）を読み、画面構成・アーキテクチャを `apps/brownnoise-timer/index.md` に追記する"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "MOTI-011",
                    "lane": "design",
                    "wait": [],
                    "title": "意味ベクトル検索の実装を検討",
                    "group": "motisidian",
                    "lines": [
                        [
                            "何",
                            "意味ベクトル検索（セマンティック検索）の実装を検討する。埋め込みモデルをどこで動かすか（オンデバイス／サーバー）、同期時にどう索引を作るかは未検討。MOTI-022 が前段になる"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "NFC-013",
                    "lane": "me",
                    "wait": [],
                    "title": "実機確認（NFC-008 の実装受け）",
                    "group": "nfc-api",
                    "lines": [
                        [
                            "何",
                            "APK は `code/app/build/outputs/apk/debug/app-debug.apk`、手順は `apps/nfc-api/docs/DEVICE_TEST.md`。見るところ: タップで起動／画面ロック中は反応しない／書き込みと読み直し／デバウンス／結果カードが他アプリの上に出るか／振動／バックアップ除外／一覧・削除"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "NFC-009",
                    "lane": "ask",
                    "wait": [],
                    "title": "ランチャーアイコンを「もち」のアイコンに差し替え",
                    "group": "nfc-api",
                    "lines": [
                        [
                            "何",
                            "ランチャーアイコンを「もち」のアイコンに差し替え、共通資産にする（置き場所は `common/design/` を想定）"
                        ],
                        [
                            "問い",
                            "差し替え元の「もち」のアイコンの画像はどれか"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "NFC-011",
                    "lane": "hold",
                    "wait": [],
                    "title": "見た目の作り込み（おにぎりの SVG 等）",
                    "group": "nfc-api",
                    "lines": [
                        [
                            "何",
                            "見た目の作り込み（おにぎりの SVG 等）。用途が増えてからタブ単位で。今は考えない（ユーザー方針）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "NFC-012",
                    "lane": "hold",
                    "wait": [],
                    "title": "背景の演出（おにぎりが積もる）",
                    "group": "nfc-api",
                    "lines": [
                        [
                            "何",
                            "背景の演出（今月食べたおにぎりが積もり、追加時に上から降ってくる）。面白さの実験枠で今はやらない。NFC-011 と同時期に検討する"
                        ]
                    ],
                    "days": 56
                }
            ],
            "inProgress": [
                "T-030: DeepSeek（OpenCode）が P001 v4 + 資料 r1 を多段セッションで進めている（`apps/decaparty/AGENTS.md`）。ユーザーが結果を知らせたら、コミットとタグ → 検品",
                "T-038: Opus 5.5 が P001 v4 + 資料 r1 を worktree `C:/xampp/htdocs/github/decaparty-runs/opus55-p001-3/`（ブランチ `p001/opus55-p001-3`）で進めている。終わったらコミット・タグ・main へマージ → 検品。MiMo（T-039）・GLM（T-040）は DeepSeek のあとに1つずつ"
            ],
            "next": [
                "どのアプリを扱うかユーザーに確認する（AGENTS.md のアプリ選択フロー）",
                "でかパーティー: **T-035 ユーザーにスマホで基盤 v2.2 を見てもらう**（v2.2 = ステージ選択の矢印・続きからの複数セーブ。`docs/base-v2.2.md`）（Web 版への反映は push = 本番デプロイなので了承を得てから。見るところは backlog）。P002 v1（自由の型）は渡す相手が決まったら（T-037）。T-011 実機確認はいつでも",
                "motisidian: MOTI-004 実機確認（`apps/motisidian/docs/DEVICE_TEST.md` を上から）。MOTI-028（署名鍵の切り替え）はユーザー判断待ち",
                "nfc-api: NFC-013 実機確認（ユーザーが実施し、結果の報告を受けて修正する）",
                "ワークスペース共通: T-007 鍵と releases のバックアップ方法を決める（git の外にあり、この PC にしかない）。T-003 ドメイン選定 → T-005 ダウンロードページ、T-004 GitHub Issues への登録（詳細は backlog.md）"
            ],
            "purpose": "複数のAndroidアプリ（motisidian / brownnoise-timer / でかタウン / もきゅ通知 / アプリ使用時間トラッカー / nfc-api）を\n1つのワークスペースで横断管理する。既存5アプリはもとは manus（別のAI）で作成されたコードを引き継いで開発する。\nnfc-api と でかパーティー はここでゼロから作る。"
        },
        {
            "folder": "koma-web.local",
            "pj": "koma-web",
            "host": "koma-web.local",
            "name": "koma web",
            "lastDays": 18,
            "items": [
                {
                    "id": "T-001",
                    "lane": "me",
                    "wait": [],
                    "title": "Xserver で cron ジョブを設定する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`api/cron_check.php` を CLI で2〜5分ごとに動かす cron を本番（Xserver）に登録する。用途は hook 発火（80分・100分通知）のみ"
                        ],
                        [
                            "次の一手",
                            "Xserver のサーバーパネルで cron を登録し、結果を Claude に報告する"
                        ]
                    ],
                    "days": 46
                },
                {
                    "id": "T-017",
                    "lane": "ai",
                    "wait": [],
                    "title": "ステージウィジェットの見た目の作り込み",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "星のアニメーション・時間帯で変わる空（昼夜）・足場の厚み（側面を立体にする）・道の区切りを見やすくする"
                        ],
                        [
                            "次の一手",
                            "確定済みの方針で実装する。区切りは案B＝濃淡の交互、描き方は「平らに作って傾ける」、隙間は「中」＝全周で0.14rad。`mock/stage-tilt.html` の中央が見本"
                        ]
                    ],
                    "days": 29
                },
                {
                    "id": "T-018",
                    "lane": "ai",
                    "wait": [],
                    "title": "ステージウィジェットの表示内容を変える",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "「今日は休みの日です」の行をやめ、1週間分（休みの日も含む）の札にする。あわせて、6コマごと（固定の6。週の目標とは連動しない）に100%になる今週通算のバーを足す"
                        ]
                    ],
                    "days": 29
                },
                {
                    "id": "T-019",
                    "lane": "wait",
                    "wait": [
                        "T-018"
                    ],
                    "title": "ステージウィジェットの達成演出",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "コマ完了でバーがアニメーションし、紙吹雪と中央の「○○達成」を出す。出す場面は「今日の目標達成」「6コマのセット達成」「ステージクリア」の3つだけ"
                        ],
                        [
                            "次の一手",
                            "T-018 で今週通算の6コマバーができてから着手する（「6コマのセット達成」がそのバーに依存するため）"
                        ]
                    ],
                    "days": 29
                },
                {
                    "id": "T-020",
                    "lane": "ai",
                    "wait": [],
                    "title": "フルデイ連続を稼働日だけで数える",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "トップの「フルデイ連続」と実績「フルデイ3連」を、稼働日だけで数える（休みの日は数えも途切れもしない）。1コマ以上の連続は今のまま"
                        ]
                    ],
                    "days": 29
                }
            ],
            "inProgress": [],
            "next": [
                "トップの見た目は今後さらに作り込む予定（ユーザーの指摘待ち）。モックは `mock/index.html`（工房・航海スキン、最初の4案は `mock/v1.html`）、ステージ表示は `mock/stage.html`。ステージの描画は `assets/js/stage.js`、見た目の確認は `stage_debug.php`",
                "ステージ表示のキャラクターは仮画像（`assets/img/stage-char.svg`）。本番の見た目はこれから差し替える。本番で実機確認していない（ダーク・ライト、モバイル幅、稼働日数1〜7日）",
                "決定済みの前提: 今日の終わりは0時（日またぎのずれは考慮しない）、週は日曜始まり。コマ数の規則と実績の判定は `specs/dev-notes.md` を参照",
                "未確認（実機で見ていない）: モバイル幅のカレンダータブ、ライトテーマでの `#project/` 接頭辞の表示、Safari 等。見つかったら issue に登録する",
                "本番の Claude API（`api/claude.php`）は動作確認済み（2026-10-13、`day` 取得）。トークンは本番の設定画面で発行し、手元の `~/.claude/koma-web.env`（`KOMA_BASE` / `KOMA_TOKEN`）に書いてある。値はチャット・リポジトリに書かない",
                "Tier タブ（v1.7.0）は本番で確認済み（2026-11-04。作業日.md の読み込み、Claude API の `tier` を本番トークンで取得）。次は Tier を取得するスキルを作る（Vault 側の後続作業は obsidian-vault セッション）",
                "Tier の見た目（ポップさ）は後で作り込む予定。演出の案は `mock/tier-v3.html`（A〜D の比較）、完成形は `mock/tier-v7.html`"
            ],
            "purpose": "80分を1コマとした作業単位でタスクを計測・記録するWebタイマーツール。\n1日6コマ（8時間）を管理し、統計・hook通知・マークダウン出力ができる。"
        },
        {
            "folder": "module-palette.local",
            "pj": "module-palette",
            "host": "module-palette.local",
            "name": "module-palette",
            "lastDays": 11,
            "items": [
                {
                    "id": "I-020",
                    "lane": "design",
                    "wait": [],
                    "title": "プレビューにコンテナ（container-type）がない",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "置いた先のコンテナの幅で切り替えるモジュール（032-detail の1列への切り替え・015-btn の狭いときの形。名前のない @container）が、SP・TAB でも広いときの形のまま出る。032 の SP の区画は2列のままで左の列が細い（2026-10-21）"
                        ],
                        [
                            "問い",
                            ".preview-wrap をコンテナにすると、固定（position: fixed）の要素の基準になり、031 のサイドバーの暗い背景・ドロップダウン・お知らせの位置が変わるので、そのままではできない。どう直すか"
                        ]
                    ],
                    "days": 31
                },
                {
                    "id": "I-019",
                    "lane": "ask",
                    "wait": [],
                    "title": "008-perfume の使っていない画像 message-pic.jpg",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "008-perfume の images/ に、使っていない message-pic.jpg がある（011-perfume-message と同じ画像。012 は 011 のものを指す）。公開版の差し替えは念のため作ってある（2026-10-21）"
                        ],
                        [
                            "問い",
                            "消すか。消すなら tools/update-module.php を通す"
                        ],
                        [
                            "案",
                            "消す / 残す"
                        ]
                    ],
                    "days": 31
                },
                {
                    "id": "I-007",
                    "lane": "ask",
                    "wait": [],
                    "title": "ロードマップ（roadmap.php・data/roadmap.json）は要るか",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "backlog.md と役割が重なっている（ユーザー 2026-10-12）。ユーザーが考え直す"
                        ],
                        [
                            "問い",
                            "ロードマップを残すか、なくすか"
                        ],
                        [
                            "案",
                            "残す / なくす"
                        ]
                    ],
                    "days": 40
                },
                {
                    "id": "I-001",
                    "lane": "hold",
                    "wait": [],
                    "title": "admin/manage-tags.php が旧仕様のまま",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "グループ別表示・登録に未対応で、`tag_groups.json` を参照していない"
                        ],
                        [
                            "理由",
                            "タグの仕組み自体が保留中（検索でどれだけ苦労するかを見て決める）。再開のきっかけ: 検索で困ったとき"
                        ]
                    ],
                    "days": 53
                },
                {
                    "id": "I-003",
                    "lane": "ask",
                    "wait": [],
                    "title": "mp-notation の Pages のフッターの「Improve this page」のリンク",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "mp-notation の Pages で、テーマ（jekyll-theme-primer）のフッターの「Improve this page」のリンクが存在しないパス（`edit/main/v2.1/README.md`）を指す。版ごとのディレクトリはビルド時に作るため"
                        ],
                        [
                            "問い",
                            "どちらで直すか"
                        ],
                        [
                            "案",
                            "レイアウトを上書きしてリンクを消す / タグの該当ファイルを指すようにする"
                        ]
                    ],
                    "days": 52
                },
                {
                    "id": "T-082",
                    "lane": "design",
                    "wait": [],
                    "title": "スタートページ（T-081）の残り",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "T-081 を完了にしたときに分けた残り（change/2026-11-11-start-page.md）。05 の MCP・API の中身を、実物ができたら呼び出しと返り値（コマンドの結果の表示も）に合わせる。コード例の、押したときにプレビューの中へ枠を付ける・ly_center を点灯させる動きを確かめる。ポートフォリオから来た人向けの探す・比べる・一覧のツールバーと中身の幅の見比べ、T-029 のカタログ形式のホームとの関わり、HTML の差し替え（案件の文言を残した使用例を登録したとき。specs/publish.md）も"
                        ]
                    ],
                    "days": 11
                },
                {
                    "id": "T-074",
                    "lane": "ask",
                    "wait": [],
                    "title": "「箱」の表記を直す",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "プレビューとコードをタブで切り替える1枚は「プレビューカード」、いちばん下の行は「プレビューカードの下の段」と呼ぶ（ユーザー 2026-10-20。specs/design-rules.md「呼び方」）。UI の文言からはなくしたが、コードのコメント（modules/027-viewer の script.js・scss-mp.scss、app/parts/viewer.php など）と .ai-docs のドキュメントに「箱」が残っている。仮の箱（un_dummy）は「仮の領域」にした（2026-10-21）"
                        ],
                        [
                            "次の一手",
                            "上の2つの呼び方に合わせて、コードのコメントとドキュメントの「箱」を直す"
                        ],
                        [
                            "問い",
                            "ほかの意味で使っている「箱」（モジュール情報の箱など）を、何と呼ぶか"
                        ],
                        [
                            "案",
                            "（呼び方を決める）。記法の正本 mp-notation の module-format.md「仮の中身」にはまだ「仮の箱」とあるので、次に記法を改訂するときに直す"
                        ]
                    ],
                    "days": 31
                },
                {
                    "id": "T-073",
                    "lane": "design",
                    "wait": [],
                    "title": "案件由来の中身が出る埋め込みの扱い",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "埋め込みで、レイアウト（ly_）や複合モジュールの見本に案件由来の中身（実在の人物の写真・ブランド名。例: 012-perfume-area が使う 008・011 の画像）が出てしまう。今は ly_ が「区画」を最初に見せ、使用例に切り替えると案件の画像が出る（ユーザー 2026-10-19。埋め込みの見た目を仕上げたあとに。specs/embed.md）"
                        ],
                        [
                            "問い",
                            "この出方をどう扱うか"
                        ]
                    ],
                    "days": 33
                },
                {
                    "id": "T-069",
                    "lane": "design",
                    "wait": [],
                    "title": "詳細ページで、メインのプレビューを最優先で読み込む",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "モディファイアと状態が多いモジュールでは、下の欄のプレビュー（iframe）が先に読み込まれ、メインのプレビューが待たされて遅くなる（ユーザー 2026-10-19）"
                        ],
                        [
                            "案",
                            "メインが読み終わってから下の欄を読み込む / 下の欄は見えたときに読み込む（loading=\"lazy\" はブラウザによって効かないことがある）"
                        ]
                    ],
                    "days": 33
                },
                {
                    "id": "T-070",
                    "lane": "design",
                    "wait": [],
                    "title": "パフォーマンスと UX の点検",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "ファーストビューの速さを中心に、各ページを実際に見て直せるところを洗い出し、候補と順番をユーザーと決める（T-065 の点検と同じ進め方。ユーザー 2026-10-19）。T-069 はその1つ。見る点の例: 1ページで読み込む iframe の数（探す・一覧・比べる）、毎回の scssphp のコンパイル（プレビュー1枚ごと）、全モジュールの module.json をページごとに読むこと（modules_load_all()）、ページに埋め込むコピー用のコード、CDN の JS"
                        ]
                    ],
                    "days": 33
                },
                {
                    "id": "T-071",
                    "lane": "design",
                    "wait": [],
                    "title": "スマホとタブレットで使えるようにする",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "今の UI は PC 向けに作っていて、狭い幅ではサイドバー・ツールバー・詳細ページ・比べるなどが使いにくい（ユーザー 2026-10-19）。UI の部品は MP UI のモジュールなので、直すときは tools/update-module.php を通す"
                        ],
                        [
                            "次の一手",
                            "まず各ページを SP・TAB の幅で見て、どこが使えないかを洗い出す"
                        ]
                    ],
                    "days": 33
                },
                {
                    "id": "T-072",
                    "lane": "design",
                    "wait": [],
                    "title": "ドキュメントと UI の説明文を体系立てる",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "UI の中の長い説明（例: 詳細ページの「モディファイア（6 件）」の下の「HTML を書くときに、元のクラスに足して使います。同じ系統のものは1つだけ付けます。クラス名を押すとコピーします。」）を短くし、「モディファイアについて」のような説明のページへのリンクと組にする（ユーザー 2026-10-19）。「HTML を書くときに」から始めると、HTML のときだけの特別な書き方があるように読めてしまう（認知のずれ）。モディファイア・状態・部品・置き方など、UI に出てくる言葉ごとに説明のページを作り、UI からはそこへつなぐ。記法の説明は mp-notation が正本なので、そちらへのリンクも考える"
                        ]
                    ],
                    "days": 33
                },
                {
                    "id": "T-067",
                    "lane": "ai",
                    "wait": [],
                    "title": "古い仕様書の今も使う章を specs/ に移す",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "古い仕様書（`.ai-docs/archive/mp-system-spec.md`）のうち、今も参照している章（データ構造 1〜3章・構造 JSON 9〜10章・slug とレスポンシブの命名 11章）を、今の形に合わせて specs/ に移す。T-065 で archive に移したときに残った"
                        ],
                        [
                            "次の一手",
                            "移したら index.md と CLAUDE.md の参照を直す"
                        ]
                    ],
                    "days": 34
                },
                {
                    "id": "T-061",
                    "lane": "design",
                    "wait": [],
                    "title": "一般公開で、管理者だけが見るページを隠す",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "一般公開するとき、管理者だけが見るページ（変更履歴・細かいドキュメント・管理画面など）を隠す仕組み（ユーザー 2026-10-14）。ホームの「Module Palette について」のリンクも、管理者向けのものは出さない"
                        ],
                        [
                            "問い",
                            "どのページを公開するかは、公開の形（T-022 の Basic 認証・T-023 の埋め込み）と一緒に決める"
                        ]
                    ],
                    "days": 38
                },
                {
                    "id": "T-063",
                    "lane": "ai",
                    "wait": [],
                    "title": "動き（JS）のないモジュールのプレビューに理由を出す",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "動き（JS）を持たないモジュール（021-seg など）のプレビューで、押しても変わらない理由が分かるように「押したときの動きは使う側の JS」と出す。021-seg は押したときの aria-pressed の付け替えを使う側のページが書く作り（D-007。ユーザー 2026-10-15）"
                        ]
                    ],
                    "days": 37
                },
                {
                    "id": "T-001",
                    "lane": "design",
                    "wait": [],
                    "title": "ラッパー専用モジュールのプレビューで中身を切り替える",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "ラッパー専用モジュール（`ly_spArea`等、枠のみのレイアウトモジュール）のプレビューで、中に入れるサンプルモジュールを複数切り替えられる仕組みを作る"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-002",
                    "lane": "design",
                    "wait": [],
                    "title": "プレビュー時のデフォルトラッパーを module.json に持たせる",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`module.json` に「プレビュー時のデフォルトラッパー（例: ly_spAreaのslug）」を記録するフィールドを設計・追加し、`preview/render.php` で自動ラップする。将来的にはプレビュー画面でラッパーパターンをワンクリック切り替えできるようにする"
                        ],
                        [
                            "次の一手",
                            "組で使うブロックの包み方（`ly_〇〇Area`・複合モジュール）は T-017 で決めた（mp-notation の naming.md「組で使うブロック」）。1枚の背景画像が複数のセクションの後ろに敷かれる場合の形は、実例が出たらここで決める"
                        ]
                    ],
                    "days": 53
                },
                {
                    "id": "T-003",
                    "lane": "hold",
                    "wait": [],
                    "title": "このシステム自体を MP記法で作り直す",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "**将来課題（大）**: このMP記法モジュール管理システム自体をMP記法で作り直す（現状のHTML/CSSはMP記法に則っていない自前実装）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-005",
                    "lane": "hold",
                    "wait": [],
                    "title": "slug の4桁拡張が未実装",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`process-add-module.php` は `sprintf('%03d', $nextId)` を無条件使用しており、仕様（999件超で4桁化）の自動拡張ロジックが実装されていない"
                        ],
                        [
                            "理由",
                            "999件に近づいたら実装する（再開のきっかけ）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-007",
                    "lane": "hold",
                    "wait": [],
                    "title": "api/search.php",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`api/search.php`（usage_history の案件名検索など、必要になったら）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-008",
                    "lane": "design",
                    "wait": [],
                    "title": "ly_spArea（スマポンシブ枠）のモジュール化",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`ly_spArea`（スマポンシブ枠）のモジュール化"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-009",
                    "lane": "design",
                    "wait": [],
                    "title": "別案件ページからの追加登録",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "別案件ページ（noteia-lp の index16 以前など）からの追加登録"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-022",
                    "lane": "design",
                    "wait": [],
                    "title": "Xserver へのデプロイ",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "Xserver へのデプロイ（Basic 認証、プレビューのコンパイル結果のキャッシュ）。Xserver は使うつもりだが、motisan.info に置くかは決めていない（ユーザー。CURRENT.md の注意事項では「デプロイはまだ考えない」）"
                        ],
                        [
                            "次の一手",
                            "deploy.yml の Sync files のあとに /maint/fix-permissions を叩くステップを入れ、デプロイ先に config.local.php（maint_token）を置いて、GitHub Secrets に MAINT_TOKEN を入れる。最初は php tools/fix-permissions.php --check とセキュリティのページで、PHP がファイルの持ち主として動いているかを確かめる（specs/security.md）"
                        ]
                    ],
                    "days": 31
                },
                {
                    "id": "T-077",
                    "lane": "design",
                    "wait": [],
                    "title": "iframe 埋め込み（T-023）の残り",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "作りと見た目は 2026-10-20 にできた（specs/embed.md・change/2026-10-20-embed.md）。案件由来のモジュール（実在の人物の写真やブランドのロゴを含む画像がある。例: 006-kv・012-perfume-area）は、社内で使うこととポートフォリオへの埋め込みは可、ブログや GitHub の public には載せない（ユーザー判断 2026-09-30）。今トークンを出しているのは 001・002・004・012（php tools/embed.php list）"
                        ],
                        [
                            "次の一手",
                            "残りは4つ。許可するドメインのリスト（置く先の portfolio.local・module-palette.local/blog・/docs が決まってから。EMBED_FRAME_ANCESTORS）、本番で EMBED_REQUIRE_IFRAME を入れる、ブログに置く埋め込みを公開版の見た目にする（トークンに版を持たせる。今の embed/file.php は元の画像を出す。specs/publish.md）、詳細ページの「埋め込みのリンクをコピー」と tabs・tab・view を選べる UI"
                        ]
                    ],
                    "days": 31
                },
                {
                    "id": "T-024",
                    "lane": "design",
                    "wait": [],
                    "title": "ホバー説明ライブラリ",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "ホバー説明ライブラリ（A ページ上 / B クラス名の分解、説明の JSON 書き出し、iframe の高さ合わせ）"
                        ]
                    ],
                    "days": 53
                },
                {
                    "id": "T-025",
                    "lane": "design",
                    "wait": [],
                    "title": "記法 v3.0 を作る",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "記法 v3.0（`grp`・cqi（新規モジュールから）・ブレークポイントの新設計・`un_none`）。移行ガイドと置換スクリプトを付ける"
                        ]
                    ],
                    "days": 53
                },
                {
                    "id": "T-026",
                    "lane": "design",
                    "wait": [],
                    "title": "記法の品質の仕組みを記事にしてアピールに使う",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "記法の品質の仕組み（記法のルール化 → 機械チェック → 見た目リスクの自動判定 → 不良パターンから記法を改訂）を記事にしてアピールに使う。いつでも書ける"
                        ],
                        [
                            "数字",
                            "T-017 で既存9件を v2.1 に合わせて直し、記法エラー 53 件（T-015 時点のチェック）→ 0 件、検品で不良パターン 6 件（記法の曖昧さ3・チェックのすり抜け3）を見つけてすべて記法かチェッカーに反映。直す前後の見た目はピクセル単位で一致を確認"
                        ],
                        [
                            "材料",
                            "change/2026-09-27-mp-notation-review.md・change/2026-09-30-checker.md・change/2026-09-30-reinspection.md・data/defects.json。案件由来のモジュールの画像（人物・ブランドのロゴ）は記事に載せない"
                        ]
                    ],
                    "days": 53
                },
                {
                    "id": "T-029",
                    "lane": "design",
                    "wait": [],
                    "title": "汎用モジュールをパターンとして一通り作る",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "デフォルトの見た目・挙動・形式を持つ汎用モジュールを、パターンとして一通り作っておく（正しい実装例を手元に持つための資産）。今の Module Palette は作ったものの一覧で、モジュールにデフォルトの見た目はないが、方向性とルールを一通り決めれば UI コンポーネントとして提供できるようになる。`bases/`（カタログのベース14件。前は prototype/bases/）が叩き台"
                        ],
                        [
                            "問い",
                            "決まったら、カタログ形式のホーム（プロトタイプの home.html。コミット 3431d90）と、ベースを探すの対象に含めるかを決める（T-052 から引き継いだ）"
                        ]
                    ],
                    "days": 38
                },
                {
                    "id": "T-030",
                    "lane": "hold",
                    "wait": [],
                    "title": "T-029 のモジュールを MP UI として提供する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "**将来課題（長期）**: T-029 のモジュールを「MP UI」として daisyUI のように提供し、自分が作るシステムはそれを使って作る"
                        ],
                        [
                            "理由",
                            "積んでおくだけで、時期はあとで考える"
                        ]
                    ],
                    "days": 51
                },
                {
                    "id": "T-027",
                    "lane": "design",
                    "wait": [],
                    "title": "module.json にモジュールの「作られ方」を記録する",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "module.json にモジュールの「作られ方」（案件から移植 / エージェントが作成）を記録する項目を足し、検品で見る点を変える。エージェントが作ったものは元のデザインと比べられないので、見た目が成立しているか（デザインの質）を人間が判断する必要がある"
                        ],
                        [
                            "きっかけ",
                            "005-faq-textonly（Claude が作った画像なし版）は記法上は問題ないが、デザインの質が低かった（文字が小さい、Q/A を安易に黒丸で包む、丸の中の文字のずれ）"
                        ]
                    ],
                    "days": 53
                }
            ],
            "inProgress": [],
            "next": [
                "T-023 埋め込みは、作りと見た目ができた（2026-10-20。仕様 `specs/embed.md`、判断 `change/2026-10-20-embed.md`。詳細ページのプレビューカードにも効いている）。残り（許可するドメインのリスト・リンクを取る UI など）は T-077。確かめるのは `/admin/embed`・`prototype/2026-10-20-viewer-tabs/samples.html`",
                "T-020（UI の作り直し）は T-045 で終わり、v3.0 を出した（2026-10-14）。ページの URL はサイトのルート（/・/m/<slug>・/find・/list・/compare。specs/app-ui.md）。I-007（ロードマップが要るか）はユーザーが考え直す",
                "登録済みの 32 件はすべて検品済み（T-064）。これから登録するものは、人間は検品ページ `admin/inspect.php`、エージェントは `tools/inspect.php look` で回す（specs/inspection.md）",
                "ログイン（T-078）ができた（`specs/auth.md`）。管理者とポートフォリオのパスワードは 2026-10-22 に motiさんが決めた",
                "パーミッションの決まりと、確かめて直すしくみ（T-079）ができた（`specs/security.md`。管理ページの「セキュリティ」`/admin/security`）。手元は Windows なので chmod そのものはまだ試せていない。デプロイ（T-022）のときに最初に確かめる",
                "公開版（T-066）は終わり、ホームの作り込みは T-081 に分けた。判断は `change/2026-10-21-home-and-publish.md`、仕様は `specs/publish.md`",
                "版の切り替えと漏れる経路を塞ぐことは 2026-10-22 にできた（specs/publish.md）。セキュリティが一通りできたので、GLM のペネトレーションテストにかけられる",
                "スタートページ（T-081）は 2026-11-11 に完了した（判断は `change/2026-11-11-start-page.md`。残りは T-082）。本体は `app/start.php`。文言は motiさんが直したものが正で、AI らしい言い回しを避ける（`.claude/skills/humanizer-ja/` の20項目。「声を入れる」の節は使わない）。KV の帯の `--ext` は ly_start_inner の gap と bl_startCh::before の --gap・--slant から決めているので、どれかを変えたら合わせ直す",
                "進める順番: T-022 Xserver（公開するときに管理者だけが見るページを隠す T-061 も一緒に。`prototype/` と `/admin/embed` も Basic 認証の内側に置き、`/embed/` だけ外に出す） → T-077 埋め込みの残り → T-024 ホバー説明 → T-025 v3.0。T-026（記事）はいつでも書ける",
                "方針の決定事項と理由は `change/2026-09-27-mp-notation-review.md`。T-012 以降の各タスクの判断は `change/2026-09-30-*.md`・`change/2026-10-0[789]-*.md`"
            ],
            "purpose": "MP記法で使うモジュール（HTML + SCSS）を一元管理・閲覧するための内部ツール。\nモジュールの追加・タグ付け・カテゴリー分類・プレビュー表示を行う。"
        },
        {
            "folder": "moti-status.local",
            "pj": "moti-status",
            "host": "moti-status.local",
            "name": "moti-status",
            "lastDays": 17,
            "items": [],
            "inProgress": [],
            "next": [
                "もちさん: 本番の「はじめの設定」URL（Claude がチャットで渡した使い捨てURL）でパスワードを決め、設定 → 「おばあちゃん用のURL」を発行して、おばあちゃんのスマホに送る",
                "もちさん: 管理画面で API トークンを発行し、`~/.claude/moti-status.env` に MOTI_STATUS_BASE / MOTI_STATUS_TOKEN を書く（本番 API の疎通確認はそのあと）",
                "そのあと: スキル moti-status で本番の疎通確認（`python ~/.claude/skills/moti-status/scripts/moti_status.py get`）"
            ],
            "purpose": "もちさんの「今の状態」を、おばあちゃんがスマホで一目で確認できるようにするサイト。\n起きている / 寝ている / 出かけている、あと何時間くらいその状態か、忙しいか、今日・明日・あさっての夕飯がいるかを伝える。\n更新は管理画面・API・Claude のスキル（koma-web と同じ Bearer トークン方式）から行う。"
        },
        {
            "folder": "muse",
            "pj": null,
            "host": null,
            "name": "白黒つけない会議（議論ベース）",
            "lastDays": 44,
            "items": [
                {
                    "id": "T-001",
                    "lane": "ask",
                    "wait": [],
                    "title": "mu・su の性格設定ファイルを作る",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "流暢な会話にするため、mu・su の性格・人物像を事前プロンプト用の設定ファイルにする。議題001の終了後に着手する想定だった（001 は完了済み）。置き場所と形式は作るときに決める"
                        ],
                        [
                            "問い",
                            "性格・人物像の中身をどう決めるか（001 の議論ログから Claude が起こして確認するか、先にもちさんが方針を出すか）"
                        ],
                        [
                            "案",
                            "001 のログから起こして確認 / もちさんが先に方針を出す"
                        ]
                    ],
                    "days": 44
                },
                {
                    "id": "T-002",
                    "lane": "design",
                    "wait": [],
                    "title": "会話テンポの調整と冒頭エピソード補間の検討",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "人間らしい会話テンポへのチューニング（実際に議題を扱った YouTube チャンネル等の事例を参照）と、冒頭エピソード補間（考え・実際の取り組み・エピソードをセッション最初に用意する）の仕組みを検討する"
                        ],
                        [
                            "問い",
                            "事例調査の結果で方針が変わるため、まずもちさんと相談して進め方を決める"
                        ]
                    ],
                    "days": 44
                }
            ],
            "inProgress": [],
            "next": [
                "T-001: mu・su の性格・人物像の事前プロンプト用設定ファイルを作る",
                "T-002: 会話テンポのチューニングと冒頭エピソード補間の仕組みを検討する",
                "次の議題を決めて `議論ベース/index.md` に登録する"
            ],
            "purpose": "もちさん・muse・muse（別の考えのmuse）の3者で、面白い議題を持ち込んで議論する場所。\n結論を白黒つけることが目的ではなく、対立する視点をぶつけ合い、後から振り返れる形で残す。"
        },
        {
            "folder": "photo-organize.local",
            "pj": "photo-organize",
            "host": "photo-organize.local",
            "name": "写真整理（photo-organize）",
            "lastDays": 14,
            "items": [
                {
                    "id": "I-001",
                    "lane": "design",
                    "wait": [],
                    "title": "`ingest.php` が全件をメモリに載せる構造",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "本実行の peak が 326MB（メモリ上限 1G）。今は上限で対応中。恒久対策は2フェーズ化（`specs/design-decisions.md` の T09 案 B）"
                        ],
                        [
                            "問い",
                            "恒久対策の2フェーズ化をいつ・どの方針でやるか（元の記述に決定はなく、案 B が候補として挙がっているだけ）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "I-002",
                    "lane": "ask",
                    "wait": [],
                    "title": "破損ファイル 16 件が inbox に残っている",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "14 件はゼロ埋め・2 件は 0 バイトで復元不可。取り込み対象外なので実害はないが、最終的な扱いを決める（`specs/corrupt-files.md`）"
                        ],
                        [
                            "問い",
                            "inbox に残っている破損 16 件を最終的にどう扱うか"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-001",
                    "lane": "ai",
                    "wait": [],
                    "title": "W0 統計タブにアップロード進捗表示 UI を追加",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`web/app.js` に W0 統計タブのアップロード進捗表示 UI を足す。Claude 直接実装。`uploadProgress()` は `web/lib.php` に実装済み"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-002",
                    "lane": "me",
                    "wait": [],
                    "title": "Google Photos アップロードワークフローの実機確認",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "ユーザー側の ADB セットアップ完了後に、`scripts/upload-to-pixel.php --dry-run --limit 5` → 実 push の順で確認する"
                        ],
                        [
                            "次の一手",
                            "ADB セットアップ（ユーザー）→ dry-run → 実 push"
                        ]
                    ],
                    "days": 44
                }
            ],
            "inProgress": [],
            "next": [
                "ユーザーが W0 の「教師が少ない順」で判定して教師を増やす → `ml\\refresh.py` で作り直す → 精度（evaluate.py）と提案件数がどう変わるか見る",
                "W0 の「自動分類の提案」（food・land・people・gadget）を使ってもらい、付け直し率（＝実際の誤り率）を測る（`change/2026-10-01-w0-suggest-review.md`「実際の精度の測り方」）",
                "W0（`http://photo-organize.local/web/`）で untag を判定していく。1枚あたりの目標秒数は使ってみて決める",
                "W0 のスクショをアプリ別（「カテゴリで見る」→ スクリーンショット → アプリ）に見て整理する",
                "T-001 → T-002（backlog 参照）",
                "`E:\\all-image\\90_meta\\sources.csv` に他デバイスが増えたら、`web/lib.php` の dev 解決がそのまま使えるか確認する"
            ],
            "purpose": "写真整理のためのルールと整理ストラテジーを策定・文書化し、取り込み（`scripts/ingest.php`）と判断 Web ツール（`web/`）で実運用する。\nこのプロジェクトは Qwen などローカル LLM への委譲の実験場も兼ねる（成果物と検証を兼ねる）。"
        },
        {
            "folder": "portfolio.local",
            "pj": "sales-portfolio",
            "host": "portfolio.local",
            "name": "営業用ポートフォリオ（sales-portfolio）",
            "lastDays": 31,
            "items": [
                {
                    "id": "T-001",
                    "lane": "ask",
                    "wait": [],
                    "title": "お問い合わせ先を実アドレスへ差し替える",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "お問い合わせ先が仮設定の `example@example.com` のまま。該当は `template/home.php` と `sales-sheet/index.php` の2箇所。仮アドレスのまま公開しない"
                        ],
                        [
                            "問い",
                            "差し替える実際のメールアドレスは何か（値はチャットで伝える。ファイルへの記載は2箇所のみ）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-002",
                    "lane": "ask",
                    "wait": [],
                    "title": "サイト内の文言の食い違いを直す",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "返信目安が「営業時間内は30分以内」（実績数値・フロー STEP 01）と「翌営業日までに返信」（お問い合わせ欄）で食い違っている。フロー STEP 01 が「フォームまたはメールにて」だが、お問い合わせフォームは無い（メールのみ）。`template/home.php` の36行・92行・110行。仕様書 `specs/home.md` も同じ文言なので合わせて直す"
                        ],
                        [
                            "問い",
                            "返信目安はどちらの表現に統一するか。STEP 01 の「フォームまたは」は削ってよいか"
                        ],
                        [
                            "案",
                            "30分以内 / 翌営業日まで"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-003",
                    "lane": "me",
                    "wait": [],
                    "title": "実績LPのスクリーンショット差し替え",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "もちさん側で書き出して渡す（1200×750）。daima-jin-lp のみ暫定で daima-jin.jpg をコピーして仮設置中。優先度高め"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-004",
                    "lane": "me",
                    "wait": [],
                    "title": "仮想案件のサムネイルを実スクリーンショットに差し替える",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "1200×750 の画像を `img/works/practice/{slug}.jpg` に置く。2026-09-24 時点は仮画像"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-005",
                    "lane": "me",
                    "wait": [],
                    "title": "studio-daiwa の本文を肉付けする",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "もちさん本人が「後で直す」と明言している仮の簡易版。実体験は想像で書かない方針（`specs/works-writing.md`）のため、もちさんの材料が要る"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-006",
                    "lane": "me",
                    "wait": [],
                    "title": "実績本文に画像を埋め込む",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "nishikawa / stadium-light / led-highbay ほかの本文に画像を入れる。実画像ができたら `img/works/{slug}/` 経由で追加"
                        ],
                        [
                            "次の一手",
                            "実画像が `img/works/{slug}/` に置かれたら、本文へ埋め込む"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-012",
                    "lane": "ask",
                    "wait": [],
                    "title": "実案件コードのパスワードゲートを作る",
                    "group": "Phase 3: 原稿・画像の実データ化",
                    "lines": [
                        [
                            "何",
                            "パスワード付きディレクトリにコードを直接設置する方式。パスワードは共通1つ、ハッシュ化して保存。`<meta name=\"robots\" content=\"noindex, nofollow\">` 必須。背景は `specs/dev-notes.md`"
                        ],
                        [
                            "問い",
                            "共通パスワードを決めてほしい（もちさんが決める。値はファイルに書かず、ハッシュ化して保存する）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-007",
                    "lane": "hold",
                    "wait": [],
                    "title": "robots 公開設定と site-url を本番に切り替える",
                    "group": "Phase 4: 公開（保留中）",
                    "lines": [
                        [
                            "何",
                            "`data/site-data.php` の `robots` を `index, follow` に変更し、`site-url` を本番URLへ。`php bin/doctor.php --release` で検出できる"
                        ],
                        [
                            "再開のきっかけ",
                            "Phase 4（公開）の保留が解けたとき"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-008",
                    "lane": "hold",
                    "wait": [],
                    "title": "GitHub リポジトリ作成 → deploy.yml",
                    "group": "Phase 4: 公開（保留中）",
                    "lines": [
                        [
                            "何",
                            "deploy.yml の除外設定に `.ai-docs/**`・`CLAUDE.md`・`AGENTS.md` を入れる"
                        ],
                        [
                            "再開のきっかけ",
                            "Phase 4（公開）の保留が解けたとき"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-009",
                    "lane": "hold",
                    "wait": [],
                    "title": "独自ドメイン取得後にデプロイ",
                    "group": "Phase 4: 公開（保留中）",
                    "lines": [
                        [
                            "何",
                            "ドメイン未定のため保留"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-010",
                    "lane": "hold",
                    "wait": [],
                    "title": "デモLP制作（1本目: BtoB・スクール系）",
                    "group": "Phase 5: 公開後",
                    "lines": [
                        [
                            "何",
                            "公開後のフェーズ（Phase 5）の項目。1本目は BtoB・スクール系"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-011",
                    "lane": "hold",
                    "wait": [],
                    "title": "平打ち部分のパーツ化",
                    "group": "Phase 5: 公開後",
                    "lines": [
                        [
                            "何",
                            "公開後のフェーズ（Phase 5）の項目。サイトは先に平打ちで完成させ、そのあとパーツ化する方針"
                        ]
                    ],
                    "days": 56
                }
            ],
            "inProgress": [],
            "next": [
                "Phase 3（原稿・画像の実データ化）を進める。backlog.md の T-001〜T-006 が対象",
                "仮想案件 `shampoo-ec` / `media-site` は公開済み（出典表記も掲載条件を満たした）。残り4件（`restaurant` / `service-site` / `practice-05` / `practice-06`）は非公開のまま。"
            ],
            "purpose": "営業資料を作ることを目的としたポートフォリオサイト。サイト自体を PHP で作っている。\n\n- **方針（2026-07-30 転換）: 営業資料（ポートフォリオサイト）の完成が最優先。** MPツール開発は凍結中\n- サイト実装に MPツールは使わない。まず平打ち → 完成後にパーツ化\n- ページ構成: トップ＋実績一覧＋実績詳細（＋仮想案件・営業代行会社向けスペックシート）\n- 実装は一通り完成済み。現在は原稿・画像の実データ化と公開準備のフェーズ"
        },
        {
            "folder": "time-manage.local",
            "pj": "time-manage",
            "host": "time-manage.local",
            "name": "行動管理ツール（time-manage）",
            "lastDays": 38,
            "items": [
                {
                    "id": "T-012",
                    "lane": "hold",
                    "wait": [],
                    "title": "/api/current を初期描画用の一括取得に寄せる",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "1操作で約11本のAPIが飛び、サーバー側でルーティーン状態とコマ計算を2回ずつ行っている。record_to_json は N+1（1記録7クエリ）。ローカルでは問題が見えない"
                        ],
                        [
                            "",
                            "保留（2026-10-15）: デプロイ後に本番が遅ければ、計測してから着手する"
                        ]
                    ],
                    "days": 38
                },
                {
                    "id": "T-004",
                    "lane": "me",
                    "wait": [],
                    "title": "デバッグループ（日常使用＋ブラウザ実クリック検証）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "B2分（コマ完了・routine・キュー・トークン発行・水分間食）を日常使用と実クリックで検証する。見つけた不具合は issue 登録→修正"
                        ],
                        [
                            "次の一手",
                            "もちさんが `setup.php` でテスト用アカウントを作ってログインし、CURRENT.md「テストで確かめること」を実クリックで確認する（Claude はログインできない）。不具合は issue 登録して修正する"
                        ]
                    ],
                    "days": 44
                },
                {
                    "id": "T-001",
                    "lane": "hold",
                    "wait": [],
                    "title": "SQLトレーニング",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "`specs/sql-curriculum.md` に従い、別セッション（Sonnet）で第0章から開始する"
                        ],
                        [
                            "後回しの扱い",
                            "運用開始後の暇なときでよい（それまで着手しない）"
                        ]
                    ],
                    "days": 56
                },
                {
                    "id": "T-002",
                    "lane": "wait",
                    "wait": [
                        "T-004"
                    ],
                    "title": "本番デプロイ",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "B2完了＋デバッグループ後、もちさんの「go」が出てから行う（Sonnet担当）。GitHubリポジトリ作成・4文字サブドメイン決定・Xserver本番MySQL作成＋環境変数設定・deployのexcludeに `.ai-docs/**` `CLAUDE.md` `AGENTS.md` `var/**` を追加（`.htaccess` にも遮断行あり。var/ はセッション置き場なので同期で消さない）・デプロイ直後に setup.php で本人アカウントを作る（作るまでは誰でも最初の1人になれる）"
                        ],
                        [
                            "次の一手",
                            "T-004 が終わったら、もちさんに「go」を確認してから着手する"
                        ]
                    ],
                    "days": 38
                },
                {
                    "id": "T-003",
                    "lane": "design",
                    "wait": [],
                    "title": "認知負荷対策（必要のないときに隠す仕組み）",
                    "group": "",
                    "lines": [
                        [
                            "何",
                            "機能が増えて見た目の負荷が上がった。必要のないときに隠す仕組みを考える。併せて「行動管理とコマの情報だけを表示したUI」を別に用意する"
                        ],
                        [
                            "",
                            "優先度低。B2の後に着手する想定"
                        ]
                    ],
                    "days": 56
                }
            ],
            "inProgress": [
                "T-004: デバッグループ。方針: 使い捨てアカウント `debuguser` で内蔵ブラウザから実クリック検証 → 不具合は I-xxx 登録して修正 → 検証が済んだら DB を作り直して、もちさんが本人アカウントで日常使用を始める"
            ],
            "next": [
                "**新しいセッションはここから**: 2026-10-14〜15 のセッションで見直し・5時切り替え・JS分割・ショートカット・0時をまたいだコマ（koma-web と統一）まで実装・コミット済み。経緯は `change/2026-10-14-*.md`・`change/2026-10-15-koma-midnight.md`。koma-web の実装の要点は `specs/koma-web.md` の「time-manage での実装」と change/2026-10-15 に書いた（koma-web のコードを読み直さなくてよい）",
                "2026-10-15 に T-015・T-016・T-008・T-009・T-010 を実装・コミット済み（記録は `change/2026-10-15-*.md`）。テスト段階で画面を確かめる。T-017（Claude 用のコマ取得）も実装済み: スキルの正本は `specs/claude-skill.md`。`~/.claude/skills/time-manage-koma/` に配置済み（切り替えまでは koma-web スキルが正、と説明に書いてある）。切り替え日（T-002）に、もちさんがトークン（ラベル例 `claude-daily`）を発行して `~/.claude/time-manage.env` に書き、vault の `daily-note-flow.md` の「koma-web スキルの day」をこのスキルに書き換える"
            ],
            "purpose": "もちさんの行動管理ツール「time-manage」の開発リポジトリ。2026-07-16の設計相談で **v2として再スタート**することが決まった（MySQL全面移行・GAS廃止・過去データ切り捨て・API-first構成）。このリポジトリでv2を実装する。\n\n現行本体（v1）は別ホスト（`https://tools.motisan.info/tools/time-manage/output`）でGAS連携のまま稼働中。v2稼働まで並走させ、切り替え日に引退させる。**v1（旧コード・GAS）の修正は原則行わない。**"
        }
    ],
    "others": [
        {
            "folder": "11",
            "pj": null,
            "host": null,
            "name": "yuuki-man",
            "lastDays": 211,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "13",
            "pj": null,
            "host": null,
            "name": "the-purpose",
            "lastDays": 201,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "15",
            "pj": null,
            "host": null,
            "name": "⚠️ セッション開始時に必ず実行すること（スキップ禁止）",
            "lastDays": 179,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "15-2026-5-26",
            "pj": null,
            "host": null,
            "name": "個人SNS（思考ログ基地）",
            "lastDays": 186,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "17",
            "pj": null,
            "host": null,
            "name": "moti room",
            "lastDays": 182,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "18",
            "pj": null,
            "host": null,
            "name": "事務所タスク管理システム",
            "lastDays": 183,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "26",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 139,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "29",
            "pj": null,
            "host": null,
            "name": "time-manage（行動管理ツール）",
            "lastDays": 43,
            "state": "frozen",
            "note": "移行先: ../time-manage.local\n理由: time-manage.local に移して、そちらで続けている"
        },
        {
            "folder": "30",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 129,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "32",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": null,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "33",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 78,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "34",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 89,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "35",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": null,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "41",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 64,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "8",
            "pj": null,
            "host": null,
            "name": "ポートフォリオサイト（営業資料）",
            "lastDays": 56,
            "state": "frozen",
            "note": "移行先: ../portfolio.local\n理由: portfolio.local（sales-portfolio）に移して、そちらで続けている"
        },
        {
            "folder": "app-studio-web",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": null,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "discord-claude",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 150,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "media-site",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 59,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "motisidian-web",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 71,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "mp-daima-jin",
            "pj": null,
            "host": null,
            "name": "mp-daima-jin",
            "lastDays": 11,
            "state": "skip",
            "note": "プロジェクトにしない（todo はポートフォリオ・MP 側が持つ）"
        },
        {
            "folder": "old-module-palette.local",
            "pj": "module-palette",
            "host": "module-palette.local",
            "name": "module-palette",
            "lastDays": 38,
            "state": "frozen",
            "note": "移行先: ../module-palette.local\n理由: 旧画面の保管用コピー。開発は module-palette.local で続けている"
        },
        {
            "folder": "shampoo-ec",
            "pj": null,
            "host": null,
            "name": "⚠️ このファイルを読んだら必ず最初に宣言すること",
            "lastDays": 59,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        },
        {
            "folder": "xserver-ftp",
            "pj": null,
            "host": null,
            "name": "xserver-ftp（BASE Tool）",
            "lastDays": 202,
            "state": "legacy",
            "note": "旧形式（.claude-codex）"
        }
    ]
};
