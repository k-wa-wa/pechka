package shared

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"slices"
	"strings"
	"time"
)

var defaultTokenRetryDelays = []time.Duration{
	50 * time.Millisecond,
	100 * time.Millisecond,
	200 * time.Millisecond,
	400 * time.Millisecond,
}

type OpenAIClient struct {
	apiKey      string
	apiKeyFile  string
	baseURL     string
	model       string
	client      *http.Client
	retryDelays []time.Duration
}

func NewOpenAIClient() *OpenAIClient {
	apiKeyFile := strings.TrimSpace(os.Getenv("OPENAI_API_KEY_FILE"))
	apiKey := strings.TrimSpace(os.Getenv("OPENAI_API_KEY"))
	baseURL := os.Getenv("OPENAI_BASE_URL")
	if baseURL == "" {
		baseURL = "https://api.openai.com/v1"
	}
	model := os.Getenv("OPENAI_MODEL")
	if model == "" {
		model = "gpt-4o-mini"
	}

	return &OpenAIClient{
		apiKey:      apiKey,
		apiKeyFile:  apiKeyFile,
		baseURL:     strings.TrimRight(baseURL, "/"),
		model:       model,
		client:      NewHTTPClientWithTimeout(15 * time.Minute),
		retryDelays: slices.Clone(defaultTokenRetryDelays),
	}
}

// IsConfigured は認証情報（OPENAI_API_KEY_FILE または OPENAI_API_KEY）が設定されているかを返す。
func (c *OpenAIClient) IsConfigured() bool {
	return c.apiKeyFile != "" || c.apiKey != ""
}

func (c *OpenAIClient) endpointURL() string {
	return c.baseURL + "/chat/completions"
}

func (c *OpenAIClient) resolveAPIKey(ctx context.Context) (string, error) {
	if c.apiKeyFile != "" {
		return readJWTFile(ctx, c.apiKeyFile, c.retryDelays)
	}
	if c.apiKey != "" {
		return c.apiKey, nil
	}
	return "", fmt.Errorf("OPENAI_API_KEY_FILE or OPENAI_API_KEY is not configured")
}

func readJWTFile(ctx context.Context, path string, retryDelays []time.Duration) (string, error) {
	var lastErr error
	attempts := len(retryDelays) + 1
	for i := 0; i < attempts; i++ {
		token, err := readValidJWT(path)
		if err == nil {
			return token, nil
		}
		lastErr = err
		if i < len(retryDelays) {
			timer := time.NewTimer(retryDelays[i])
			select {
			case <-ctx.Done():
				timer.Stop()
				return "", ctx.Err()
			case <-timer.C:
			}
		}
	}
	return "", fmt.Errorf("failed to read valid JWT from OPENAI_API_KEY_FILE (%s): %w", path, lastErr)
}

func readValidJWT(path string) (string, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	token := strings.TrimSpace(string(raw))
	if !isValidJWT(token) {
		return "", fmt.Errorf("token is empty or not a valid 3-part JWT")
	}
	return token, nil
}

func isValidJWT(token string) bool {
	if token == "" || strings.ContainsAny(token, " \t\r\n") {
		return false
	}
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return false
	}
	for _, p := range parts {
		if p == "" {
			return false
		}
	}
	return true
}

type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type ChatCompletionRequest struct {
	Model       string        `json:"model"`
	Messages    []ChatMessage `json:"messages"`
	Temperature float64       `json:"temperature"`
	Stream      bool          `json:"stream"`
}

type ChatCompletionChunk struct {
	Choices []struct {
		Delta struct {
			Content string `json:"content"`
		} `json:"delta"`
	} `json:"choices"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error,omitempty"`
}

// Complete は OpenAI 互換 API へプロンプトを送信し、ストリーミング応答を結合して返す。
// OPENAI_API_KEY_FILE が指定されている場合は呼び出しごとに最新の JWT-SVID を読み直す。
func (c *OpenAIClient) Complete(ctx context.Context, prompt string) (string, error) {
	token, err := c.resolveAPIKey(ctx)
	if err != nil {
		return "", err
	}

	reqBody := ChatCompletionRequest{
		Model: c.model,
		Messages: []ChatMessage{
			{Role: "user", Content: prompt},
		},
		Temperature: 0.2,
		Stream:      true,
	}

	data, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("failed to marshal request: %w", err)
	}

	targetURL := c.endpointURL()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, targetURL, bytes.NewReader(data))
	if err != nil {
		return "", fmt.Errorf("failed to create request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	res, err := c.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("openai HTTP request to %s failed: %w", targetURL, err)
	}
	defer res.Body.Close()

	if res.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(res.Body)
		return "", fmt.Errorf("openai API returned status %d: %s", res.StatusCode, string(body))
	}

	scanner := bufio.NewScanner(res.Body)
	buf := make([]byte, 64*1024)
	scanner.Buffer(buf, 1024*1024)

	var sb strings.Builder
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, ":") {
			continue
		}
		if !strings.HasPrefix(line, "data: ") {
			continue
		}
		dataStr := strings.TrimPrefix(line, "data: ")
		if dataStr == "[DONE]" {
			break
		}

		var chunk ChatCompletionChunk
		if err := json.Unmarshal([]byte(dataStr), &chunk); err != nil {
			continue
		}
		if chunk.Error != nil {
			return "", fmt.Errorf("openai API streaming error: %s", chunk.Error.Message)
		}
		if len(chunk.Choices) > 0 {
			sb.WriteString(chunk.Choices[0].Delta.Content)
		}
	}

	if err := scanner.Err(); err != nil {
		return "", fmt.Errorf("error reading stream: %w", err)
	}

	result := sb.String()
	if result == "" {
		return "", fmt.Errorf("openai API returned empty content")
	}

	return result, nil
}
