// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

import { describe, it, expect } from 'vitest'
import { parseSemver, compareSemver, isOutdatedVersion } from './semver'

describe('semver utilities', () => {
  describe('parseSemver', () => {
    it('parses a plain version', () => {
      expect(parseSemver('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3, prerelease: [] })
    })

    it('parses a version with a leading v', () => {
      expect(parseSemver('v1.2.3')).toEqual({ major: 1, minor: 2, patch: 3, prerelease: [] })
    })

    it('parses a version with a prerelease', () => {
      expect(parseSemver('0.58.0-rc1')).toEqual({ major: 0, minor: 58, patch: 0, prerelease: ['rc1'] })
    })

    it('parses a version with build metadata and drops it', () => {
      expect(parseSemver('0.58.0+extension')).toEqual({ major: 0, minor: 58, patch: 0, prerelease: [] })
    })

    it('parses a version with both prerelease and build metadata', () => {
      expect(parseSemver('0.58.0-rc1+build.5')).toEqual({ major: 0, minor: 58, patch: 0, prerelease: ['rc1'] })
    })

    it('parses a multi-hyphen dev prerelease as a single identifier', () => {
      expect(parseSemver('0.0.0-web-base-path-beadebc-1786446223')).toEqual({
        major: 0,
        minor: 0,
        patch: 0,
        prerelease: ['web-base-path-beadebc-1786446223']
      })
    })

    it('returns null for a non-semver string', () => {
      expect(parseSemver('not-a-version')).toBeNull()
    })

    it('returns null for non-string input', () => {
      expect(parseSemver(undefined)).toBeNull()
      expect(parseSemver(null)).toBeNull()
    })
  })

  describe('compareSemver', () => {
    it('orders by major, minor, then patch', () => {
      expect(compareSemver('2.0.0', '1.9.9')).toBe(1)
      expect(compareSemver('1.2.0', '1.10.0')).toBe(-1)
      expect(compareSemver('1.2.3', '1.2.4')).toBe(-1)
      expect(compareSemver('1.2.3', '1.2.3')).toBe(0)
    })

    it('ignores build metadata entirely', () => {
      expect(compareSemver('0.58.0+extension', '0.58.0')).toBe(0)
      expect(compareSemver('0.58.0+web-base-path-beadebc-123', '0.58.0+other-build')).toBe(0)
    })

    it('treats a prerelease as lower precedence than the release', () => {
      expect(compareSemver('0.58.0-rc1', '0.58.0')).toBe(-1)
      expect(compareSemver('0.58.0', '0.58.0-rc1')).toBe(1)
    })

    it('treats a prerelease as lower precedence even with build metadata attached', () => {
      expect(compareSemver('0.58.0-rc1+build.5', '0.58.0+other')).toBe(-1)
    })

    it('compares prerelease identifiers numerically when both are numeric', () => {
      expect(compareSemver('1.0.0-2', '1.0.0-10')).toBe(-1)
    })

    it('compares prerelease identifiers lexically when alphanumeric', () => {
      expect(compareSemver('1.0.0-alpha', '1.0.0-beta')).toBe(-1)
    })

    it('gives numeric prerelease identifiers lower precedence than alphanumeric ones', () => {
      expect(compareSemver('1.0.0-1', '1.0.0-alpha')).toBe(-1)
    })

    it('gives a longer prerelease identifier list higher precedence when the prefix matches', () => {
      expect(compareSemver('1.0.0-alpha', '1.0.0-alpha.1')).toBe(-1)
    })

    it('returns null when either version is not parseable', () => {
      expect(compareSemver('not-a-version', '1.0.0')).toBeNull()
      expect(compareSemver('1.0.0', 'not-a-version')).toBeNull()
    })
  })

  describe('isOutdatedVersion', () => {
    it('is false when current equals latest', () => {
      expect(isOutdatedVersion('0.58.0', '0.58.0')).toBe(false)
    })

    it('is false when current only differs from latest by build metadata', () => {
      expect(isOutdatedVersion('0.58.0+extension', '0.58.0')).toBe(false)
      expect(isOutdatedVersion('0.58.0+web-base-path-beadebc-1786446223', '0.58.0')).toBe(false)
    })

    it('is true when current is a prerelease of latest', () => {
      expect(isOutdatedVersion('0.58.0-rc1', '0.58.0')).toBe(true)
    })

    it('is true when current has a lower core version', () => {
      expect(isOutdatedVersion('0.37.0', '0.38.0')).toBe(true)
    })

    it('is false when current has a higher core version', () => {
      expect(isOutdatedVersion('0.39.0', '0.38.0')).toBe(false)
    })

    it('is false when either version cannot be parsed', () => {
      expect(isOutdatedVersion('not-a-version', '0.58.0')).toBe(false)
      expect(isOutdatedVersion('0.58.0', 'not-a-version')).toBe(false)
    })
  })
})
