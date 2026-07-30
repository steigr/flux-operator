// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

package web

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"

	. "github.com/onsi/gomega"
)

// testSPAFS mimics the layout of the embedded frontend build.
var testSPAFS = fstest.MapFS{
	"dist/index.html": &fstest.MapFile{
		Data: []byte(`<!DOCTYPE html>
<html lang="en">
  <head>
    <title>Flux Status</title>
    <script type="module" crossorigin src="./assets/index.js"></script>
  </head>
  <body><div id="app"></div></body>
</html>
`),
	},
	"dist/assets/index.js": &fstest.MapFile{Data: []byte("console.log('app')")},
	"dist/favicon.svg":     &fstest.MapFile{Data: []byte("<svg></svg>")},
}

func TestSPAHandler(t *testing.T) {
	for _, tt := range []struct {
		name         string
		basePath     string
		path         string
		expectStatus int
		expectBody   string
		expectType   string
	}{
		{
			name:         "serves the embedded assets",
			path:         "/assets/index.js",
			expectStatus: http.StatusOK,
			expectBody:   "console.log('app')",
		},
		{
			name:         "serves the embedded public files",
			path:         "/favicon.svg",
			expectStatus: http.StatusOK,
			expectBody:   "<svg></svg>",
		},
		{
			name:         "serves the index for the root",
			path:         "/",
			expectStatus: http.StatusOK,
			expectBody:   `<base href="/" />`,
			expectType:   "text/html; charset=utf-8",
		},
		{
			name:         "serves the index for the client-side routes",
			path:         "/resource/Kustomization/flux-system/flux",
			expectStatus: http.StatusOK,
			expectBody:   `<div id="app"></div>`,
			expectType:   "text/html; charset=utf-8",
		},
		{
			name:         "injects the base path into the index",
			basePath:     "/flux",
			path:         "/resources",
			expectStatus: http.StatusOK,
			expectBody:   `<base href="/flux/" />`,
		},
		{
			name:         "does not serve directory listings",
			path:         "/assets/",
			expectStatus: http.StatusOK,
			expectBody:   `<div id="app"></div>`,
		},
	} {
		t.Run(tt.name, func(t *testing.T) {
			g := NewWithT(t)

			handler, err := NewSPAHandler(testSPAFS, tt.basePath)
			g.Expect(err).NotTo(HaveOccurred())

			req := httptest.NewRequest(http.MethodGet, tt.path, nil)
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)

			g.Expect(rec.Code).To(Equal(tt.expectStatus))
			g.Expect(rec.Body.String()).To(ContainSubstring(tt.expectBody))
			if tt.expectType != "" {
				g.Expect(rec.Header().Get("Content-Type")).To(Equal(tt.expectType))
			}
		})
	}
}

func TestSPAHandler_InjectsBasePathGlobal(t *testing.T) {
	g := NewWithT(t)

	handler, err := NewSPAHandler(testSPAFS, "/flux")
	g.Expect(err).NotTo(HaveOccurred())

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	body := rec.Body.String()
	g.Expect(body).To(ContainSubstring(`<base href="/flux/" />`))
	g.Expect(body).To(ContainSubstring(`<script>window.__BASE_PATH__ = "/flux";</script>`))
	// The relative asset URLs are left to resolve against the base element.
	g.Expect(body).To(ContainSubstring(`src="./assets/index.js"`))
}

func TestSPAHandler_MissingIndex(t *testing.T) {
	g := NewWithT(t)

	_, err := NewSPAHandler(fstest.MapFS{"dist/assets/index.js": &fstest.MapFile{}}, "")
	g.Expect(err).To(HaveOccurred())
	g.Expect(err.Error()).To(ContainSubstring("index.html"))
}
