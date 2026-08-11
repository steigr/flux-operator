// Copyright 2025 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

package web

import (
	"bytes"
	"fmt"
	"html"
	"html/template"
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// indexFile is the SPA entrypoint served for all client-side routes.
const indexFile = "index.html"

// SPAHandler serves the embedded single page application. Requests matching an
// embedded file are served from it, any other request falls back to index.html
// so that client-side routes are resolved by the application itself.
//
// The index.html served carries the URL path prefix the application runs under,
// both as an HTML <base> element, which makes the relative asset URLs produced
// by the frontend build resolve against the prefix at any route depth, and as
// the window.__BASE_PATH__ global, which the frontend router and API client
// read at runtime. This is what allows a single build to be served either at
// the root or behind an ingress subpath.
type SPAHandler struct {
	fs    fs.FS
	files http.Handler
	index []byte
}

// NewSPAHandler creates a handler serving the SPA embedded in the given
// filesystem under the given base path. The base path must be normalized,
// i.e. empty for the root path or without a trailing slash.
func NewSPAHandler(efs fs.FS, basePath string) (*SPAHandler, error) {
	dist, err := fs.Sub(efs, "dist")
	if err != nil {
		return nil, fmt.Errorf("failed to open the embedded SPA filesystem: %w", err)
	}

	index, err := fs.ReadFile(dist, indexFile)
	if err != nil {
		return nil, fmt.Errorf("failed to read the embedded SPA %s: %w", indexFile, err)
	}

	return &SPAHandler{
		fs:    dist,
		files: http.FileServer(http.FS(dist)),
		index: injectBasePath(index, basePath),
	}, nil
}

// ServeHTTP implements http.Handler for SPA routing.
func (h *SPAHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")

	if name != "" && name != indexFile {
		if info, err := fs.Stat(h.fs, name); err == nil && !info.IsDir() {
			h.files.ServeHTTP(w, r)
			return
		}
	}

	// The file does not exist, serve the SPA entrypoint so that the
	// application can resolve the path as a client-side route. The
	// cache control middleware keeps this response uncached, which
	// the injected base path relies on.
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write(h.index)
}

// injectBasePath adds the base path to the SPA entrypoint, as an HTML <base>
// element for the relative asset URLs and as a global for the frontend runtime.
func injectBasePath(index []byte, basePath string) []byte {
	const head = "<head>"

	i := bytes.Index(index, []byte(head))
	if i < 0 {
		return index
	}
	i += len(head)

	injected := fmt.Sprintf("\n    <base href=\"%s/\" />\n    <script>window.__BASE_PATH__ = \"%s\";</script>",
		html.EscapeString(basePath), template.JSEscapeString(basePath))

	out := make([]byte, 0, len(index)+len(injected))
	out = append(out, index[:i]...)
	out = append(out, injected...)
	out = append(out, index[i:]...)
	return out
}
