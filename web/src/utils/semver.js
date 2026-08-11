// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

/**
 * Parses a semantic version string into its comparable parts.
 * Build metadata (the `+...` suffix) is intentionally dropped: per the
 * SemVer 2.0.0 spec it MUST be ignored when determining precedence.
 * @param {string} version
 * @returns {{major: number, minor: number, patch: number, prerelease: string[]}|null}
 */
export function parseSemver(version) {
  if (typeof version !== 'string') return null
  const match = SEMVER_RE.exec(version.trim())
  if (!match) return null
  const [, major, minor, patch, prerelease] = match
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: prerelease ? prerelease.split('.') : []
  }
}

/**
 * Compares two dot-separated prerelease identifiers per SemVer rules:
 * numeric identifiers are compared numerically and always have lower
 * precedence than alphanumeric identifiers, which are compared lexically.
 */
function compareIdentifiers(a, b) {
  const numA = /^\d+$/.test(a)
  const numB = /^\d+$/.test(b)
  if (numA && numB) return Math.sign(Number(a) - Number(b))
  if (numA) return -1
  if (numB) return 1
  if (a === b) return 0
  return a < b ? -1 : 1
}

/**
 * Compares two prerelease identifier lists per SemVer rules: a version
 * without a prerelease has higher precedence than one with a prerelease,
 * and otherwise identifiers are compared left to right.
 */
function comparePrerelease(a, b) {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const cmp = compareIdentifiers(a[i], b[i])
    if (cmp !== 0) return cmp
  }
  return Math.sign(a.length - b.length)
}

/**
 * Compares two semantic versions for precedence, per the SemVer 2.0.0 spec:
 * build metadata is ignored, and a prerelease version has lower precedence
 * than the same version without one.
 * @param {string} a
 * @param {string} b
 * @returns {number|null} -1 if a<b, 0 if equal, 1 if a>b, or null if either is not parseable
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return null
  if (pa.major !== pb.major) return Math.sign(pa.major - pb.major)
  if (pa.minor !== pb.minor) return Math.sign(pa.minor - pb.minor)
  if (pa.patch !== pb.patch) return Math.sign(pa.patch - pb.patch)
  return comparePrerelease(pa.prerelease, pb.prerelease)
}

/**
 * Reports whether `current` has lower SemVer precedence than `latest`,
 * ignoring build metadata. Returns false when either version cannot be
 * parsed, so non-standard version strings never trigger a false positive.
 * @param {string} current
 * @param {string} latest
 * @returns {boolean}
 */
export function isOutdatedVersion(current, latest) {
  const cmp = compareSemver(current, latest)
  return cmp !== null && cmp < 0
}
