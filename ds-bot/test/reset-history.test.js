import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RESET_HISTORY_NODE, resetHistoryDefinition } from '../src/client/reset-history.js'

const reset = { type: 'session/history-cleared', seq: 5, data: { startsConversation: true } }
const handoff = { type: 'user/message', seq: 12, data: { source: { kind: 'bot', handoff: true } } }
const location = { kind: 'session' }
const build = (...events) => resetHistoryDefinition.buildViewNode({
  key: 'archive-after-reset', id: RESET_HISTORY_NODE, matches: events.map(event => ({ event, location })),
})

test('a conversation reset provides one archive anchor at the loaded reset event', () => {
  assert.equal(resetHistoryDefinition.match(reset)?.role, 'start')
  assert.equal(resetHistoryDefinition.match({ ...reset, data: {} }), null)
  assert.equal(resetHistoryDefinition.match({ ...handoff, data: { source: { kind: 'user' } } }), null)
  assert.equal(build(reset).anchorSeq, reset.seq)
  assert.equal(build(), null)
})

test('an existing handoff owns the archive after that handoff is loaded', () => {
  assert.equal(resetHistoryDefinition.match(handoff)?.id, RESET_HISTORY_NODE)
  assert.equal(build(reset, handoff), null)
  assert.equal(build(handoff, { ...reset, seq: 20 })?.anchorSeq, 20)
})
