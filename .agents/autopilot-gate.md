# Preview 環境確認ゲート手順書

## 1. 概要

PR ごとの Preview 環境（`https://pechka-pr-<PR番号>.wpcapp.net`）に対して、実際の API・PostgreSQL・MongoDB・Elasticsearch・Benthos・MinIO・nginx・フロントエンドを結合したシナリオベース E2E テストと PR 固有差分の補完確認を実施する。

CI（型検査・`go test`・Storybook・モックを使った VRT）は実サービス同士の結合状態を検証しないため、本ゲートでは結合後の Preview 環境へ実リクエストおよび実ブラウザ操作を実行して動作を確認する。

## 2. 禁止操作と書き込み制限

Preview 環境の DB および MinIO（`k8s/overlays/preview/minio-local.yaml` の `adobe/s3mock`）は PR ごとに隔離・使い捨てであり、ローカルに無い既存リソースの読み取り（GET / HEAD）のみ本番 swfs へフォールバックし、本番への書き込みは遮断されている（`k8s/base/infra/nginx/nginx.conf` の `@minio_prod_fallback`）。ゲートの安全性・再現性を保つため、書き込みは以下に厳密に限定する。

### 許可範囲（テスト専用データ限定）

`[E2E-PREVIEW]` プレフィックスを付けたテスト専用データを作成し、終了時（失敗時の teardown 含む）に必ず削除する場合に限り、以下を許可する。

- ドキュメント（`.md` / `.pdf`）のアップロード（`POST /api/v1/admin/contents/upload`）
- 管理用コンテンツの作成（`POST /api/v1/admin/contents`）
- 上記で作成したテスト専用データに対する編集（`PUT /api/v1/admin/contents/:id`）、アーカイブ / アーカイブ解除（`POST /api/v1/admin/contents/:id/archive`・`unarchive`）、論理削除（`DELETE /api/v1/admin/contents/:id`）

### 禁止操作

- **本番由来 seed データの更新・アーカイブ・削除**は禁止する。
- **動画アップロード**（`POST /api/v1/admin/contents/upload` への動画送信）および **`POST /api/v1/contents/ingest`** は、Argo Workflow の起動を伴うため補完確認を含めて実行禁止とする。これらを変更する PR は、ハンドラのコードと単体テストで確認する。

## 3. 基本ゲートの実行（1 コマンド）

リポジトリルートで以下の 1 コマンドを実行する。起動待機だけで最大約 11.5 分（60 秒間隔×最大 10 回、各試行タイムアウト 15 秒）かかり、その後に一時 `@playwright/test` 導入と 5 シナリオ実行が続くため、コマンド実行ツールでは**バックグラウンドで実行するか、タイムアウトを十分に長く（20 分以上）設定**して呼び出す。

```bash
./scripts/run-preview-gate.sh <PR番号>
# URL を直接指定する場合:
# ./scripts/run-preview-gate.sh --base-url https://pechka-pr-<PR番号>.wpcapp.net
```

> **古いブランチへの適用時**: 本手順書を既定ブランチから参照しており、対象 PR のブランチに `./scripts/run-preview-gate.sh` が存在しない（終了コード `127` 等）場合は、既定ブランチを対象ブランチへ取り込んでから再実行する。取り込めない場合は **`判定不能`** として報告する。

### スクリプトの実行内容

`scripts/run-preview-gate.sh` は以下を一貫して処理する。

1. **起動待機**: `GET /api/v1/contents?limit=1` が `HTTP 200` を返すまで 60 秒間隔・最大 10 回リトライする（`/health` は nginx が直接返すため API 準備完了判定には使わない）。
2. **`chromium` 検出と実行方式分岐**: `CHROMIUM_PATH`（未設定時は `chromium` / `chromium-browser` を自動検出）が存在すれば Playwright シナリオ E2E（`frontend/playwright.preview.config.ts` / `frontend/e2e-preview/`）を実行し、未導入時は `curl` 基本確認フォールバックへ切り替える。
3. **作業ツリー非汚染**: `frontend/node_modules/@playwright/test` が存在しない場合は、`frontend/package-lock.json` 固定バージョンの `@playwright/test` を一時ディレクトリ（`/tmp` 配下）へ `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` で導入して実行し、終了時に削除する。
4. **`/tmp` 自動管理**: ゲート成功時は一時成果物を自動削除する。失敗時のみ証跡ディレクトリを保持してパスを出力する。

### 終了コードの解釈

- **`0`（成功）**: ゲート通過。なお `CHROMIUM_PATH` 未導入で `curl` フォールバック実行となった場合は、**ブラウザ E2E は未実施である事実**を結果報告に明記する。
- **`1`（テストまたは API/配信検証失敗）**: 即 `不合格` とせず、出力された証跡を確認して第 4 章の flaky 切り分け基準へ進む。
- **`2`（実行前提エラー）**: 起動待機 10 回失敗、引数不正、依存導入失敗、`chromium` バイナリ実行不可等の環境・前提エラーであり、**`判定不能`** として報告する。
- **タイムアウト・強制中断（終了コード未取得）**: コマンド実行時間の上限等で途中停止された場合は終了コードや証跡パスが得られないため **`判定不能`** とし、残存プロセスが無いことを確認した上で、後述の後片付け手順で一時ディレクトリおよびテスト専用データを整理する。

### 実行シナリオ一覧（Playwright E2E）

- **シナリオ 1（公開ページ・フィルタ・詳細・404）**: `/` 表示、既存 `ready` コンテンツのカード・チャンネル・種別フィルタ遷移、`/contents/does-not-exist-e2e` と `/channels/unknown-channel-e2e` の `404` 確認。
- **シナリオ 2（管理画面一覧・seed 状態・ソート・ページネーション）**: `GET /api/v1/admin/contents` の契約・`total >= 1` 検証、`/admin` の表示・ソート切替・ページネーション確認。
- **シナリオ 3（管理画面書き込み一連ジャーニー）**: テスト専用 `.md` アップロード → 公開一覧・チャンネル・詳細（`DocumentViewer`）確認 → `SearchModal` 全文検索 → 編集と MongoDB 同期確認 → アーカイブ / 解除 → 論理削除とクリーンアップ検証（Benthos による 2 秒間隔の PostgreSQL → MongoDB / Elasticsearch 同期を待機し、teardown でも必ず削除する）。
- **シナリオ 4（メディア配信 HLS・サムネイル）**: `ready` な動画/VR360 コンテンツの `master.m3u8` / バリアント `.m3u8` / セグメント Range リクエスト / 不存在 `404` / サムネイル / `<video>` 描画確認（対象不在時は理由を記録してスキップ）。
- **シナリオ 5（設定モーダル・API 境界異常系）**: 言語切替（`日本語` / `English`）と `localStorage` 永続化確認、`/api/v1/search`（`q` 欠落 `400`）・`/api/v1/contents/does-not-exist-e2e`（`404`）・`/api/v1/admin/contents/upload`（チャンネル欠落 / 不正ドキュメント `400`）確認。
- **共通監視**: すべてのシナリオでブラウザ上の `pageerror`（JS 未処理例外）、`>= 500` レスポンス、許容外 `console.error` を自動検知する。

## 4. 失敗時の証跡確認・flaky 切り分け・後片付け

### 証跡の確認観点

終了コード `1` のときのみ、標準出力に表示される以下の証跡ディレクトリが残存する。

- Playwright モード: `PW_OUT_DIR` および `PW_REPORT_DIR`
  - 失敗ログ（どの `test.step` で何が期待と異なったか）
  - スクリーンショットおよび `trace.zip`
  - `runtime-diagnostics.json`（ブラウザ上の `console.error`・`pageerror`・`>= 500` ネットワークエラー一覧。なお `request` フィクスチャによる直接 API 呼び出しの 5xx は `runtime-diagnostics.json` には記録されず、該当ステップのアサーション失敗として出力される）
- `curl` フォールバックモード: `CURL_TMP_DIR`
  - 失敗したチェック項目と保存済みレスポンスファイル

### flaky 切り分け基準

- **リトライ**: 一時的・環境要因（Benthos 同期が 30 秒以内に追いつかなかった、HLS / 本番フォールバックの一時タイムアウト、Pod 再起動・クラスタ過負荷、Preview 初期データ不在等）が疑われる場合は再実行して再現性を確認する。
- **`判定不能`**: リトライしても環境要因の障害が解消しない場合、または `CHROMIUM_PATH` が存在するのにブラウザ起動自体ができない場合（バイナリ不備・サンドボックス制限等）は、証跡とともに **`判定不能`** と報告する。
- **`不合格`**: 5xx レスポンス、`api/openapi.yaml` との契約違反、JS 未処理例外、UI 操作不能、データ不整合など変更起因の不具合が再現した場合は **`不合格`** と判断する。

### 後片付け手順

1. 証跡確認が完了したら、出力された実パスを指定して残存ディレクトリを個別に削除する（他ワークツリーで別ゲートが同時実行されていても干渉しないため、`--cleanup` ではなく個別削除を標準とする）。
   ```bash
   # Playwright モードの場合:
   rm -rf "<PW_OUT_DIR>" "<PW_REPORT_DIR>"
   # curl フォールバックモードの場合:
   rm -rf "<CURL_TMP_DIR>"
   ```
   タイムアウト中断などでパスが不明な過去の残骸を手動で一掃したい場合に限り、他ワークツリーでゲートが動いていないことを確認した上で `./scripts/run-preview-gate.sh --cleanup --older-than 60`（全件削除する場合は `--cleanup`）を使用する。
2. シナリオ 3 等が途中中断した場合にテスト専用データ（`[E2E-PREVIEW]`）が残っていないか必要に応じ `GET /api/v1/admin/contents?limit=20` で確認する。
3. 作業ツリーに不要な変更・未追跡ファイルが残っていないことを `git status --short` で確認する。

## 5. PR 固有の差分に対する補完確認

シナリオ E2E だけでは拾えない PR 固有の変更点については、差分を確認した上で補完検証を行う。

- この PR が変更・追加した API エンドポイント・レスポンス形状・マイグレーション・クエリパラメータは、`api/openapi.yaml` との整合も含め、`curl` 等で正常系および異常系（不正パラメータ、存在しない ID など）を追加確認する。
- PR にマイグレーションが含まれる場合は、`GET /api/v1/admin/contents` が `200` で件数があることをマイグレーション適用後の動作確認とみなす。
- 動画アップロードおよび `POST /api/v1/contents/ingest` を変更する PR は、補完確認でも実行せずハンドラのコードと単体テストで確認する。
