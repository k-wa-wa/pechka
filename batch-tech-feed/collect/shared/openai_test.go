package shared

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func writeSSEContentResponse(w http.ResponseWriter, content string) {
	w.Header().Set("Content-Type", "text/event-stream")
	_, _ = fmt.Fprintf(w, "data: {\"choices\":[{\"delta\":{\"content\":%q}}]}\n\ndata: [DONE]\n\n", content)
}

func TestOpenAIClient_IsConfigured(t *testing.T) {
	tests := []struct {
		name       string
		apiKey     string
		apiKeyFile string
		want       bool
	}{
		{name: "none configured", want: false},
		{name: "whitespace only", apiKey: "  ", apiKeyFile: "\t", want: false},
		{name: "static api key", apiKey: "sk-test", want: true},
		{name: "token file path", apiKeyFile: "/nonexistent/litellm.jwt", want: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("OPENAI_API_KEY", tt.apiKey)
			t.Setenv("OPENAI_API_KEY_FILE", tt.apiKeyFile)
			c := NewOpenAIClient()
			if got := c.IsConfigured(); got != tt.want {
				t.Errorf("IsConfigured() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestOpenAIClient_Complete_ReloadsTokenFilePerRequest(t *testing.T) {
	tokenPath := filepath.Join(t.TempDir(), "litellm.jwt")
	if err := os.WriteFile(tokenPath, []byte("header1.payload1.sig1\n"), 0o600); err != nil {
		t.Fatalf("failed to write initial token: %v", err)
	}

	var mu sync.Mutex
	var gotAuths []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		gotAuths = append(gotAuths, r.Header.Get("Authorization"))
		mu.Unlock()
		writeSSEContentResponse(w, "ok")
	}))
	defer srv.Close()

	t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
	t.Setenv("OPENAI_API_KEY", "static-key-should-not-be-used")
	t.Setenv("OPENAI_BASE_URL", srv.URL)
	t.Setenv("OPENAI_MODEL", "auto")

	client := NewOpenAIClient()
	res1, err := client.Complete(context.Background(), "prompt 1")
	if err != nil {
		t.Fatalf("first Complete failed: %v", err)
	}
	if res1 != "ok" {
		t.Fatalf("unexpected response 1: %q", res1)
	}

	if err := os.WriteFile(tokenPath, []byte("header2.payload2.sig2\n"), 0o600); err != nil {
		t.Fatalf("failed to update token: %v", err)
	}

	res2, err := client.Complete(context.Background(), "prompt 2")
	if err != nil {
		t.Fatalf("second Complete failed: %v", err)
	}
	if res2 != "ok" {
		t.Fatalf("unexpected response 2: %q", res2)
	}

	mu.Lock()
	defer mu.Unlock()
	if len(gotAuths) != 2 {
		t.Fatalf("expected 2 requests, got %d", len(gotAuths))
	}
	if gotAuths[0] != "Bearer header1.payload1.sig1" {
		t.Errorf("first Authorization = %q, want %q", gotAuths[0], "Bearer header1.payload1.sig1")
	}
	if gotAuths[1] != "Bearer header2.payload2.sig2" {
		t.Errorf("second Authorization = %q, want %q", gotAuths[1], "Bearer header2.payload2.sig2")
	}
}

func TestOpenAIClient_Complete_RetriesTransientInvalidOrMissingTokenFile(t *testing.T) {
	tests := []struct {
		name        string
		initialBody string
		createFile  bool
	}{
		{name: "missing file initially", createFile: false},
		{name: "empty file initially", createFile: true, initialBody: ""},
		{name: "incomplete jwt initially", createFile: true, initialBody: "only.two"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tokenPath := filepath.Join(t.TempDir(), "litellm.jwt")
			if tt.createFile {
				if err := os.WriteFile(tokenPath, []byte(tt.initialBody), 0o600); err != nil {
					t.Fatalf("failed to write initial token: %v", err)
				}
			}

			var gotAuth string
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				gotAuth = r.Header.Get("Authorization")
				writeSSEContentResponse(w, "recovered")
			}))
			defer srv.Close()

			t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
			t.Setenv("OPENAI_API_KEY", "")
			t.Setenv("OPENAI_BASE_URL", srv.URL)

			client := NewOpenAIClient()
			client.missingWaitMax = 300 * time.Millisecond
			client.missingPollPeriod = 20 * time.Millisecond
			client.retryDelays = []time.Duration{20 * time.Millisecond, 40 * time.Millisecond, 80 * time.Millisecond}

			errCh := make(chan error, 1)
			go func() {
				time.Sleep(35 * time.Millisecond)
				errCh <- os.WriteFile(tokenPath, []byte("hdr.pay.sig"), 0o600)
			}()

			res, err := client.Complete(context.Background(), "prompt")
			if writeErr := <-errCh; writeErr != nil {
				t.Fatalf("failed to write recovered token: %v", writeErr)
			}
			if err != nil {
				t.Fatalf("Complete failed after transient error: %v", err)
			}
			if res != "recovered" {
				t.Fatalf("unexpected response: %q", res)
			}
			if gotAuth != "Bearer hdr.pay.sig" {
				t.Errorf("Authorization = %q, want %q", gotAuth, "Bearer hdr.pay.sig")
			}
		})
	}
}

func TestOpenAIClient_Complete_FailsWhenTokenFileRemainsInvalidOrMissing(t *testing.T) {
	tests := []struct {
		name       string
		createFile bool
		body       string
	}{
		{name: "file missing", createFile: false},
		{name: "empty file", createFile: true, body: "   \n"},
		{name: "not 3 parts", createFile: true, body: "header.payload"},
		{name: "empty part", createFile: true, body: "header..sig"},
		{name: "whitespace inside jwt", createFile: true, body: "hdr.pay.sig extra"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tokenPath := filepath.Join(t.TempDir(), "litellm.jwt")
			if tt.createFile {
				if err := os.WriteFile(tokenPath, []byte(tt.body), 0o600); err != nil {
					t.Fatalf("failed to write token: %v", err)
				}
			}

			requests := 0
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				requests++
				writeSSEContentResponse(w, "unexpected")
			}))
			defer srv.Close()

			t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
			t.Setenv("OPENAI_API_KEY", "static-fallback-must-not-run")
			t.Setenv("OPENAI_BASE_URL", srv.URL)

			client := NewOpenAIClient()
			client.missingWaitMax = 5 * time.Millisecond
			client.missingPollPeriod = 2 * time.Millisecond
			client.retryDelays = []time.Duration{time.Millisecond, time.Millisecond}

			_, err := client.Complete(context.Background(), "prompt")
			if err == nil {
				t.Fatal("expected error for invalid/missing token file, got nil")
			}
			if !strings.Contains(err.Error(), "OPENAI_API_KEY_FILE") {
				t.Errorf("unexpected error message: %v", err)
			}
			if requests != 0 {
				t.Errorf("expected 0 HTTP requests on invalid token file, got %d", requests)
			}
		})
	}
}

func TestOpenAIClient_Complete_NotConfigured(t *testing.T) {
	t.Setenv("OPENAI_API_KEY_FILE", "")
	t.Setenv("OPENAI_API_KEY", "")

	client := NewOpenAIClient()
	_, err := client.Complete(context.Background(), "prompt")
	if err == nil {
		t.Fatal("expected error when neither OPENAI_API_KEY_FILE nor OPENAI_API_KEY is configured")
	}
	if !strings.Contains(err.Error(), "not configured") {
		t.Errorf("unexpected error message: %v", err)
	}
}

func TestOpenAIClient_Complete_StaticAPIKeyFallback(t *testing.T) {
	var gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		writeSSEContentResponse(w, "static-ok")
	}))
	defer srv.Close()

	t.Setenv("OPENAI_API_KEY_FILE", "")
	t.Setenv("OPENAI_API_KEY", "sk-local-test")
	t.Setenv("OPENAI_BASE_URL", srv.URL)

	client := NewOpenAIClient()
	res, err := client.Complete(context.Background(), "prompt")
	if err != nil {
		t.Fatalf("Complete failed: %v", err)
	}
	if res != "static-ok" {
		t.Fatalf("unexpected response: %q", res)
	}
	if gotAuth != "Bearer sk-local-test" {
		t.Errorf("Authorization = %q, want %q", gotAuth, "Bearer sk-local-test")
	}
}

func TestOpenAIClient_Complete_WaitsBeyondShortRetryWhenTokenFileMissing(t *testing.T) {
	tokenPath := filepath.Join(t.TempDir(), "litellm.jwt")

	var gotAuth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		writeSSEContentResponse(w, "appeared")
	}))
	defer srv.Close()

	t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
	t.Setenv("OPENAI_API_KEY", "")
	t.Setenv("OPENAI_BASE_URL", srv.URL)

	client := NewOpenAIClient()
	if client.missingWaitMax < 30*time.Second {
		t.Fatalf("default missingWaitMax = %v, want >= 30s", client.missingWaitMax)
	}
	client.missingWaitMax = 500 * time.Millisecond
	client.missingPollPeriod = 15 * time.Millisecond
	client.retryDelays = []time.Duration{5 * time.Millisecond}

	errCh := make(chan error, 1)
	go func() {
		// short retry (5ms) よりも十分に長い待機後に初回ファイルを生成する
		time.Sleep(80 * time.Millisecond)
		errCh <- os.WriteFile(tokenPath, []byte("hdr.pay.sig"), 0o600)
	}()

	res, err := client.Complete(context.Background(), "prompt")
	if writeErr := <-errCh; writeErr != nil {
		t.Fatalf("failed to write token file: %v", writeErr)
	}
	if err != nil {
		t.Fatalf("Complete failed while waiting for initial token file: %v", err)
	}
	if res != "appeared" {
		t.Fatalf("unexpected response: %q", res)
	}
	if gotAuth != "Bearer hdr.pay.sig" {
		t.Errorf("Authorization = %q, want %q", gotAuth, "Bearer hdr.pay.sig")
	}
}

func TestOpenAIClient_Complete_ContextCancelledDuringRetry(t *testing.T) {
	tests := []struct {
		name       string
		createFile bool
	}{
		{name: "while waiting for missing file", createFile: false},
		{name: "while retrying invalid file", createFile: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			tokenPath := filepath.Join(t.TempDir(), "token.jwt")
			if tt.createFile {
				if err := os.WriteFile(tokenPath, []byte("invalid"), 0o600); err != nil {
					t.Fatalf("failed to write invalid token file: %v", err)
				}
			}

			t.Setenv("OPENAI_API_KEY_FILE", tokenPath)
			t.Setenv("OPENAI_API_KEY", "")

			client := NewOpenAIClient()
			client.missingWaitMax = 5 * time.Second
			client.missingPollPeriod = 5 * time.Second
			client.retryDelays = []time.Duration{5 * time.Second}

			ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
			defer cancel()

			start := time.Now()
			_, err := client.Complete(ctx, "prompt")
			elapsed := time.Since(start)

			if !errors.Is(err, context.DeadlineExceeded) {
				t.Fatalf("err = %v, want errors.Is(..., context.DeadlineExceeded)", err)
			}
			if elapsed >= time.Second {
				t.Fatalf("Complete took %v, expected prompt cancellation (< 1s)", elapsed)
			}
		})
	}
}
