// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

package web

import (
	"net/http"
	"strings"
)

// BasePathMiddleware serves the application under the given URL path prefix.
// The prefix is stripped from the request before it reaches the next handler,
// so that the API routes, the SPA assets and the authentication endpoints stay
// mounted at the root regardless of where the application is exposed. Requests
// outside the prefix are rejected, and the bare prefix is redirected to its
// trailing slash form so that relative URLs in index.html resolve against it.
// An empty base path leaves the next handler untouched.
func BasePathMiddleware(basePath string, next http.Handler) http.Handler {
	if basePath == "" {
		return next
	}

	stripped := http.StripPrefix(basePath, next)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.URL.Path == basePath:
			target := basePath + "/"
			if r.URL.RawQuery != "" {
				target += "?" + r.URL.RawQuery
			}
			http.Redirect(w, r, target, http.StatusPermanentRedirect)
		case strings.HasPrefix(r.URL.Path, basePath+"/"):
			stripped.ServeHTTP(w, r)
		default:
			http.NotFound(w, r)
		}
	})
}
