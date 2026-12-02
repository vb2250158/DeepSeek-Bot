import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scheduledReplyDefinition } from '../src/client/scheduled-reply.js'
import { SCHEDULED_REPLY_EVENT, SCHEDULED_REPLY_KEY, settledScheduleReply } from '../src/shared/scheduled-reply.js'

test('a scheduled marker is scoped to its own turn and becomes visible only after a qualifying end', () => {
  const event = { type: SCHEDULED_REPLY_EVENT, seq: 22, data: { turn: 9, text: 'Scheduled reply' } }
  const match = scheduledReplyDefinition.match[SCHEDULED_REPLY_EVENT](event)
  assert.deepEqual(match, { id: '9', role: 'start' })
  const state = scheduledReplyDefinition.start(null, { event })
  const project = turn => scheduledReplyDefinition.buildLocationData({ start: { location: { kind: 'turn', turn: { turn } } }, state }, 'turn')
  assert.equal(project(8), null)
  assert.equal(project(9).key, SCHEDULED_REPLY_KEY)
  const location = { turn: 9, data: new Map([[SCHEDULED_REPLY_KEY, state]]) }
  assert.equal(settledScheduleReply(location), undefined)
  for (const reason of ['completed', 'error', 'aborted']) {
    const end = { data: { reason: { kind: reason } } }
    assert.deepEqual(settledScheduleReply({ ...location, end }), reason === 'aborted' ? undefined : state)
  }
  assert.equal(scheduledReplyDefinition.match[SCHEDULED_REPLY_EVENT]({ ...event, data: { turn: 9, text: ' ' } }), null)
})
