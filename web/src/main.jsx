// Copyright 2025 Stefan Prodan.
// SPDX-License-Identifier: AGPL-3.0

import { render } from 'preact'
import { App } from './app'
import { installBasePath } from './utils/basePath'
import './index.css'

// Must run before the first render so that no navigation escapes the base path.
installBasePath()

render(<App />, document.getElementById('app'))
