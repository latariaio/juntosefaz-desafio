import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())

test.each([
  ['o valor de exemplo', 'troque-por-um-segredo'],
  ['um segredo curto', 'abc123'],
])('não sobe com %s no WEBHOOK_SECRET', async (_caso, secret) => {
  vi.stubEnv('WEBHOOK_SECRET', secret)
  vi.resetModules()

  await expect(import('./env.js')).rejects.toThrow(/WEBHOOK_SECRET/)
})
