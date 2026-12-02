export const SCHEDULED_REPLY_EVENT = 'rabiroute/assistant-schedule-reply'
export const SCHEDULED_REPLY_KEY = 'dsBotAssistantScheduleReply'

/** The Rabi Agent Hooks marker carries the text and the exact turn it belongs to. */
export function scheduledReply(event) {
  if (event?.type !== SCHEDULED_REPLY_EVENT || !Number.isSafeInteger(event.seq)) return undefined
  const { turn, text } = event.data ?? {}
  if (!Number.isSafeInteger(turn) || turn < 0 || typeof text !== 'string' || text.trim() === '') return undefined
  return { turn, seq: event.seq, text: text.trim() }
}

/** Pending or aborted turns cannot publish a fallback chat bubble. */
export function settledScheduleReply(location) {
  const reply = location.data?.get(SCHEDULED_REPLY_KEY)
  const reason = location.end?.data?.reason?.kind
  return reply && reason !== undefined && reason !== 'aborted' && reply.turn === location.turn ? reply : undefined
}
