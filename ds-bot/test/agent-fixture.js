// Create the fixture through Core's context-owned Agent registry.
export async function createFixtureAgent(ctx, sessionId, agentOptions, meta) {
  const request = { sessionId, agentOptions, ...(meta === undefined ? {} : { meta }) }
  const { agent } = await ctx.agents.create(request)
  return agent
}
