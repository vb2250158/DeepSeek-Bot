import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { createLiveSession, MemorySessionDataService } from '@deepseek-ai/dsh-agent-loop-testkit'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import { installAssistantChat } from '../src/host/assistant-chat.js'

test('assistant chat awaits real Core projection registration and publishes the wire cutoff', async t => {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await ctx.plugin(SessionStore)
  await ctx.plugin(MemorySessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  const rt = { ctx: { get: key => ctx.get(key) } }
  installAssistantChat(rt)
  await rt.assistantChatReady
  const session = await createLiveSession(ctx, { id: 'assistant-chat-upgraded' })
  assert.deepEqual(await rt.loadAssistantChat(session.id, session), { since: null })
  const marker = session.append('rabiroute/assistant-mode', { version: 1 }, { ignorable: true })
  const upgraded = session.append('rabiroute/assistant-mode', { version: 2 }, { ignorable: true })
  assert.deepEqual(await rt.loadAssistantChat(session.id, session), { since: marker.seq, nativeSince: upgraded.seq })
  assert.deepEqual(ctx.sessionProjections.snapshot(session).values.dsBotAssistantChat, { since: marker.seq, nativeSince: upgraded.seq })
  const fresh = await createLiveSession(ctx, { id: 'assistant-chat-native' })
  const latest = fresh.append('rabiroute/assistant-mode', { version: 2 }, { ignorable: true })
  assert.deepEqual(await rt.loadAssistantChat(fresh.id, fresh), { since: latest.seq, nativeSince: latest.seq })
  fresh.append('rabiroute/assistant-native-reply', { turn: 1, step: 1 }, { ignorable: true })
  fresh.append('rabiroute/assistant-native-reply', { turn: 1, step: 3 }, { ignorable: true })
  assert.deepEqual(ctx.sessionProjections.stateOf(fresh, 'dsBotAssistantNativeReply'), { turn: 1, steps: [1, 3] })
  fresh.append('turn/end', { turn: 1, reason: { kind: 'completed' } })
  assert.equal(ctx.sessionProjections.stateOf(fresh, 'dsBotAssistantNativeReply'), null)
  assert.equal(ctx.sessionProjections.snapshot(fresh).values.dsBotAssistantNativeReply, undefined)
  assert.deepEqual(ctx.sessionProjections.snapshot(fresh).values.dsBotAssistantChat,
    { since: latest.seq, nativeSince: latest.seq, nativeTurns: [1] })
})
