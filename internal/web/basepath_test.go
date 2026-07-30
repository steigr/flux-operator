// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

package web

import (
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	. "github.com/onsi/gomega"
)

func TestBasePathMiddleware(t *testing.T) {
	// Test handler that echoes the path it was called with.
	testHandler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(r.URL.RequestURI()))
	})

	for _, tt := range []struct {
		name             string
		basePath         string
		requestURI       string
		expectStatus     int
		expectBody       string
		expectedLocation string
	}{
		{
			name:         "no base path serves the request unchanged",
			basePath:     "",
			requestURI:   "/api/v1/report",
			expectStatus: http.StatusOK,
			expectBody:   "/api/v1/report",
		},
		{
			name:         "strips the base path from the API requests",
			basePath:     "/flux",
			requestURI:   "/flux/api/v1/report?kind=Kustomization",
			expectStatus: http.StatusOK,
			expectBody:   "/api/v1/report?kind=Kustomization",
		},
		{
			name:         "strips the base path from the asset requests",
			basePath:     "/flux",
			requestURI:   "/flux/assets/index.js",
			expectStatus: http.StatusOK,
			expectBody:   "/assets/index.js",
		},
		{
			name:         "serves the root of the base path",
			basePath:     "/flux",
			requestURI:   "/flux/",
			expectStatus: http.StatusOK,
			expectBody:   "/",
		},
		{
			name:         "strips a multi segment base path",
			basePath:     "/ops/flux",
			requestURI:   "/ops/flux/resources",
			expectStatus: http.StatusOK,
			expectBody:   "/resources",
		},
		{
			name:             "redirects the bare base path to its trailing slash form",
			basePath:         "/flux",
			requestURI:       "/flux",
			expectStatus:     http.StatusPermanentRedirect,
			expectedLocation: "/flux/",
		},
		{
			name:             "keeps the query when redirecting the bare base path",
			basePath:         "/flux",
			requestURI:       "/flux?kind=HelmRelease",
			expectStatus:     http.StatusPermanentRedirect,
			expectedLocation: "/flux/?kind=HelmRelease",
		},
		{
			name:         "rejects requests outside the base path",
			basePath:     "/flux",
			requestURI:   "/api/v1/report",
			expectStatus: http.StatusNotFound,
		},
		{
			name:         "rejects requests that only share a prefix with the base path",
			basePath:     "/flux",
			requestURI:   "/fluxes/resources",
			expectStatus: http.StatusNotFound,
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			g := NewWithT(t)

			req := httptest.NewRequest(http.MethodGet, tt.requestURI, nil)
			rec := httptest.NewRecorder()
			BasePathMiddleware(tt.basePath, testHandler).ServeHTTP(rec, req)

			g.Expect(rec.Code).To(Equal(tt.expectStatus))
			if tt.expectBody != "" {
				g.Expect(rec.Body.String()).To(Equal(tt.expectBody))
			}
			if tt.expectedLocation != "" {
				g.Expect(rec.Header().Get("Location")).To(Equal(tt.expectedLocation))
			}
		})
	}
}

func TestBasePathMiddleware_NoBasePathKeepsHandler(t *testing.T) {
	g := NewWithT(t)

	handler := http.NotFoundHandler()
	wrapped := BasePathMiddleware("", handler)
	g.Expect(reflect.ValueOf(wrapped).Pointer()).To(Equal(reflect.ValueOf(handler).Pointer()))
}
