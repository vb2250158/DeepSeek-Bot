import { SCHEDULED_REPLY_EVENT, SCHEDULED_REPLY_KEY, scheduledReply } from '../shared/scheduled-reply.js'

export const scheduledReplyDefinition = {
  kind: SCHEDULED_REPLY_KEY,
  target: 'chat',
  match: {
    [SCHEDULED_REPLY_EVENT]: event => {
      const reply = scheduledReply(event)
      return reply ? { id: String(reply.turn), role: 'start' } : null
    },
  },
  start: (_context, match) => scheduledReply(match.event),
  buildLocationData: ({ start, state }, scope) => {
    const location = start?.location
    if (scope !== 'turn' || !state || (location?.kind !== 'turn' && location?.kind !== 'step') || location.turn.turn !== state.turn) return null
    return { kind: 'turn', turn: state.turn, key: SCHEDULED_REPLY_KEY, value: state }
  },
  buildViewNode: () => null,
}
