package cmd

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRunCompose_NotConfigured(t *testing.T) {
	dir := t.TempDir()
	inPath := filepath.Join(dir, "enriched.json")
	outPath := filepath.Join(dir, "script.json")

	cands := []Candidate{{Title: "Topic 1", URL: "https://example.com/1", Publisher: "pub", Content: "body"}}
	raw, _ := json.Marshal(cands)
	if err := os.WriteFile(inPath, raw, 0o600); err != nil {
		t.Fatalf("failed to write input: %v", err)
	}

	t.Setenv("OPENAI_API_KEY_FILE", "")
	t.Setenv("OPENAI_API_KEY", "")

	err := RunCompose(context.Background(), []string{"-input", inPath, "-output", outPath, "-prompt", ""})
	if err == nil {
		t.Fatal("expected error when credentials are not configured")
	}
	if !strings.Contains(err.Error(), "OPENAI_API_KEY_FILE") {
		t.Errorf("unexpected error: %v", err)
	}
}

func TestRunCompose_WithTokenFile(t *testing.T) {
	dir := t.TempDir()
	tokenPath := filepath.Join(dir, "litellm.jwt")
	if err := os.WriteFile(tokenPath, []byte("hdr.pay.sig"), 0o600); err != nil {
		t.Fatalf("failed to write token file: %v", err)
	}

	inPath := filepath.Join(dir, "enriched.json")
	outPath := filepath.Join(dir, "script.json")
	cands := []Candidate{{Title: "Topic 1", URL: "https://example.com/1", PrimaryURL: "https://example.com/1", Publisher: "pub", Content: "body"}}
	raw, _ := json.Marshal(cands)
	if err := os.WriteFile(inPath, raw, 0o600); err != nil {
		t.Fatalf("failed to write input: %v", err)
	}

	scriptJSON := `{"digest_date":"2026-12-06","title":"Test","sections":[{"seq":1,"slide":{"layout":"title","title":"Title"},"narration":[{"text":"Intro.","focus":null}]},{"seq":2,"slide":{"layout":"bullets","title":"Topic","items":["Point 1"]},"narration":[{"text":"Body.","focus":0}],"sources":[{"title":"Topic 1","url":"https://example.com/1","publisher":"pub"}]}]}`

	var gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		w.Header().Set("Content-Type", "text/event-stream")
		_, _ = fmt.Fprintf(w, "data: {\"choices\":[{\"delta\":{\"content\":%q}}]}\n\ndata: [DONE]\n\n", scriptJSON)
	}))
	defer srv.Close()

	t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
	t.Setenv("OPENAI_API_KEY", "")
	t.Setenv("OPENAI_BASE_URL", srv.URL)

	err := RunCompose(context.Background(), []string{"-input", inPath, "-output", outPath, "-prompt", ""})
	if err != nil {
		t.Fatalf("RunCompose failed: %v", err)
	}
	if gotAuth != "Bearer hdr.pay.sig" {
		t.Errorf("Authorization = %q, want %q", gotAuth, "Bearer hdr.pay.sig")
	}
	if _, err := os.Stat(outPath); err != nil {
		t.Errorf("expected script output file at %s: %v", outPath, err)
	}
}
