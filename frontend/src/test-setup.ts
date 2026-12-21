import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Vitest globals are off, so Testing Library's automatic cleanup does not register.
afterEach(cleanup)

// Cold jsdom runs can be slow on CI and busy machines; the default 1s wait made first tests flaky.
configure({ asyncUtilTimeout: 4000 })
