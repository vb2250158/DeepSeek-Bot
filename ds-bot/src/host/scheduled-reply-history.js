import { scheduledReply } from '../shared/scheduled-reply.js'

/** Look up settlement for persisted markers, including replies appended after the end. */
export async function scheduleSettlements(events, scan) {
  const replies = events.map(scheduledReply).filter(Boolean)
  if (replies.length === 0) return new Map()
  const turns = new Set(replies.map(reply => reply.turn))
  const statuses = new Map()
  const observe = event => {
    const turn = event?.data?.turn
    if (!turns.has(turn) || statuses.has(turn) || event.type !== 'turn/end') return
    const reason = event.data.reason?.kind
    if (typeof reason === 'string') statuses.set(turn, reason === 'aborted' ? null : event.seq)
  }
  for (const event of events) observe(event)
  if (scan !== undefined && statuses.size < turns.size) {
    const checked = new Set(statuses.keys())
    let latestTurn = -1
    for await (const event of scan()) {
      observe(event)
      if (event.type === 'turn/start' && Number.isSafeInteger(event.data?.turn)) {
        const turn = event.data.turn
        if (turns.has(turn)) {
          if (turn < latestTurn && !statuses.has(turn)) statuses.set(turn, null)
          checked.add(turn)
        }
        latestTurn = Math.max(turn, latestTurn)
      }
      if (event.type === 'turn/end' && statuses.has(event.data?.turn)) checked.add(event.data.turn)
      if (checked.size === turns.size) break
    }
  }
  return statuses
}
