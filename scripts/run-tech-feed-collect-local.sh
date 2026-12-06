#!/usr/bin/env bash
set -euo pipefail

# pechka batch-tech-feed collect ローカル実行用スクリプト
#
# このスクリプトは k8s マニフェストから各種設定値を抽出し、
# 環境変数 OPENAI_API_KEY_FILE（JWT-SVID ファイル）または OPENAI_API_KEY を用いて
# go run ./batch-tech-feed/collect を実行する。
#
# 注意:
#   - ConfigMap の既定 OPENAI_BASE_URL (http://litellm.litellm.svc.cluster.local:4000/v1) は
#     クラスタ内専用 URL であり、クラスタ外からは名前解決できない。
#   - クラスタ外から LiteLLM へ接続する場合は、kubectl port-forward 等で到達可能な URL を
#     OPENAI_BASE_URL に指定すること（また LiteLLM の Envoy は JWT-SVID のみ受け付ける）。
#   - 外部の OpenAI 互換 API に対して静的キー (OPENAI_API_KEY) で試す場合は、
#     OPENAI_BASE_URL と OPENAI_MODEL の両方を接続先に合う値へ上書きすること。

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

CONFIGMAP_FILE="k8s/base/infra/configmap/configmap.yaml"

if [ ! -f "$CONFIGMAP_FILE" ]; then
  echo "Error: ConfigMap ファイル ($CONFIGMAP_FILE) が見つかりません。" >&2
  exit 1
fi

# 1. 認証情報の確認（OPENAI_API_KEY_FILE を優先し、ローカル検証用に OPENAI_API_KEY も許容）
if [ -n "${OPENAI_API_KEY_FILE:-}" ]; then
  if [ ! -r "$OPENAI_API_KEY_FILE" ]; then
    echo "Error: OPENAI_API_KEY_FILE ($OPENAI_API_KEY_FILE) が存在しないか読み取れません。" >&2
    exit 1
  fi
  export OPENAI_API_KEY_FILE
  echo "=== OPENAI_API_KEY_FILE を使用 ==="
  echo "  OPENAI_API_KEY_FILE: $OPENAI_API_KEY_FILE"
elif [ -n "${OPENAI_API_KEY:-}" ]; then
  export OPENAI_API_KEY
  echo "=== OPENAI_API_KEY を使用 ==="
  echo "  注意: クラスタ内 LiteLLM は静的 API キーを受け付けないため、外部互換 API を使う場合は"
  echo "        OPENAI_BASE_URL と OPENAI_MODEL をあわせて上書きしてください。"
else
  echo "Error: 認証情報が設定されていません。" >&2
  echo "SPIRE JWT-SVID ファイルを使う場合: OPENAI_API_KEY_FILE=<path>" >&2
  echo "  (クラスタ外からは port-forward 先の URL を OPENAI_BASE_URL に指定してください)" >&2
  echo "外部の OpenAI 互換 API で静的 API キーを使う場合:" >&2
  echo "  OPENAI_API_KEY=<key> OPENAI_BASE_URL=<url> OPENAI_MODEL=<model>" >&2
  exit 1
fi

# 2. k8s ConfigMap (yaml) から設定値の取得（環境変数での上書きを許可）
get_config_val() {
  local key="$1"
  grep -E "^\s*${key}:" "$CONFIGMAP_FILE" | head -n 1 | sed -E 's/^[[:space:]]*[a-zA-Z0-9_-]+:[[:space:]]*"?([^"]*)"?/\1/'
}

export OPENAI_BASE_URL="${OPENAI_BASE_URL:-$(get_config_val "openai-base-url")}"
export OPENAI_MODEL="${OPENAI_MODEL:-$(get_config_val "openai-model")}"
export BARE_WEB_PROXY_URL="${BARE_WEB_PROXY_URL:-https://bwproxy.cluster.wpc/}"
export SKIP_TLS_VERIFY="${SKIP_TLS_VERIFY:-true}"

echo "=== K8s ConfigMap および環境変数から取得した設定 ==="
echo "  OPENAI_BASE_URL: $OPENAI_BASE_URL"
echo "  OPENAI_MODEL: $OPENAI_MODEL"
echo "  BARE_WEB_PROXY_URL: $BARE_WEB_PROXY_URL"
echo "  SKIP_TLS_VERIFY: $SKIP_TLS_VERIFY"

if [[ "$OPENAI_BASE_URL" == *".svc.cluster.local"* ]]; then
  echo "Warning: OPENAI_BASE_URL ($OPENAI_BASE_URL) はクラスタ内専用 URL である。" >&2
  echo "         クラスタ外から実行する場合は到達可能な URL へ OPENAI_BASE_URL を上書きすること。" >&2
fi

# 3. コマンド引数の解析
MODE="${1:-pipeline}"   # サブコマンド (pipeline / collect / filter / enrich / compose)
SOURCE_TYPE="${2:-ai}"  # ソース種別 (ai / k8s)
OUTPUT_FILE="${3:-/tmp/script.json}"

SOURCES_FILE="$REPO_ROOT/k8s/base/tech-feed/sources-${SOURCE_TYPE}.json"
PROMPT_FILE="$REPO_ROOT/k8s/base/tech-feed/prompt-${SOURCE_TYPE}.txt"

if [ ! -f "$SOURCES_FILE" ]; then
  echo "Error: ソース定義ファイル ($SOURCES_FILE) が見つかりません。" >&2
  exit 1
fi

echo "=== batch-tech-feed/collect を実行中 ==="
echo "  Mode: $MODE"
echo "  Sources: $SOURCES_FILE"
echo "  Prompt: $PROMPT_FILE"
echo "  Output: $OUTPUT_FILE"
echo "----------------------------------------"

# 4. batch-tech-feed/collect ディレクトリで go run を実行
(
  cd "$REPO_ROOT/batch-tech-feed/collect"
  go run . \
    "$MODE" \
    -sources "$SOURCES_FILE" \
    -prompt "$PROMPT_FILE" \
    -since-days 2 \
    -topics 3 \
    -output "$OUTPUT_FILE"
)

echo "----------------------------------------"
echo "完了。成果物は $OUTPUT_FILE に出力された。"
