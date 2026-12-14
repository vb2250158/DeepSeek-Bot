import { Context } from '@deepseek-ai/cordis'
import { createUnpublishedSession, MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'

/** Build a real detached Session around this test's synthetic history. */
export async function fixtureSession(test, id, options = {}) {
  const ctx = new Context()
  test.after(() => ctx.fiber.dispose())
  await ctx.plugin(MemorySessionDataService)
  return createUnpublishedSession(ctx, { id, ...options })
}
