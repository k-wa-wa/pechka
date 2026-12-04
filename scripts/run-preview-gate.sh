#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

WAIT_ATTEMPTS=10
WAIT_INTERVAL=60
PR_NUMBER=""
BASE_URL=""
DO_CLEANUP=0
CLEANUP_OLDER_THAN=0

usage() {
  cat <<'EOF'
使い方:
  ./scripts/run-preview-gate.sh <PR番号> [オプション]
  ./scripts/run-preview-gate.sh --base-url <URL> [オプション]
  ./scripts/run-preview-gate.sh --cleanup [--older-than <MIN>]

オプション:
  --base-url <URL>       Preview 環境のベース URL（例: https://pechka-pr-124.wpcapp.net）
  --wait-attempts <N>    起動待機の最大リトライ回数（既定: 10）
  --wait-interval <SEC>  起動待機のリトライ間隔秒数（既定: 60）
  --cleanup              一時領域配下の残存ゲート成果物・curl 一時ファイルを削除して終了
  --older-than <MIN>     --cleanup 時に指定分数以上前に更新された項目のみ削除（既定: 0）
  -h, --help             使い方を表示して終了（終了コード 0）
EOF
}

die_prereq() {
  echo "エラー: $*" >&2
  exit 2
}

normalize_tmp_base() {
  local raw="${TMPDIR:-/tmp}"
  while [ "${#raw}" -gt 1 ] && [[ "${raw}" == */ ]]; do
    raw="${raw%/}"
  done
  printf '%s\n' "${raw}"
}

TMP_BASE="$(normalize_tmp_base)"

cleanup_tmp_artifacts() {
  local deleted=0
  local skipped=0
  local path
  local is_old=1
  shopt -s nullglob
  for path in \
    "${TMP_BASE}/pechka-preview-results-"* \
    "${TMP_BASE}/pechka-preview-report-"* \
    "${TMP_BASE}/pechka-gate-curl-"* \
    "${TMP_BASE}/pechka-pw-"*; do
    if [ -e "${path}" ] || [ -L "${path}" ]; then
      if [ "${CLEANUP_OLDER_THAN}" -gt 0 ]; then
        if command -v python3 >/dev/null 2>&1; then
          if python3 - "${path}" "${CLEANUP_OLDER_THAN}" <<'PY'
import os, sys, time
p, mins = sys.argv[1], int(sys.argv[2])
st = os.lstat(p)
sys.exit(0 if (time.time() - st.st_mtime) >= mins * 60 else 1)
PY
          then
            is_old=1
          else
            is_old=0
          fi
        elif [ -z "$(find "${path}" -maxdepth 0 -mmin "+$((CLEANUP_OLDER_THAN - 1))" 2>/dev/null)" ]; then
          is_old=0
        else
          is_old=1
        fi
        if [ "${is_old}" -eq 0 ]; then
          skipped=$((skipped + 1))
          continue
        fi
      fi
      rm -rf "${path}"
      echo "削除: ${path}"
      deleted=$((deleted + 1))
    fi
  done
  shopt -u nullglob
  echo "クリーンアップ完了（削除対象: ${deleted} 件, スキップ: ${skipped} 件, 基準: ${TMP_BASE}）"
}

parse_args() {
  while [ "$#" -gt 0 ]; do
    case "$1" in
      -h|--help)
        usage
        exit 0
        ;;
      --cleanup)
        DO_CLEANUP=1
        shift
        ;;
      --older-than)
        if [ "$#" -lt 2 ] || [ -z "${2}" ]; then
          die_prereq "--older-than には 0 以上の整数が必要です。"
        fi
        CLEANUP_OLDER_THAN="$2"
        shift 2
        ;;
      --older-than=*)
        CLEANUP_OLDER_THAN="${1#--older-than=}"
        if [ -z "${CLEANUP_OLDER_THAN}" ]; then
          die_prereq "--older-than= には 0 以上の整数が必要です。"
        fi
        shift
        ;;
      --base-url)
        if [ "$#" -lt 2 ] || [ -z "${2}" ]; then
          die_prereq "--base-url には URL の指定が必要です。"
        fi
        if [ -n "${BASE_URL}" ]; then
          die_prereq "--base-url は複数回指定できません。"
        fi
        BASE_URL="$2"
        shift 2
        ;;
      --base-url=*)
        local val="${1#--base-url=}"
        if [ -z "${val}" ]; then
          die_prereq "--base-url= には URL の指定が必要です。"
        fi
        if [ -n "${BASE_URL}" ]; then
          die_prereq "--base-url は複数回指定できません。"
        fi
        BASE_URL="${val}"
        shift
        ;;
      --wait-attempts)
        if [ "$#" -lt 2 ] || [ -z "${2}" ]; then
          die_prereq "--wait-attempts には 1 以上の整数が必要です。"
        fi
        WAIT_ATTEMPTS="$2"
        shift 2
        ;;
      --wait-attempts=*)
        WAIT_ATTEMPTS="${1#--wait-attempts=}"
        if [ -z "${WAIT_ATTEMPTS}" ]; then
          die_prereq "--wait-attempts= には 1 以上の整数が必要です。"
        fi
        shift
        ;;
      --wait-interval)
        if [ "$#" -lt 2 ] || [ -z "${2}" ]; then
          die_prereq "--wait-interval には 0 以上の整数が必要です。"
        fi
        WAIT_INTERVAL="$2"
        shift 2
        ;;
      --wait-interval=*)
        WAIT_INTERVAL="${1#--wait-interval=}"
        if [ -z "${WAIT_INTERVAL}" ]; then
          die_prereq "--wait-interval= には 0 以上の整数が必要です。"
        fi
        shift
        ;;
      -*)
        die_prereq "未知のオプションです: $1"
        ;;
      *)
        if [ -n "${PR_NUMBER}" ]; then
          die_prereq "位置引数は 1 つ（<PR番号>）のみ指定できます: $1"
        fi
        PR_NUMBER="$1"
        shift
        ;;
    esac
  done

  if ! [[ "${CLEANUP_OLDER_THAN}" =~ ^[0-9]+$ ]]; then
    die_prereq "--older-than は 0 以上の整数で指定してください: ${CLEANUP_OLDER_THAN}"
  fi
  CLEANUP_OLDER_THAN="$((10#${CLEANUP_OLDER_THAN}))"

  if [ "${DO_CLEANUP}" -eq 1 ]; then
    if [ -n "${PR_NUMBER}" ] || [ -n "${BASE_URL}" ]; then
      die_prereq "--cleanup は <PR番号> や --base-url と同時に指定できません。"
    fi
    return 0
  fi

  if [ "${CLEANUP_OLDER_THAN}" -gt 0 ]; then
    die_prereq "--older-than は --cleanup と組み合わせて指定してください。"
  fi

  if [ -n "${PR_NUMBER}" ] && [ -n "${BASE_URL}" ]; then
    die_prereq "<PR番号> と --base-url は同時に指定できません。"
  fi

  if [ -z "${PR_NUMBER}" ] && [ -z "${BASE_URL}" ]; then
    usage >&2
    die_prereq "<PR番号> または --base-url のいずれかを指定してください。"
  fi

  if [ -n "${PR_NUMBER}" ]; then
    if ! [[ "${PR_NUMBER}" =~ ^[0-9]+$ ]]; then
      die_prereq "PR番号は 0 以上の整数で指定してください: ${PR_NUMBER}"
    fi
    BASE_URL="https://pechka-pr-${PR_NUMBER}.wpcapp.net"
  else
    if ! [[ "${BASE_URL}" =~ ^https?://.+ ]]; then
      die_prereq "--base-url は http:// または https:// で始まる有効な URL を指定してください: ${BASE_URL}"
    fi
    while [[ "${BASE_URL}" == */ ]]; do
      BASE_URL="${BASE_URL%/}"
    done
  fi

  if ! [[ "${WAIT_ATTEMPTS}" =~ ^[0-9]+$ ]] || [ "$((10#${WAIT_ATTEMPTS}))" -lt 1 ]; then
    die_prereq "--wait-attempts は 1 以上の整数で指定してください: ${WAIT_ATTEMPTS}"
  fi
  WAIT_ATTEMPTS="$((10#${WAIT_ATTEMPTS}))"

  if ! [[ "${WAIT_INTERVAL}" =~ ^[0-9]+$ ]]; then
    die_prereq "--wait-interval は 0 以上の整数で指定してください: ${WAIT_INTERVAL}"
  fi
  WAIT_INTERVAL="$((10#${WAIT_INTERVAL}))"
}

wait_for_preview() {
  local i=1
  local code=""
  local last_code="000"

  echo "Preview 起動待機を開始します: ${BASE_URL}/api/v1/contents?limit=1 (最大 ${WAIT_ATTEMPTS} 回, 間隔 ${WAIT_INTERVAL} 秒)"
  while [ "${i}" -le "${WAIT_ATTEMPTS}" ]; do
    code=$(curl -sS -o /dev/null -w "%{http_code}" --max-time 15 "${BASE_URL}/api/v1/contents?limit=1" || true)
    code="${code:-000}"
    last_code="${code}"
    echo "attempt ${i}/${WAIT_ATTEMPTS}: HTTP ${code}"
    if [ "${code}" = "200" ]; then
      return 0
    fi
    if [ "${i}" -lt "${WAIT_ATTEMPTS}" ] && [ "${WAIT_INTERVAL}" -gt 0 ]; then
      sleep "${WAIT_INTERVAL}"
    fi
    i=$((i + 1))
  done

  die_prereq "Preview 環境が起動待機内に HTTP 200 を返しませんでした（試行回数: ${WAIT_ATTEMPTS}, 最終 HTTP ステータス: ${last_code}, URL: ${BASE_URL}）。判定不能として終了します。"
}

run_playwright_gate() {
  local pw_run_id="$$-$(date +%s)"
  local pw_out_dir="${TMP_BASE}/pechka-preview-results-${pw_run_id}"
  local pw_report_dir="${TMP_BASE}/pechka-preview-report-${pw_run_id}"

  mkdir -p "${pw_out_dir}" "${pw_report_dir}" || die_prereq "成果物ディレクトリの作成に失敗しました。"

  local pw_exit=0
  if [ -d "frontend/node_modules/@playwright/test" ] && [ -x "frontend/node_modules/.bin/playwright" ]; then
    echo "既存の frontend/node_modules/@playwright/test を使用して Playwright E2E を実行します。"
    set +e
    PREVIEW_BASE_URL="${BASE_URL}" \
    CHROMIUM_PATH="${CHROMIUM_PATH}" \
    PLAYWRIGHT_OUTPUT_DIR="${pw_out_dir}" \
    PLAYWRIGHT_HTML_OUTPUT_DIR="${pw_report_dir}" \
      ./frontend/node_modules/.bin/playwright test --config=frontend/playwright.preview.config.ts
    pw_exit=$?
    set -e
  else
    command -v node >/dev/null 2>&1 || {
      rm -rf "${pw_out_dir}" "${pw_report_dir}"
      die_prereq "node コマンドが見つかりません。"
    }
    command -v npm >/dev/null 2>&1 || {
      rm -rf "${pw_out_dir}" "${pw_report_dir}"
      die_prereq "npm コマンドが見つかりません。"
    }

    local pw_ver=""
    pw_ver=$(node -e '
      const lock = require("./frontend/package-lock.json");
      const pkg = lock.packages && lock.packages["node_modules/@playwright/test"];
      if (!pkg || !pkg.version) process.exit(1);
      console.log(pkg.version);
    ' 2>/dev/null) || {
      rm -rf "${pw_out_dir}" "${pw_report_dir}"
      die_prereq "frontend/package-lock.json から @playwright/test のバージョンを取得できませんでした。"
    }

    echo "作業ツリー非汚染モード: 一時領域へ @playwright/test@${pw_ver} を導入して Playwright E2E を実行します。"
    local tmp_pw=""
    tmp_pw=$(mktemp -d "${TMP_BASE}/pechka-pw-XXXXXX") || {
      rm -rf "${pw_out_dir}" "${pw_report_dir}"
      die_prereq "一時パッケージディレクトリの作成に失敗しました。"
    }

    set +e
    (
      trap 'rm -rf "${tmp_pw}"' EXIT
      if ! PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --prefix "${tmp_pw}" --cache "${tmp_pw}/.npm-cache" --no-save "@playwright/test@${pw_ver}" >/dev/null; then
        echo "エラー: @playwright/test@${pw_ver} の一時インストールに失敗しました。" >&2
        exit 102
      fi

      NODE_PATH="${tmp_pw}/node_modules" \
      PREVIEW_BASE_URL="${BASE_URL}" \
      CHROMIUM_PATH="${CHROMIUM_PATH}" \
      PLAYWRIGHT_OUTPUT_DIR="${pw_out_dir}" \
      PLAYWRIGHT_HTML_OUTPUT_DIR="${pw_report_dir}" \
        "${tmp_pw}/node_modules/.bin/playwright" test --config=frontend/playwright.preview.config.ts
    )
    pw_exit=$?
    set -e

    # サブシェル外の念押し削除
    rm -rf "${tmp_pw}"

    if [ "${pw_exit}" -eq 102 ]; then
      rm -rf "${pw_out_dir}" "${pw_report_dir}"
      exit 2
    fi
  fi

  if [ "${pw_exit}" -eq 0 ]; then
    rm -rf "${pw_out_dir}" "${pw_report_dir}"
    echo "E2E_STATUS=0"
    exit 0
  fi

  if [ "${pw_exit}" -eq 126 ] || [ "${pw_exit}" -eq 127 ]; then
    rm -rf "${pw_out_dir}" "${pw_report_dir}"
    die_prereq "Playwright コマンドの起動に失敗しました（終了コード: ${pw_exit}）。"
  fi

  echo "E2E_STATUS=1"
  echo "PW_OUT_DIR=${pw_out_dir}"
  echo "PW_REPORT_DIR=${pw_report_dir}"
  echo "後片付け: rm -rf \"${pw_out_dir}\" \"${pw_report_dir}\""
  exit 1
}

run_curl_fallback() {
  command -v python3 >/dev/null 2>&1 || die_prereq "curl フォールバックモードには python3 が必要です。"

  local curl_tmp_dir=""
  curl_tmp_dir=$(mktemp -d "${TMP_BASE}/pechka-gate-curl-XXXXXX") || die_prereq "curl 用一時ディレクトリの作成に失敗しました。"

  echo "chromium 未導入・未指定のため、curl フォールバックモードを実行します（ブラウザ E2E は未実施）。"

  local failed=0
  local fail_seq=0

  record_failure() {
    failed=$((failed + 1))
    echo "NG: $*" >&2
  }

  fetch_to_file() {
    local url="$1"
    local out_file="$2"
    shift 2
    local code
    code=$(curl -sS --max-time 30 "$@" -o "${out_file}" -w "%{http_code}" "${url}" || true)
    code="${code:-000}"
    printf '%s\n' "${code}"
  }

  check_page() {
    local path="$1"
    local expected_code="$2"
    local expected_text="$3"
    local safe_name
    safe_name=$(printf '%s' "${path}" | tr '/?&=:' '_____')
    local out_file="${curl_tmp_dir}/page_${safe_name}.html"
    local code
    code=$(fetch_to_file "${BASE_URL}${path}" "${out_file}")
    if [ "${code}" != "${expected_code}" ]; then
      record_failure "GET ${path} -> HTTP ${code} (期待: ${expected_code})"
      return
    fi
    if ! grep -qF -- "${expected_text}" "${out_file}"; then
      record_failure "GET ${path} -> HTTP ${code} だが期待文字列 '${expected_text}' が HTML に含まれません (${out_file})"
      return
    fi
    echo "OK: GET ${path} (HTTP ${code})"
  }

  check_api_json() {
    local path="$1"
    local expected_code="$2"
    local mode="$3" # array | any
    fail_seq=$((fail_seq + 1))
    local out_file="${curl_tmp_dir}/api_${fail_seq}.json"
    local code
    code=$(fetch_to_file "${BASE_URL}${path}" "${out_file}")
    if [ "${code}" != "${expected_code}" ]; then
      record_failure "GET ${path} -> HTTP ${code} (期待: ${expected_code})"
      return
    fi
    if ! python3 - "${out_file}" "${mode}" <<'PY'
import json
import sys

path, mode = sys.argv[1], sys.argv[2]
with open(path, "r", encoding="utf-8") as f:
    data = json.load(f)
if mode == "array" and not isinstance(data, list):
    sys.exit(1)
PY
    then
      record_failure "GET ${path} -> レスポンスが有効な JSON (${mode}) ではありません (${out_file})"
      return
    fi
    echo "OK: GET ${path} (HTTP ${code}, ${mode})"
  }

  check_admin_contents() {
    local path="/api/v1/admin/contents?limit=3"
    local out_file="${curl_tmp_dir}/admin_contents.json"
    local max_tries=1
    if [ "${WAIT_INTERVAL}" -gt 0 ]; then
      max_tries=5
    fi

    local attempt=1
    local status="fail"
    local detail=""
    while [ "${attempt}" -le "${max_tries}" ]; do
      local code
      code=$(fetch_to_file "${BASE_URL}${path}" "${out_file}")
      if [ "${code}" != "200" ]; then
        detail="GET ${path} -> HTTP ${code} (期待: 200)"
        break
      fi
      set +e
      detail=$(python3 - "${out_file}" <<'PY'
import json
import sys

with open(sys.argv[1], "r", encoding="utf-8") as f:
    data = json.load(f)

if not isinstance(data, dict):
    print("schema: レスポンスが JSON オブジェクトではありません")
    sys.exit(1)

required_keys = ("contents", "total", "limit", "next_cursor", "prev_cursor", "has_next", "has_prev")
missing = [k for k in required_keys if k not in data]
if missing:
    print(f"schema: 必須プロパティ欠落: {', '.join(missing)}")
    sys.exit(1)

def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)

def is_cursor(v):
    return v is None or isinstance(v, str)

if not isinstance(data["contents"], list):
    print("schema: contents が配列ではありません")
    sys.exit(1)
if not is_num(data["total"]) or not is_num(data["limit"]):
    print("schema: total または limit が数値ではありません")
    sys.exit(1)
if not is_cursor(data["next_cursor"]) or not is_cursor(data["prev_cursor"]):
    print("schema: next_cursor または prev_cursor が string/null ではありません")
    sys.exit(1)
if not isinstance(data["has_next"], bool) or not isinstance(data["has_prev"], bool):
    print("schema: has_next または has_prev が真偽値ではありません")
    sys.exit(1)

if data["total"] < 1 or len(data["contents"]) < 1:
    print(f"empty: total={data['total']} len(contents)={len(data['contents'])}")
    sys.exit(2)
PY
      )
      local py_rc=$?
      set -e

      if [ "${py_rc}" -eq 0 ]; then
        status="ok"
        break
      elif [ "${py_rc}" -eq 2 ] && [ "${attempt}" -lt "${max_tries}" ]; then
        echo "INFO: GET ${path} 同期ラグ待ち (${detail}) — 3 秒後に再試行 (${attempt}/${max_tries})"
        sleep 3
        attempt=$((attempt + 1))
        continue
      else
        detail="GET ${path} -> ${detail:-JSON 解析失敗} (${out_file})"
        break
      fi
    done

    if [ "${status}" = "ok" ]; then
      echo "OK: GET ${path} (HTTP 200, スキーマ・非空検証成功)"
    else
      record_failure "${detail}"
    fi
  }

  # 1. フロントエンドページ
  check_page "/" "200" "<title>pechka</title>"
  check_page "/admin" "200" "Admin — pechka"
  check_page "/contents/nope" "404" "<title>pechka</title>"

  # 2. API 契約
  check_api_json "/api/v1/contents?limit=3" "200" "array"
  check_api_json "/api/v1/search?q=a&limit=3" "200" "array"
  check_api_json "/api/v1/search" "400" "any"
  check_api_json "/api/v1/contents/does-not-exist" "404" "any"
  check_admin_contents

  # 3. メディア配信（HLS）
  find_media_sid_from_file() {
    local kind="$1" # public | admin
    local json_file="$2"
    local err_file="${curl_tmp_dir}/media_${kind}_err.log"
    local sid=""
    set +e
    sid=$(python3 - "${BASE_URL}" "${kind}" "${json_file}" <<'PY'
import json, sys, urllib.error, urllib.request

base_url, kind, path = sys.argv[1], sys.argv[2], sys.argv[3]
with open(path, "r", encoding="utf-8") as f:
    data = json.load(f)

if kind == "public":
    if not isinstance(data, list):
        print("GET /api/v1/contents?limit=100 -> レスポンスが JSON 配列ではありません", file=sys.stderr)
        sys.exit(1)
    items = data
else:
    if not isinstance(data, dict) or not isinstance(data.get("contents"), list):
        print("GET /api/v1/admin/contents?limit=100 -> レスポンスに contents 配列がありません", file=sys.stderr)
        sys.exit(1)
    items = data["contents"]

for item in items:
    if not isinstance(item, dict):
        continue
    if item.get("status") != "ready" or item.get("content_type") not in ("video", "vr360"):
        continue
    if kind == "admin" and item.get("archived_at"):
        continue
    sid = item.get("short_id")
    if not sid:
        continue
    url = f"{base_url}/api/v1/contents/{sid}/variants"
    try:
        with urllib.request.urlopen(url, timeout=15) as resp:
            if resp.status != 200:
                print(f"GET /api/v1/contents/{sid}/variants -> HTTP {resp.status}", file=sys.stderr)
                sys.exit(1)
            variants = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        print(f"GET /api/v1/contents/{sid}/variants -> HTTP {e.code}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"GET /api/v1/contents/{sid}/variants -> 通信または解析エラー: {e}", file=sys.stderr)
        sys.exit(1)
    if not isinstance(variants, list):
        print(f"GET /api/v1/contents/{sid}/variants -> レスポンスが JSON 配列ではありません", file=sys.stderr)
        sys.exit(1)
    if len(variants) > 0:
        print(sid)
        sys.exit(0)
PY
    2>"${err_file}")
    local rc=$?
    set -e
    if [ "${rc}" -ne 0 ]; then
      media_err=$(cat "${err_file}" 2>/dev/null || true)
      record_failure "${media_err:-${kind} コンテンツの variants 探索に失敗しました (${json_file})}"
      return 1
    fi
    printf '%s\n' "${sid}"
    return 0
  }

  local pub_all_file="${curl_tmp_dir}/public_contents_100.json"
  local admin_all_file="${curl_tmp_dir}/admin_contents_100.json"
  local pub_all_code
  local pub_all_ok=0
  pub_all_code=$(fetch_to_file "${BASE_URL}/api/v1/contents?limit=100" "${pub_all_file}")

  local media_sid=""
  local media_err=""
  if [ "${pub_all_code}" != "200" ]; then
    record_failure "GET /api/v1/contents?limit=100 -> HTTP ${pub_all_code} (期待: 200)"
  else
    if media_sid=$(find_media_sid_from_file "public" "${pub_all_file}"); then
      pub_all_ok=1
    fi
  fi

  if [ -z "${media_sid}" ] && [ -z "${media_err}" ]; then
    local admin_all_code
    admin_all_code=$(fetch_to_file "${BASE_URL}/api/v1/admin/contents?limit=100" "${admin_all_file}")
    if [ "${admin_all_code}" != "200" ]; then
      record_failure "GET /api/v1/admin/contents?limit=100 -> HTTP ${admin_all_code} (期待: 200)"
    else
      media_sid=$(find_media_sid_from_file "admin" "${admin_all_file}" || true)
    fi
  fi

  if [ -n "${media_sid}" ]; then
    local master_path="/resources/hls/${media_sid}/master.m3u8"
    local master_file="${curl_tmp_dir}/hls_master.m3u8"
    local master_code
    master_code=$(fetch_to_file "${BASE_URL}${master_path}" "${master_file}")
    if [ "${master_code}" != "200" ]; then
      record_failure "GET ${master_path} -> HTTP ${master_code} (期待: 200)"
    elif ! python3 - "${master_file}" <<'PY'
import sys
with open(sys.argv[1], "r", encoding="utf-8", errors="replace") as f:
    text = f.read()
sys.exit(0 if text.lstrip().startswith("#EXTM3U") else 1)
PY
    then
      record_failure "GET ${master_path} -> 先頭が #EXTM3U ではありません (${master_file})"
    else
      echo "OK: GET ${master_path} (HTTP 200, #EXTM3U)"
      local variant_rel
      variant_rel=$(python3 - "${master_file}" "${master_path}" <<'PY' || true
import sys
m3u8_file, base_path = sys.argv[1], sys.argv[2]
with open(m3u8_file, "r", encoding="utf-8", errors="replace") as f:
    for line in f:
        s = line.strip()
        if s and not s.startswith("#"):
            if s.startswith("/"):
                print(s)
            else:
                base_dir = base_path.rsplit("/", 1)[0] + "/"
                print(base_dir + s)
            break
PY
      )
      if [ -z "${variant_rel}" ]; then
        record_failure "GET ${master_path} -> バリアントプレイリストエントリが見つかりません (${master_file})"
      else
        local variant_file="${curl_tmp_dir}/hls_variant.m3u8"
        local variant_code
        variant_code=$(fetch_to_file "${BASE_URL}${variant_rel}" "${variant_file}")
        if [ "${variant_code}" != "200" ]; then
          record_failure "GET ${variant_rel} -> HTTP ${variant_code} (期待: 200)"
        else
          echo "OK: GET ${variant_rel} (HTTP 200)"
          local seg_rel
          seg_rel=$(python3 - "${variant_file}" "${variant_rel}" <<'PY' || true
import sys
m3u8_file, base_path = sys.argv[1], sys.argv[2]
with open(m3u8_file, "r", encoding="utf-8", errors="replace") as f:
    for line in f:
        s = line.strip()
        if s and not s.startswith("#"):
            if s.startswith("/"):
                print(s)
            else:
                base_dir = base_path.rsplit("/", 1)[0] + "/"
                print(base_dir + s)
            break
PY
          )
          if [ -z "${seg_rel}" ]; then
            record_failure "GET ${variant_rel} -> セグメントエントリが見つかりません (${variant_file})"
          else
            local seg_file="${curl_tmp_dir}/hls_segment.bin"
            local seg_code
            seg_code=$(fetch_to_file "${BASE_URL}${seg_rel}" "${seg_file}" -H "Range: bytes=0-1023")
            if [ "${seg_code}" != "200" ] && [ "${seg_code}" != "206" ]; then
              record_failure "GET ${seg_rel} (Range: bytes=0-1023) -> HTTP ${seg_code} (期待: 200 または 206)"
            else
              echo "OK: GET ${seg_rel} (Range -> HTTP ${seg_code})"
            fi
          fi
        fi
      fi
    fi
  elif [ -z "${media_err}" ]; then
    echo "INFO: ready な動画/vr360 コンテンツ（バリアントあり）が見つからないため、HLS 配信の正常系検証は未確認です。"
  fi

  local missing_hls_file="${curl_tmp_dir}/hls_missing.txt"
  local missing_hls_code
  missing_hls_code=$(fetch_to_file "${BASE_URL}/resources/hls/nope/master.m3u8" "${missing_hls_file}")
  if [ "${missing_hls_code}" != "404" ]; then
    record_failure "GET /resources/hls/nope/master.m3u8 -> HTTP ${missing_hls_code} (期待: 404)"
  else
    echo "OK: GET /resources/hls/nope/master.m3u8 (HTTP 404)"
  fi

  # 4. 公開コンテンツ詳細（一覧に ready があるとき）
  local pub_sid=""
  if [ "${pub_all_ok}" -eq 1 ]; then
    pub_sid=$(python3 - "${pub_all_file}" <<'PY' || true
import json, sys
with open(sys.argv[1], "r", encoding="utf-8") as f:
    items = json.load(f)
if isinstance(items, list):
    for item in items:
        if isinstance(item, dict) and item.get("status") == "ready" and item.get("short_id"):
            print(item["short_id"])
            break
PY
    )
  fi

  if [ -n "${pub_sid}" ]; then
    local detail_file="${curl_tmp_dir}/content_detail.json"
    local detail_code
    detail_code=$(fetch_to_file "${BASE_URL}/api/v1/contents/${pub_sid}" "${detail_file}")
    local thumb_key=""
    if [ "${detail_code}" != "200" ]; then
      record_failure "GET /api/v1/contents/${pub_sid} -> HTTP ${detail_code} (期待: 200)"
    else
      if thumb_key=$(python3 - "${detail_file}" <<'PY'
import json, sys
with open(sys.argv[1], "r", encoding="utf-8") as f:
    data = json.load(f)
if not isinstance(data, dict):
    sys.exit(1)
print((data.get("thumbnail_key") or "").strip())
PY
      ); then
        echo "OK: GET /api/v1/contents/${pub_sid} (HTTP 200, JSON)"
      else
        record_failure "GET /api/v1/contents/${pub_sid} -> 有効な JSON オブジェクトではありません (${detail_file})"
        thumb_key=""
      fi
    fi

    check_api_json "/api/v1/contents/${pub_sid}/variants" "200" "any"
    check_page "/contents/${pub_sid}" "200" "<title>"

    if [ -n "${thumb_key}" ]; then
      thumb_key="${thumb_key#/}"
      thumb_key="${thumb_key#thumbnails/}"
      local thumb_path="/thumbnails/${thumb_key}"
      local thumb_file="${curl_tmp_dir}/thumbnail.bin"
      local thumb_meta
      thumb_meta=$(curl -sS --max-time 30 -o "${thumb_file}" -w "%{http_code}\t%{content_type}" "${BASE_URL}${thumb_path}" || true)
      local thumb_code="${thumb_meta%%$'\t'*}"
      local thumb_ct="${thumb_meta#*$'\t'}"
      thumb_code="${thumb_code:-000}"
      if [ "${thumb_code}" != "200" ]; then
        record_failure "GET ${thumb_path} -> HTTP ${thumb_code} (期待: 200)"
      elif [[ "${thumb_ct,,}" != image/* ]]; then
        record_failure "GET ${thumb_path} -> Content-Type が image/* ではありません (${thumb_ct})"
      else
        echo "OK: GET ${thumb_path} (HTTP 200, Content-Type: ${thumb_ct})"
      fi
    fi
  elif [ "${pub_all_ok}" -eq 1 ]; then
    echo "INFO: 公開一覧に ready コンテンツが存在しないため、公開詳細・サムネイルの検証は未確認です。"
  fi

  if [ "${failed}" -eq 0 ]; then
    rm -rf "${curl_tmp_dir}"
    echo "CURL_FALLBACK_STATUS=0 (注記: chromium 未導入・未指定のためブラウザ E2E は未実施)"
    exit 0
  fi

  echo "CURL_FALLBACK_STATUS=1"
  echo "CURL_TMP_DIR=${curl_tmp_dir}"
  echo "失敗項目数: ${failed}"
  echo "後片付け: rm -rf \"${curl_tmp_dir}\""
  exit 1
}

main() {
  parse_args "$@"

  if [ "${DO_CLEANUP}" -eq 1 ]; then
    cleanup_tmp_artifacts
    exit 0
  fi

  command -v curl >/dev/null 2>&1 || die_prereq "curl コマンドが見つかりません。"

  wait_for_preview

  if [ -z "${CHROMIUM_PATH+set}" ]; then
    CHROMIUM_PATH="$(command -v chromium || command -v chromium-browser || true)"
  fi

  if [ -n "${CHROMIUM_PATH}" ]; then
    if [ ! -x "${CHROMIUM_PATH}" ] || [ -d "${CHROMIUM_PATH}" ]; then
      die_prereq "CHROMIUM_PATH が実行可能ファイルではありません: ${CHROMIUM_PATH}"
    fi
    echo "CHROMIUM_PATH=${CHROMIUM_PATH}"
    run_playwright_gate
  else
    echo "CHROMIUM_PATH=未設定/未検出"
    run_curl_fallback
  fi
}

main "$@"
