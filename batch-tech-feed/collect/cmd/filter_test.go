package cmd

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFilterCandidates_NotConfigured(t *testing.T) {
	t.Setenv("OPENAI_API_KEY_FILE", "")
	t.Setenv("OPENAI_API_KEY", "")

	_, err := filterCandidates(context.Background(), []Candidate{{Title: "Go", URL: "https://example.com"}}, 1)
	if err == nil {
		t.Fatal("expected error when credentials are not configured")
	}
	if !strings.Contains(err.Error(), "OPENAI_API_KEY_FILE") {
		t.Errorf("unexpected error: %v", err)
	}
}

func TestFilterCandidates_WithTokenFile(t *testing.T) {
	tokenPath := filepath.Join(t.TempDir(), "litellm.jwt")
	if err := os.WriteFile(tokenPath, []byte("hdr.pay.sig"), 0o600); err != nil {
		t.Fatalf("failed to write token file: %v", err)
	}

	var gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		w.Header().Set("Content-Type", "text/event-stream")
		payload := `{"selected_urls":["https://example.com/1"]}`
		_, _ = fmt.Fprintf(w, "data: {\"choices\":[{\"delta\":{\"content\":%q}}]}\n\ndata: [DONE]\n\n", payload)
	}))
	defer srv.Close()

	t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
	t.Setenv("OPENAI_API_KEY", "")
	t.Setenv("OPENAI_BASE_URL", srv.URL)

	cands := []Candidate{
		{Title: "First", URL: "https://example.com/1", Publisher: "pub"},
		{Title: "Second", URL: "https://example.com/2", Publisher: "pub"},
	}

	selected, err := filterCandidates(context.Background(), cands, 1)
	if err != nil {
		t.Fatalf("filterCandidates failed: %v", err)
	}
	if gotAuth != "Bearer hdr.pay.sig" {
		t.Errorf("Authorization = %q, want %q", gotAuth, "Bearer hdr.pay.sig")
	}
	if len(selected) != 1 || selected[0].URL != "https://example.com/1" {
		t.Errorf("unexpected selected candidates: %+v", selected)
	}
}
