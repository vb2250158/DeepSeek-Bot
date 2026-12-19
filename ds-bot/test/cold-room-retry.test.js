import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createRuntime } from '../index.js'
import { fakeContext } from './fake-ctx.js'

test('cold room evidence retries stop after the bounded attempts while pending input remains queued', async t => {
  const home = mkdtempSync(join(tmpdir(), 'ds-bot-cold-retry-'))
  const ctx = fakeContext()
  const rt = createRuntime(ctx, { home, github: false, diagnosticsFile: false })
  t.after(async () => {
    await ctx.dispose?.()
    rt.coordDb?.close?.()
    rmSync(home, { recursive: true, force: true })
  })
  await rt.load()
  const room = {
    id: 'cold-room', name: 'Cold room', admin: 'chief', mode: 'admin', members: ['chief'],
    sessions: {}, seen: {}, seq: 0, log: [], sessionId: 'cold-session',
  }
  rt.state.bots = { chief: { id: 'chief', name: 'Chief', role: 'Admin', sessionId: 'chief-session' } }
  rt.state.rooms = { [room.id]: room }
  rt.roomOwners?.set?.(room.sessionId, room.id)
  rt.indexSessions?.()
  const agent = { id: room.sessionId, status: 'idle', session: { id: room.sessionId }, inbox: { nextStep: [], nextTurn: [] } }
  let evidenceReads = 0
  rt.readSessionEvidence = async () => {
    evidenceReads += 1
    return { status: 'error', error: new Error('cold room evidence aborted') }
  }
  t.mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => t.mock.timers.reset())

  await rt.recoverPendingRoomLedgerDispatches(room.id, agent)
  assert.equal(evidenceReads, 1)
  for (const delay of [200, 400, 800, 1_600, 3_000, 5_000, 10_000, 30_000]) {
    t.mock.timers.tick(delay)
    await new Promise(resolve => setImmediate(resolve))
  }
  const readsAtExhaustion = evidenceReads
  t.mock.timers.tick(30_000)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(evidenceReads, readsAtExhaustion)
  assert.equal(rt.roomOf(room.id), room)
})
