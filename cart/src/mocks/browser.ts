import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

let started: Promise<void> | null = null

export function ensureMockingStarted(): Promise<void> {
  if (!import.meta.env.DEV) return Promise.resolve()
  if (!started) {
    started = worker.start({ onUnhandledRequest: 'bypass' }).then(() => undefined)
  }
  return started
}
