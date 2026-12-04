#!/usr/bin/env python3
"""scripts/run-preview-gate.sh の単体テスト。"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import time
import unittest


REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPT_PATH = REPO_ROOT / "scripts" / "run-preview-gate.sh"


class MockPreviewServer:
    """127.0.0.1 エフェメラルポートで動作する Preview 環境モック HTTP サーバ。"""

    def __init__(self, mode: str = "ok") -> None:
        self.mode = mode
        self.requests: list[str] = []
        server_ref = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: object) -> None:  # noqa: A002
                return

            def do_GET(self) -> None:  # noqa: N802
                server_ref.requests.append(self.path)
                mode_now = server_ref.mode

                if mode_now == "503":
                    self._send_bytes(503, "application/json", b'{"error":"starting"}')
                    return

                if self.path == "/api/v1/contents?limit=1":
                    self._send_json(200, [{"short_id": "vid1", "status": "ready"}])
                    return

                if self.path == "/":
                    self._send_bytes(200, "text/html; charset=utf-8", b"<html><title>pechka</title></html>")
                    return

                if self.path == "/admin":
                    self._send_bytes(
                        200,
                        "text/html; charset=utf-8",
                        b"<html><title>Admin \xe2\x80\x94 pechka</title></html>",
                    )
                    return

                if self.path == "/contents/nope":
                    self._send_bytes(404, "text/html; charset=utf-8", b"<html><title>pechka</title></html>")
                    return

                if self.path == "/api/v1/contents?limit=3":
                    self._send_json(200, [{"short_id": "vid1", "status": "ready"}])
                    return

                if self.path == "/api/v1/contents?limit=100":
                    self._send_json(
                        200,
                        [
                            {
                                "short_id": "vid1",
                                "content_type": "video",
                                "status": "ready",
                                "thumbnail_key": "thumbnails/vid1.jpg",
                            }
                        ],
                    )
                    return

                if self.path == "/api/v1/search?q=a&limit=3":
                    self._send_json(200, [])
                    return

                if self.path == "/api/v1/search":
                    self._send_json(400, {"error": "q parameter is required"})
                    return

                if self.path == "/api/v1/contents/does-not-exist":
                    self._send_json(404, {"error": "not found"})
                    return

                if self.path == "/api/v1/admin/contents?limit=3":
                    if mode_now == "bad_admin":
                        # 必須プロパティ欠落 + 500 混在テスト用
                        self._send_json(200, {"contents": [], "total": 0})
                        return
                    self._send_json(
                        200,
                        {
                            "contents": [
                                {
                                    "id": "c1",
                                    "short_id": "vid1",
                                    "content_type": "video",
                                    "title": "Sample Video",
                                    "status": "ready",
                                }
                            ],
                            "total": 1,
                            "limit": 3,
                            "next_cursor": None,
                            "prev_cursor": None,
                            "has_next": False,
                            "has_prev": False,
                        },
                    )
                    return

                if self.path == "/api/v1/contents/vid1":
                    if mode_now == "bad_admin":
                        self._send_json(500, {"error": "internal error"})
                        return
                    self._send_json(
                        200,
                        {
                            "short_id": "vid1",
                            "content_type": "video",
                            "title": "Sample Video",
                            "status": "ready",
                            "thumbnail_key": "thumbnails/vid1.jpg",
                        },
                    )
                    return

                if self.path == "/api/v1/contents/vid1/variants":
                    if mode_now == "variants_500":
                        self._send_json(500, {"error": "variants internal error"})
                        return
                    self._send_json(200, [{"variant_type": "720p", "hls_key": "hls/vid1/720p.m3u8"}])
                    return

                if self.path == "/contents/vid1":
                    self._send_bytes(200, "text/html; charset=utf-8", b"<html><title>Sample Video</title></html>")
                    return

                if self.path == "/thumbnails/vid1.jpg":
                    self._send_bytes(200, "image/jpeg", b"jpegdata")
                    return

                if self.path == "/resources/hls/vid1/master.m3u8":
                    self._send_bytes(
                        200,
                        "application/vnd.apple.mpegurl",
                        b"#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000\n720p.m3u8\n",
                    )
                    return

                if self.path == "/resources/hls/vid1/720p.m3u8":
                    self._send_bytes(
                        200,
                        "application/vnd.apple.mpegurl",
                        b"#EXTM3U\n#EXTINF:4.0,\nseg0.ts\n",
                    )
                    return

                if self.path == "/resources/hls/vid1/seg0.ts":
                    if self.headers.get("Range") == "bytes=0-1023":
                        self._send_bytes(206, "video/mp2t", b"tsbytes")
                    else:
                        self._send_bytes(200, "video/mp2t", b"tsbytes")
                    return

                if self.path == "/resources/hls/nope/master.m3u8":
                    self._send_bytes(404, "text/plain", b"not found")
                    return

                self._send_bytes(404, "text/plain", b"unhandled path")

            def _send_json(self, status: int, payload: object) -> None:
                body = json.dumps(payload).encode("utf-8")
                self._send_bytes(status, "application/json", body)

            def _send_bytes(self, status: int, content_type: str, body: bytes) -> None:
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        self._httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True)

    @property
    def base_url(self) -> str:
        host, port = self._httpd.server_address
        return f"http://{host}:{port}"

    def __enter__(self) -> "MockPreviewServer":
        self._thread.start()
        return self

    def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
        self._httpd.shutdown()
        self._httpd.server_close()
        self._thread.join(timeout=5)


class RunPreviewGateTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = Path(tempfile.mkdtemp(prefix="pechka-test-gate-"))

    def tearDown(self) -> None:
        shutil.rmtree(self.tmpdir, ignore_errors=True)

    def _run_gate(
        self,
        args: list[str],
        extra_env: dict[str, str] | None = None,
        cwd: Path | None = None,
    ) -> subprocess.CompletedProcess[str]:
        env = os.environ.copy()
        env["TMPDIR"] = str(self.tmpdir)
        if extra_env:
            env.update(extra_env)
        return subprocess.run(
            [str(SCRIPT_PATH), *args],
            cwd=str(cwd or REPO_ROOT),
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )

    def _setup_fake_playwright_toolchain(self, npm_exit: int, pw_exit: int) -> tuple[Path, Path]:
        fake_bin = self.tmpdir / "fake-bin"
        fake_bin.mkdir(parents=True, exist_ok=True)
        fake_chromium = fake_bin / "chromium"
        fake_chromium.write_text("#!/usr/bin/env bash\nexit 0\n", encoding="utf-8")
        fake_chromium.chmod(0o755)

        fake_npm = fake_bin / "npm"
        fake_npm.write_text(
            f"""#!/usr/bin/env bash
set -euo pipefail
prefix=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --prefix)
      prefix="$2"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done
if [ "{npm_exit}" -ne 0 ]; then
  exit {npm_exit}
fi
mkdir -p "${{prefix}}/node_modules/.bin"
cat <<'PW' > "${{prefix}}/node_modules/.bin/playwright"
#!/usr/bin/env bash
exit {pw_exit}
PW
chmod 0755 "${{prefix}}/node_modules/.bin/playwright"
exit 0
""",
            encoding="utf-8",
        )
        fake_npm.chmod(0o755)
        return fake_bin, fake_chromium

    def test_bash_syntax(self) -> None:
        res = subprocess.run(["bash", "-n", str(SCRIPT_PATH)], text=True, capture_output=True, check=False)
        self.assertEqual(res.returncode, 0, res.stderr)

    def test_help_returns_zero(self) -> None:
        res = self._run_gate(["--help"])
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertIn("使い方:", res.stdout)
        self.assertIn("--base-url", res.stdout)
        self.assertIn("--cleanup", res.stdout)

    def test_invalid_arguments_return_exit_2(self) -> None:
        cases = [
            [],
            ["abc"],
            ["124", "--base-url", "https://example.com"],
            ["124", "125"],
            ["--base-url", "ftp://example.com"],
            ["--base-url=not-a-url"],
            ["--wait-attempts", "0", "124"],
            ["--wait-interval", "-1", "124"],
            ["--unknown-option", "124"],
        ]
        for args in cases:
            with self.subTest(args=args):
                res = self._run_gate(args)
                self.assertEqual(res.returncode, 2, f"args={args} stdout={res.stdout} stderr={res.stderr}")

    def test_invalid_chromium_path_returns_exit_2(self) -> None:
        with MockPreviewServer(mode="ok") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={"CHROMIUM_PATH": str(self.tmpdir / "no-such-chromium")},
            )
            self.assertEqual(res.returncode, 2, res.stderr)
            self.assertIn("実行可能ファイルではありません", res.stderr)

    def test_wait_timeout_503_returns_exit_2(self) -> None:
        with MockPreviewServer(mode="503") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "2", "--wait-interval", "0"],
                extra_env={"CHROMIUM_PATH": ""},
            )
            self.assertEqual(res.returncode, 2, res.stderr)
            self.assertIn("attempt 1/2: HTTP 503", res.stdout)
            self.assertIn("attempt 2/2: HTTP 503", res.stdout)
            self.assertIn("判定不能", res.stderr)

    def test_curl_fallback_success_cleans_up_tmp_dir(self) -> None:
        with MockPreviewServer(mode="ok") as srv:
            # リポジトリ外のカレントディレクトリから呼んでも動作することを確認
            res = self._run_gate(
                ["--base-url", f"{srv.base_url}/", "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={"CHROMIUM_PATH": ""},
                cwd=self.tmpdir,
            )
            self.assertEqual(res.returncode, 0, f"stdout={res.stdout}\nstderr={res.stderr}")
            self.assertIn("CURL_FALLBACK_STATUS=0", res.stdout)
            self.assertIn("ブラウザ E2E は未実施", res.stdout)
            remaining = list(self.tmpdir.glob("pechka-gate-curl-*"))
            self.assertEqual(remaining, [])

    def test_curl_fallback_failure_keeps_evidence_dir_and_returns_exit_1(self) -> None:
        with MockPreviewServer(mode="bad_admin") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={"CHROMIUM_PATH": ""},
            )
            self.assertEqual(res.returncode, 1, f"stdout={res.stdout}\nstderr={res.stderr}")
            self.assertIn("CURL_FALLBACK_STATUS=1", res.stdout)
            self.assertIn("CURL_TMP_DIR=", res.stdout)
            remaining = list(self.tmpdir.glob("pechka-gate-curl-*"))
            self.assertEqual(len(remaining), 1)
            self.assertIn(str(remaining[0]), res.stdout)

    def test_cleanup_removes_stale_directories(self) -> None:
        targets = [
            self.tmpdir / "pechka-preview-results-123",
            self.tmpdir / "pechka-preview-report-123",
            self.tmpdir / "pechka-gate-curl-abc",
            self.tmpdir / "pechka-pw-xyz",
        ]
        unrelated = self.tmpdir / "keep-this-dir"
        for d in [*targets, unrelated]:
            d.mkdir()
            (d / "dummy.txt").write_text("x", encoding="utf-8")

        res = self._run_gate(["--cleanup"])
        self.assertEqual(res.returncode, 0, res.stderr)
        for d in targets:
            self.assertFalse(d.exists(), f"{d} should be deleted")
        self.assertTrue(unrelated.exists())

    def test_cleanup_older_than_respects_mtime(self) -> None:
        old_dir = self.tmpdir / "pechka-preview-results-old"
        fresh_dir = self.tmpdir / "pechka-preview-results-fresh"
        old_dir.mkdir()
        fresh_dir.mkdir()
        old_ts = time.time() - (70 * 60)
        os.utime(old_dir, (old_ts, old_ts))

        res = self._run_gate(["--cleanup", "--older-than", "60"])
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertFalse(old_dir.exists())
        self.assertTrue(fresh_dir.exists())

    def test_curl_fallback_variants_500_is_not_hidden(self) -> None:
        with MockPreviewServer(mode="variants_500") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={"CHROMIUM_PATH": ""},
            )
            self.assertEqual(res.returncode, 1, f"stdout={res.stdout}\nstderr={res.stderr}")
            self.assertIn("CURL_FALLBACK_STATUS=1", res.stdout)
            self.assertIn("/variants -> HTTP 500", res.stderr)

    def test_playwright_success_cleans_up_tmp_pw_and_artifacts(self) -> None:
        fake_bin, fake_chromium = self._setup_fake_playwright_toolchain(npm_exit=0, pw_exit=0)
        with MockPreviewServer(mode="ok") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={
                    "CHROMIUM_PATH": str(fake_chromium),
                    "PATH": f"{fake_bin}:{os.environ['PATH']}",
                },
            )
            self.assertEqual(res.returncode, 0, f"stdout={res.stdout}\nstderr={res.stderr}")
            self.assertIn("E2E_STATUS=0", res.stdout)
            self.assertEqual(list(self.tmpdir.glob("pechka-pw-*")), [])
            self.assertEqual(list(self.tmpdir.glob("pechka-preview-results-*")), [])
            self.assertEqual(list(self.tmpdir.glob("pechka-preview-report-*")), [])

    def test_playwright_failure_keeps_evidence_and_deletes_tmp_pw(self) -> None:
        fake_bin, fake_chromium = self._setup_fake_playwright_toolchain(npm_exit=0, pw_exit=1)
        with MockPreviewServer(mode="ok") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={
                    "CHROMIUM_PATH": str(fake_chromium),
                    "PATH": f"{fake_bin}:{os.environ['PATH']}",
                },
            )
            self.assertEqual(res.returncode, 1, f"stdout={res.stdout}\nstderr={res.stderr}")
            self.assertIn("E2E_STATUS=1", res.stdout)
            self.assertEqual(list(self.tmpdir.glob("pechka-pw-*")), [])
            results = list(self.tmpdir.glob("pechka-preview-results-*"))
            reports = list(self.tmpdir.glob("pechka-preview-report-*"))
            self.assertEqual(len(results), 1)
            self.assertEqual(len(reports), 1)
            self.assertIn(f"PW_OUT_DIR={results[0]}", res.stdout)
            self.assertIn(f"PW_REPORT_DIR={reports[0]}", res.stdout)

    def test_playwright_npm_install_failure_returns_exit_2_and_cleans_up(self) -> None:
        fake_bin, fake_chromium = self._setup_fake_playwright_toolchain(npm_exit=1, pw_exit=0)
        with MockPreviewServer(mode="ok") as srv:
            res = self._run_gate(
                ["--base-url", srv.base_url, "--wait-attempts", "1", "--wait-interval", "0"],
                extra_env={
                    "CHROMIUM_PATH": str(fake_chromium),
                    "PATH": f"{fake_bin}:{os.environ['PATH']}",
                },
            )
            self.assertEqual(res.returncode, 2, f"stdout={res.stdout}\nstderr={res.stderr}")
            self.assertEqual(list(self.tmpdir.glob("pechka-pw-*")), [])
            self.assertEqual(list(self.tmpdir.glob("pechka-preview-results-*")), [])
            self.assertEqual(list(self.tmpdir.glob("pechka-preview-report-*")), [])

    def test_playwright_command_126_127_returns_exit_2_and_cleans_up(self) -> None:
        for pw_exit in (126, 127):
            with self.subTest(pw_exit=pw_exit):
                fake_bin, fake_chromium = self._setup_fake_playwright_toolchain(
                    npm_exit=0, pw_exit=pw_exit
                )
                with MockPreviewServer(mode="ok") as srv:
                    res = self._run_gate(
                        [
                            "--base-url",
                            srv.base_url,
                            "--wait-attempts",
                            "1",
                            "--wait-interval",
                            "0",
                        ],
                        extra_env={
                            "CHROMIUM_PATH": str(fake_chromium),
                            "PATH": f"{fake_bin}:{os.environ['PATH']}",
                        },
                    )
                    self.assertEqual(res.returncode, 2, f"stdout={res.stdout}\nstderr={res.stderr}")
                    self.assertEqual(list(self.tmpdir.glob("pechka-pw-*")), [])
                    self.assertEqual(list(self.tmpdir.glob("pechka-preview-results-*")), [])
                    self.assertEqual(list(self.tmpdir.glob("pechka-preview-report-*")), [])


if __name__ == "__main__":
    unittest.main()
