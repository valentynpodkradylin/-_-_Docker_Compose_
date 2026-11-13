package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPing(t *testing.T) {
	router := setupRouter()
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/ping", nil))
	if response.Code != http.StatusOK || response.Body.String() != "pong" {
		t.Fatalf("GET /ping: status=%d body=%q", response.Code, response.Body.String())
	}
}

func TestCreateTaskRejectsMalformedJSON(t *testing.T) {
	router := setupRouter()
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/task", strings.NewReader("{")))
	if response.Code != http.StatusBadRequest {
		t.Fatalf("POST /task with malformed JSON: status=%d body=%q", response.Code, response.Body.String())
	}
}
