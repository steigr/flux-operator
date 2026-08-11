// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

/**
 * URL path prefix the application is served under, e.g. '/flux' when the status
 * page is exposed behind an ingress subpath. The server injects it into
 * index.html at serve time, so the same build runs under any prefix.
 *
 * The prefix is confined to the boundary between the application and the
 * browser: every path inside the application (router routes, links, API
 * endpoints) stays root-relative, and is prefixed only on its way into the
 * address bar or into a request. See installBasePath() and BasePathProvider.
 *
 * @returns {string} The prefix without a trailing slash, empty for the root path
 */
export function getBasePath() {
  const basePath = typeof window === 'undefined' ? '' : window.__BASE_PATH__
  if (typeof basePath !== 'string') {
    return ''
  }
  return basePath.replace(/\/+$/, '')
}

/**
 * Adds the base path to an application path, unless it is already there.
 *
 * @param {string} path - Root-relative application path (e.g. '/resources')
 * @returns {string} The path as the browser must see it (e.g. '/flux/resources')
 */
export function withBasePath(path) {
  const basePath = getBasePath()
  if (!basePath || typeof path !== 'string' || !path.startsWith('/') || hasBasePath(path, basePath)) {
    return path
  }
  return basePath + path
}

/**
 * Removes the base path from a browser path, turning it into an application
 * path the router and the route definitions are written against.
 *
 * @param {string} path - Path as seen in the address bar (e.g. '/flux/resources')
 * @returns {string} Root-relative application path (e.g. '/resources')
 */
export function stripBasePath(path) {
  const basePath = getBasePath()
  if (!basePath || typeof path !== 'string' || !hasBasePath(path, basePath)) {
    return path
  }
  return path.slice(basePath.length) || '/'
}

/**
 * Checks whether a path already starts with the base path as a path segment,
 * so that prefixing and stripping stay idempotent.
 */
function hasBasePath(path, basePath) {
  if (!path.startsWith(basePath)) {
    return false
  }
  const next = path.charAt(basePath.length)
  return next === '' || next === '/' || next === '?' || next === '#'
}

/**
 * Patches the History API so that every URL pushed by the application is
 * prefixed with the base path. This is the single point where client-side
 * navigation reaches the address bar: the router pushes the root-relative
 * path of the link that was clicked, and the browser must show it under the
 * prefix. Paths that already carry the prefix (for instance because they were
 * derived from window.location) are left alone.
 *
 * Must be called before the application renders.
 */
export function installBasePath() {
  if (!getBasePath() || window.__BASE_PATH_INSTALLED__) {
    return
  }
  window.__BASE_PATH_INSTALLED__ = true

  for (const method of ['pushState', 'replaceState']) {
    const original = window.history[method].bind(window.history)
    window.history[method] = (state, title, url) => {
      original(state, title, url === undefined || url === null ? url : withBasePath(String(url)))
    }
  }
}
