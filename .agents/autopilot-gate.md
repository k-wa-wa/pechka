PR の Preview 環境に対してシナリオベースの結合 E2E テストと補完確認を実施する。

CI（型検査・`go test`・Storybook・モックを使った VRT）は、実際の API・PostgreSQL・MongoDB・Elasticsearch・Benthos・MinIO・nginx・フロントエンドを結合した状態を検証しない。ここでは結合後の Preview 環境へ実リクエストと実ブラウザ操作を実行して確認する。

## 守ること: 書き込み制限（テスト専用データのみ許可）

Preview 環境の DB（PostgreSQL / MongoDB / Elasticsearch）および MinIO（`k8s/overlays/preview/minio-local.yaml` の `adobe/s3mock`）は PR ごとに隔離・使い捨てであり、ローカルに無い既存リソースの読み取り（GET / HEAD）のみ本番 swfs へフォールバックし、本番への書き込みは遮断されている（`k8s/base/infra/nginx/nginx.conf` の `@minio_prod_fallback`）。

確認ゲートとしての安全性・再現性を保つため、書き込みは以下の範囲に厳密に限定する。

### 許可する書き込み（テスト専用データ限定）

`[E2E-PREVIEW]` プレフィックスを付けたテスト専用データを作成し、終了時（失敗時の teardown 含む）に必ず削除する場合に限り、以下を許可する。

- ドキュメント（`.md` / `.pdf`）のアップロード（`POST /api/v1/admin/contents/upload`）
- 管理用コンテンツの作成（`POST /api/v1/admin/contents`）
- 上記で作成したテスト専用データに対する編集（`PUT /api/v1/admin/contents/:id`）、アーカイブ / アーカイブ解除（`POST /api/v1/admin/contents/:id/archive`・`unarchive`）、論理削除（`DELETE /api/v1/admin/contents/:id`）

### 引き続き禁止する操作

- **既存の seed データ（本番由来コンテンツ）に対する更新・アーカイブ・削除**は禁止する。
- **動画ファイルのアップロード**（`POST /api/v1/admin/contents/upload` への動画送信）および **`POST /api/v1/contents/ingest`** は、Argo Workflow の起動を伴うため補完確認を含めて実行禁止とする。これらを変更する PR は、ハンドラのコードと単体テストで確認する。

## 検証対象と起動待機

PR ごとの Preview 環境 `https://pechka-pr-<PR番号>.wpcapp.net` を対象とする。

```bash
BASE="https://pechka-pr-<PR番号>.wpcapp.net"
```

Preview は PR への push から数分後に立ち上がり、DB の seed とマイグレーションが終わるまで API が 5xx を返す。`/health` は nginx が直接返すため、API の準備完了の判定には使わない。API が応答するまで 60 秒間隔で最大 10 回リトライする。

```bash
for i in $(seq 1 10); do
  code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 15 "${BASE}/api/v1/contents?limit=1" || echo "000")
  echo "attempt $i: HTTP $code"
  [ "$code" = "200" ] && break
  sleep 60
done
```

10 回とも `200` にならない（`000`・5xx）場合、コードの良否は判定できないため **`判定不能`** として終了する。以降の確認は行わず、どのコマンドがどう失敗したかを事実として報告する。

## 実行方式の選択（Playwright E2E / curl フォールバック）

```bash
CHROMIUM_PATH="${CHROMIUM_PATH:-$(command -v chromium || command -v chromium-browser || true)}"
echo "CHROMIUM_PATH=${CHROMIUM_PATH:-未導入}"
```

- **`CHROMIUM_PATH` が解決できた場合（通常時）**: 「Playwright シナリオ E2E（主ゲート）」と「PR 差分の補完確認」を実施する。
- **`CHROMIUM_PATH` が見つからない場合（`chromium` 未導入時）**: 全 PR を `判定不能` で止めないため、後述の「`chromium` 未導入時のフォールバック（`curl` 基本確認）」と「PR 差分の補完確認」を実施し、**`chromium` 未導入のためブラウザ E2E は未実施である事実**を結果報告に明記する（基本確認で問題が見つかれば `不合格`、問題なければ E2E 未実施の注記付きで判定する）。
- **`CHROMIUM_PATH` が存在するのに起動自体ができない場合**: バイナリ不備やサンドボックス制限等の実行環境問題として **`判定不能`** と報告する。

## Playwright シナリオ E2E（主ゲート）

`frontend/playwright.preview.config.ts` および `frontend/e2e-preview/` を使用する。`frontend/e2e-preview/` は `@playwright/test` と Node.js 標準モジュールのみに依存するため、`frontend/node_modules` が無い環境でも作業ツリーを汚さずに実行できる。

### 実行と作業ツリー非汚染・後片付け手順

1. 実行前の作業ツリーがクリーンであることを確認する（`git status --short`）。
2. `frontend/node_modules/@playwright/test` が存在すればそれを使い、存在しない場合は一時ディレクトリ `TMP_PW` へ `frontend/package-lock.json` に固定された `@playwright/test` の厳密バージョンだけを `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` でインストールする。`run_preview_e2e` はサブシェル関数 `run_preview_e2e() ( ... )` とし、`trap 'rm -rf "${tmp_pw}"' EXIT` により bash / zsh のいずれでも終了時に `TMP_PW` を確実に削除する。依存導入に失敗した場合は終了コード `2` で即座に中断し、テスト失敗と区別して **`判定不能`** と扱う。
3. 成果物出力先（`PLAYWRIGHT_OUTPUT_DIR` / `PLAYWRIGHT_HTML_OUTPUT_DIR`）は `/tmp` 配下の専用ディレクトリに指定し、`trap` では消さない。実行直後に `E2E_STATUS`・`PW_OUT_DIR`・`PW_REPORT_DIR` を出力し、**失敗時にスクリーンショット・trace・HTML レポートを確認した後に、ゲート担当エージェントが手動で削除する**（シェル呼び出しをまたぐと環境変数が引き継がれないため、出力された実パスを参照する）。

```bash
git status --short

PW_RUN_ID="$$-$(date +%s)"
PW_OUT_DIR="/tmp/pechka-preview-results-${PW_RUN_ID}"
PW_REPORT_DIR="/tmp/pechka-preview-report-${PW_RUN_ID}"
mkdir -p "${PW_OUT_DIR}" "${PW_REPORT_DIR}"

run_preview_e2e() (
  if [ -d "frontend/node_modules/@playwright/test" ]; then
    PREVIEW_BASE_URL="${BASE}" \
    CHROMIUM_PATH="${CHROMIUM_PATH}" \
    PLAYWRIGHT_OUTPUT_DIR="${PW_OUT_DIR}" \
    PLAYWRIGHT_HTML_OUTPUT_DIR="${PW_REPORT_DIR}" \
      ./frontend/node_modules/.bin/playwright test --config=frontend/playwright.preview.config.ts
    exit $?
  else
    pw_ver=$(node -e 'console.log(require("./frontend/package-lock.json").packages["node_modules/@playwright/test"].version)') || {
      echo "依存解決失敗: package-lock.json から @playwright/test バージョンを取得できないため判定不能" >&2
      exit 2
    }
    tmp_pw=$(mktemp -d) || {
      echo "一時ディレクトリ作成失敗のため判定不能" >&2
      exit 2
    }
    trap 'rm -rf "${tmp_pw}"' EXIT

    if ! PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --prefix "${tmp_pw}" --no-save "@playwright/test@${pw_ver}" >/dev/null; then
      echo "依存導入失敗: @playwright/test@${pw_ver} のインストールに失敗したため判定不能" >&2
      exit 2
    fi

    NODE_PATH="${tmp_pw}/node_modules" \
    PREVIEW_BASE_URL="${BASE}" \
    CHROMIUM_PATH="${CHROMIUM_PATH}" \
    PLAYWRIGHT_OUTPUT_DIR="${PW_OUT_DIR}" \
    PLAYWRIGHT_HTML_OUTPUT_DIR="${PW_REPORT_DIR}" \
      "${tmp_pw}/node_modules/.bin/playwright" test --config=frontend/playwright.preview.config.ts
    exit $?
  fi
)

run_preview_e2e
E2E_STATUS=$?

# 実行後の作業ツリーが汚れていないことを確認する
git status --short
echo "E2E_STATUS=${E2E_STATUS} PW_OUT_DIR=${PW_OUT_DIR} PW_REPORT_DIR=${PW_REPORT_DIR}"
```

`E2E_STATUS` の解釈:
- `0`: 全シナリオ成功
- `2`: `@playwright/test` 依存導入失敗・実行前提エラー（テスト失敗ではなく **`判定不能`** とする）
- 上記以外の非 0: テスト失敗（後述の「flaky 時の最終判断基準」に従って証跡を確認し切り分ける）

実行内容（`frontend/e2e-preview/`）:
- **シナリオ 1（公開ページ・フィルタ・詳細・404）**: `/` 表示、既存 `ready` コンテンツのカード・チャンネル・種別フィルタ遷移、`/contents/does-not-exist-e2e` と `/channels/unknown-channel-e2e` の `404` 確認。
- **シナリオ 2（管理画面一覧・seed 状態・ソート・ページネーション）**: `GET /api/v1/admin/contents` の契約・`total >= 1` 検証、`/admin` の表示・ソート切替・ページネーション確認。
- **シナリオ 3（管理画面書き込み一貫ジャーニー）**: テスト専用 `.md` アップロード（`[E2E-PREVIEW]` プレフィックス + 検索用一意キーワード付与）→ 公開一覧・チャンネル・詳細（`DocumentViewer`）確認 → `SearchModal` 全文検索 → 編集（タイトル・チャンネル変更）と MongoDB 同期確認 → アーカイブ / 解除と公開可否反転確認 → 論理削除とクリーンアップ検証（Benthos による 2 秒間隔の PostgreSQL → MongoDB / Elasticsearch 同期は fixture 内の `expect.poll` で待機し、teardown でも必ず `DELETE` を実行する）。
- **シナリオ 4（メディア配信 HLS・サムネイル）**: `ready` な動画/VR360 コンテンツの `master.m3u8` / バリアント `.m3u8` / セグメント Range リクエスト / 不存在 `404` / サムネイル / `<video>` 描画確認（対象不在時は理由をアノテーション記録してスキップ）。
- **シナリオ 5（設定モーダル・API 境界異常系）**: 言語切替（`日本語` / `English`）と `localStorage` 永続化確認、`/api/v1/search`（`q` 欠落 `400`）・`/api/v1/contents/does-not-exist-e2e`（`404`）・`/api/v1/admin/contents/upload`（チャンネル欠落 / 不正ドキュメント `400`）確認。
- **共通監視**: すべてのシナリオで `pageerror`（JS 未処理例外）、`>= 500` レスポンス、許容外 `console.error` を自動検知し、失敗時は証跡を出力する。

### 成果物の確認と後片付け

別コマンド呼び出しではシェル変数が引き継がれないため、直前コマンドで出力された `PW_OUT_DIR=` と `PW_REPORT_DIR=` の実パスを指定して確認・削除する。

1. 成功時は `/tmp` の一時成果物を削除する。
   ```bash
   rm -rf /tmp/pechka-preview-results-<PW_RUN_ID> /tmp/pechka-preview-report-<PW_RUN_ID>
   ```
2. 失敗時は必ず証跡を確認してから削除する（`PW_OUT_DIR` 内のスクリーンショット・`trace.zip`・`runtime-diagnostics.json`、および `PW_REPORT_DIR`）。確認完了後に両ディレクトリを `rm -rf` で削除し、テスト専用データのゴミが残っていないことも必要に応じ `GET ${BASE}/api/v1/admin/contents?limit=20` で確認する。

## `chromium` 未導入時のフォールバック（`curl` 基本確認）

`CHROMIUM_PATH` が見つからない場合は、以下の `curl` 基本確認を実行する。なお Preview の MongoDB と Elasticsearch は初期状態が空であり、`benthos` が PostgreSQL から 2 秒間隔で同期する構成である。公開一覧だけでなく管理用一覧（`GET /api/v1/admin/contents`）も MongoDB 由来であるため、同期完了まで数秒のラグが生じ得る点に留意する。

### 1. フロントエンドのページ

```bash
page() { # $1=path $2=期待するHTTPステータス $3=HTMLに含まれる文字列
  code=$(curl -sS --max-time 30 "${BASE}$1" -o /tmp/gate.html -w "%{http_code}")
  [ "$code" = "$2" ] && grep -q -- "$3" /tmp/gate.html && echo "OK: $1" || echo "NG: $1 (HTTP $code, 期待 $2)"
}
page /               200 "<title>pechka</title>"
page /admin          200 "Admin — pechka"
page /contents/nope  404 "<title>pechka</title>"
```

### 2. API（契約は `api/openapi.yaml`）

```bash
api() { # $1=path $2=期待するHTTPステータス
  code=$(curl -sS --max-time 30 "${BASE}$1" -o /tmp/gate.json -w "%{http_code}")
  [ "$code" = "$2" ] && python3 -c "import json;json.load(open('/tmp/gate.json'))" 2>/dev/null \
    && echo "OK: $1" || echo "NG: $1 (HTTP $code, 期待 $2)"
}
api "/api/v1/contents?limit=3"           200   # 公開の一覧（MongoDB）
api "/api/v1/search?q=a&limit=3"         200   # 全文検索（Elasticsearch）
api "/api/v1/search"                     400   # q 未指定
api "/api/v1/contents/does-not-exist"    404
api "/api/v1/admin/contents?limit=3"     200   # 管理用の一覧（MongoDB・Benthos同期）
```

- 公開一覧と検索が空配列でも、それだけで不合格にしない（Benthos 同期中または初期空の可能性）。
- 管理用の一覧（`GET /api/v1/admin/contents`）は、seed とマイグレーションおよび Benthos 同期の結果を反映する。5xx、または同期後も件数が 0 の場合は不合格とする（`total` が 1 以上かつ `contents` が 1 件以上）。
- 応答の形は `api/openapi.yaml` と一致していること。食い違う場合は不合格とする。

### 3. メディア配信（nginx からローカル MinIO / 本番フォールバックへの経路）

```bash
SID=$(curl -sS --max-time 30 "${BASE}/api/v1/admin/contents?limit=100" | python3 -c '
import json,sys
d=json.load(sys.stdin); items=d["contents"] if isinstance(d,dict) else d
print(next((c["short_id"] for c in items if c["status"]=="ready" and c.get("content_type") in ("video","vr360")), ""))')
echo "short_id: ${SID:-なし}"
if [ -n "$SID" ]; then
  curl -sS --max-time 30 -o /tmp/gate.m3u8 -w "master.m3u8: HTTP %{http_code} %{content_type}\n" "${BASE}/resources/hls/${SID}/master.m3u8"
  head -1 /tmp/gate.m3u8                                  # #EXTM3U であること
  V=$(grep -v '^#' /tmp/gate.m3u8 | grep -v '^$' | head -1)
  curl -sS --max-time 30 -o /tmp/gate-v.m3u8 -w "${V}: HTTP %{http_code}\n" "${BASE}/resources/hls/${SID}/${V}"
  SEG=$(grep -v '^#' /tmp/gate-v.m3u8 | grep -v '^$' | head -1)
  curl -sS --max-time 30 -r 0-1023 -o /dev/null -w "${SEG}: HTTP %{http_code}\n" "${BASE}/resources/hls/${SID}/${SEG}"
fi
curl -sS --max-time 30 -o /dev/null -w "存在しないリソース: HTTP %{http_code}\n" "${BASE}/resources/hls/nope/master.m3u8"
```

- `master.m3u8` が `200` で先頭が `#EXTM3U`、バリアントのプレイリストが `200`、セグメントが `200` または `206`、存在しないリソースが `404` であること。
- `ready` の動画/VR360 コンテンツが 1 件も無い場合は、確認できなかった事実だけを報告する。

### 4. 公開コンテンツの詳細（一覧が空でない場合のみ）

```bash
SID=$(curl -sS --max-time 30 "${BASE}/api/v1/contents?limit=100" | python3 -c '
import json,sys
d=json.load(sys.stdin); print(next((c["short_id"] for c in d if c["status"]=="ready"), ""))')
if [ -n "$SID" ]; then
  api "/api/v1/contents/${SID}" 200
  api "/api/v1/contents/${SID}/variants" 200
  page "/contents/${SID}" 200 "<title>"
  TK=$(curl -sS "${BASE}/api/v1/contents/${SID}" | python3 -c 'import json,sys;print(json.load(sys.stdin).get("thumbnail_key") or "")')
  [ -n "$TK" ] && curl -sS -o /dev/null -w "thumbnail: HTTP %{http_code} %{content_type}\n" "${BASE}/thumbnails/${TK#thumbnails/}"
else
  echo "公開の一覧に ready のコンテンツが無い（MongoDB 同期待ちまたは空の可能性）。詳細は確認できなかった。"
fi
```

確認後に `/tmp/gate.html`, `/tmp/gate.json`, `/tmp/gate.m3u8`, `/tmp/gate-v.m3u8` を削除する。

## PR 差分の補完確認（Playwright・curl 共通）

シナリオ E2E だけでは拾えない PR 固有の変更点について、差分を確認した上で補完検証を行う。

- この PR が変更・追加した API エンドポイント・レスポンス形状・マイグレーション・クエリパラメータは、`api/openapi.yaml` との整合も含め、`curl` 等で正常系および異常系（不正パラメータ、存在しない ID など）を追加確認する。
- PR にマイグレーションが含まれる場合は、`GET /api/v1/admin/contents` が `200` で件数があることを、マイグレーション適用後のスキーマでの動作確認とみなす。
- 動画アップロードおよび `POST /api/v1/contents/ingest` を変更する PR は、ここでも実行せずコードとテストで確認する。

## flaky 時の最終判断基準

Playwright E2E が失敗しても即 `不合格` とせず、ゲート担当エージェントは以下の証跡を必ず確認して原因を切り分ける。

1. Playwright の失敗ログ・どの `test.step` で何が期待と異なったか
2. `/tmp` に保存された失敗時スクリーンショットおよび `trace.zip`
3. テストに添付された `runtime-diagnostics.json`（`console.error`・`pageerror`・`>= 500` ネットワークエラー一覧）

切り分け基準:
- **一時的・環境要因**（Benthos 同期が 30 秒以内に追いつかなかった、HLS / 本番フォールバックの一時タイムアウト、Pod 再起動・クラスタ過負荷、Preview 初期データ不在等）が疑われる場合は、リトライして再現性を確認する。リトライでも環境要因の障害が解消しない場合は **`判定不能`** として証跡とともに報告する。
- **変更起因の不具合**（5xx レスポンス・`api/openapi.yaml` との契約違反・JS 未処理例外・UI 操作不能・データ不整合が再現する等）が確認できたときだけ **`不合格`** と判断する。
