// Copyright 2026 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'
import { LocationProvider, Router, Route, useLocation } from 'preact-iso'
import { BasePathProvider } from './app'
import { installBasePath } from './utils/basePath'

// End-to-end check of the base path boundary with the real router: routes and
// links stay root-relative while the address bar carries the prefix.
const BASE_PATH = '/flux'

function CurrentPath() {
  const location = useLocation()
  return <span data-testid="path">{location.path}</span>
}

function TestApp() {
  return (
    <LocationProvider>
      <BasePathProvider>
        <CurrentPath />
        <a href="/favorites">Favorites</a>
        <Router>
          <Route path="/" component={() => <div data-testid="page">cluster</div>} />
          <Route path="/resources" component={() => <div data-testid="page">resources</div>} />
          <Route path="/favorites" component={() => <div data-testid="page">favorites</div>} />
          <Route
            path="/resource/:kind/:namespace/:name"
            component={({ params }) => <div data-testid="page">resource {params.kind}/{params.namespace}/{params.name}</div>}
          />
          <Route default component={() => <div data-testid="page">not found</div>} />
        </Router>
      </BasePathProvider>
    </LocationProvider>
  )
}

describe('base path routing', () => {
  let pushState
  let replaceState

  beforeEach(() => {
    pushState = window.history.pushState
    replaceState = window.history.replaceState
    window.__BASE_PATH__ = BASE_PATH
    delete window.__BASE_PATH_INSTALLED__
    installBasePath()
  })

  afterEach(() => {
    window.history.pushState = pushState
    window.history.replaceState = replaceState
    delete window.__BASE_PATH__
    delete window.__BASE_PATH_INSTALLED__
    window.history.replaceState(null, '', '/')
  })

  it('resolves the base path root to the index route', async () => {
    window.history.replaceState(null, '', `${BASE_PATH}/`)
    render(<TestApp />)

    expect(screen.getByTestId('page')).toHaveTextContent('cluster')
    expect(screen.getByTestId('path')).toHaveTextContent('/')
  })

  it('resolves a deep link under the base path', async () => {
    window.history.replaceState(null, '', `${BASE_PATH}/resource/Kustomization/flux-system/flux`)
    render(<TestApp />)

    expect(screen.getByTestId('page')).toHaveTextContent('resource Kustomization/flux-system/flux')
    expect(screen.getByTestId('path')).toHaveTextContent('/resource/Kustomization/flux-system/flux')
  })

  it('keeps the base path in the address bar when navigating', async () => {
    window.history.replaceState(null, '', `${BASE_PATH}/`)
    render(<TestApp />)

    await userEvent.click(screen.getByText('Favorites'))

    await waitFor(() => {
      expect(screen.getByTestId('page')).toHaveTextContent('favorites')
    })
    // The router matched the application path, the browser shows the prefix.
    expect(screen.getByTestId('path')).toHaveTextContent('/favorites')
    expect(window.location.pathname).toBe(`${BASE_PATH}/favorites`)
  })

  it('resolves the route after a history navigation', async () => {
    window.history.replaceState(null, '', `${BASE_PATH}/resources`)
    render(<TestApp />)
    expect(screen.getByTestId('page')).toHaveTextContent('resources')

    // Simulate a back navigation to another route under the base path.
    window.history.replaceState(null, '', `${BASE_PATH}/favorites`)
    window.dispatchEvent(new window.PopStateEvent('popstate'))

    await waitFor(() => {
      expect(screen.getByTestId('page')).toHaveTextContent('favorites')
    })
    expect(screen.getByTestId('path')).toHaveTextContent('/favorites')
  })
})
