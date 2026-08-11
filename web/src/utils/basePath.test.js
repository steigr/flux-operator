// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { getBasePath, withBasePath, stripBasePath, installBasePath } from './basePath'

describe('basePath', () => {
  beforeEach(() => {
    delete window.__BASE_PATH__
    delete window.__BASE_PATH_INSTALLED__
  })

  describe('getBasePath', () => {
    it('returns an empty string when the base path is not injected', () => {
      expect(getBasePath()).toBe('')
    })

    it('returns the injected base path', () => {
      window.__BASE_PATH__ = '/flux'
      expect(getBasePath()).toBe('/flux')
    })

    it('drops trailing slashes', () => {
      window.__BASE_PATH__ = '/flux/'
      expect(getBasePath()).toBe('/flux')
    })

    it('treats the root path as no prefix', () => {
      window.__BASE_PATH__ = '/'
      expect(getBasePath()).toBe('')
    })

    it('ignores a non-string base path', () => {
      window.__BASE_PATH__ = 42
      expect(getBasePath()).toBe('')
    })
  })

  describe('withBasePath', () => {
    it('returns the path unchanged when there is no base path', () => {
      expect(withBasePath('/resources')).toBe('/resources')
    })

    it('prefixes application paths', () => {
      window.__BASE_PATH__ = '/flux'
      expect(withBasePath('/')).toBe('/flux/')
      expect(withBasePath('/resources')).toBe('/flux/resources')
      expect(withBasePath('/api/v1/report')).toBe('/flux/api/v1/report')
      expect(withBasePath('/resources?kind=Kustomization')).toBe('/flux/resources?kind=Kustomization')
    })

    it('is idempotent for paths that already carry the base path', () => {
      window.__BASE_PATH__ = '/flux'
      expect(withBasePath('/flux/resources')).toBe('/flux/resources')
      expect(withBasePath('/flux')).toBe('/flux')
      expect(withBasePath('/flux?kind=GitRepository')).toBe('/flux?kind=GitRepository')
    })

    it('prefixes paths that only share a prefix with the base path', () => {
      window.__BASE_PATH__ = '/flux'
      expect(withBasePath('/fluxes')).toBe('/flux/fluxes')
    })

    it('leaves absolute URLs and fragments alone', () => {
      window.__BASE_PATH__ = '/flux'
      expect(withBasePath('https://example.com/resources')).toBe('https://example.com/resources')
      expect(withBasePath('#inventory')).toBe('#inventory')
    })
  })

  describe('stripBasePath', () => {
    it('returns the path unchanged when there is no base path', () => {
      expect(stripBasePath('/resources')).toBe('/resources')
    })

    it('removes the base path', () => {
      window.__BASE_PATH__ = '/flux'
      expect(stripBasePath('/flux/resources')).toBe('/resources')
      expect(stripBasePath('/flux/resource/Kustomization/flux-system/flux')).toBe('/resource/Kustomization/flux-system/flux')
      expect(stripBasePath('/flux/resources?kind=Kustomization')).toBe('/resources?kind=Kustomization')
    })

    it('maps the base path itself to the root path', () => {
      window.__BASE_PATH__ = '/flux'
      expect(stripBasePath('/flux/')).toBe('/')
      expect(stripBasePath('/flux')).toBe('/')
    })

    it('leaves paths outside the base path alone', () => {
      window.__BASE_PATH__ = '/flux'
      expect(stripBasePath('/resources')).toBe('/resources')
      expect(stripBasePath('/fluxes')).toBe('/fluxes')
    })
  })

  describe('installBasePath', () => {
    let pushState
    let replaceState

    beforeEach(() => {
      pushState = window.history.pushState
      replaceState = window.history.replaceState
    })

    afterEach(() => {
      window.history.pushState = pushState
      window.history.replaceState = replaceState
    })

    it('does not patch the history when there is no base path', () => {
      installBasePath()
      expect(window.history.pushState).toBe(pushState)
      expect(window.history.replaceState).toBe(replaceState)
    })

    it('prefixes URLs pushed by the application', () => {
      window.__BASE_PATH__ = '/flux'
      const spy = vi.fn()
      window.history.pushState = spy
      installBasePath()

      window.history.pushState(null, '', '/resources')
      expect(spy).toHaveBeenCalledWith(null, '', '/flux/resources')
    })

    it('prefixes URLs replaced by the application', () => {
      window.__BASE_PATH__ = '/flux'
      const spy = vi.fn()
      window.history.replaceState = spy
      installBasePath()

      window.history.replaceState(null, '', '/resources?kind=HelmRelease')
      expect(spy).toHaveBeenCalledWith(null, '', '/flux/resources?kind=HelmRelease')
    })

    it('leaves URLs that already carry the base path alone', () => {
      window.__BASE_PATH__ = '/flux'
      const spy = vi.fn()
      window.history.replaceState = spy
      installBasePath()

      window.history.replaceState(null, '', '/flux/resources#inventory')
      expect(spy).toHaveBeenCalledWith(null, '', '/flux/resources#inventory')
    })

    it('patches the history only once', () => {
      window.__BASE_PATH__ = '/flux'
      const spy = vi.fn()
      window.history.pushState = spy
      installBasePath()
      const patched = window.history.pushState
      installBasePath()

      expect(window.history.pushState).toBe(patched)
      window.history.pushState(null, '', '/events')
      expect(spy).toHaveBeenCalledExactlyOnceWith(null, '', '/flux/events')
    })
  })
})
