import { activityTime, orderConversations } from '../shared/conversation-order.js'
import { currentPart } from './text.js'

const pinSlot = item => Number.isSafeInteger(item.pinOrder) && item.pinOrder >= 0 ? item.pinOrder : Number.MAX_SAFE_INTEGER

export function orderedTeamEntries(roster, updatedAtOf, restoreWebPins = false) {
  const entries = [
    ...(roster.bots ?? []).filter(bot => bot.id !== roster.mainBotId || (restoreWebPins && bot.pinned)).map(item => ({ kind: 'bot', item })),
    ...(roster.rooms ?? []).map(item => ({ kind: 'room', item })),
    ...(roster.agents ?? []).map(item => ({ kind: 'agent', item })),
  ]
  const ordered = orderConversations(entries, ({ kind, item }) => {
    if (kind !== 'agent') {
      const savedAt = kind === 'bot' ? roster.botTails?.[item.id]?.lastAt : item.lastAt
      return Math.max(activityTime(updatedAtOf(currentPart(item))), activityTime(savedAt))
    }
    const ids = Array.isArray(item.sessions) ? item.sessions : []
    return ids.reduce((latest, id) => Math.max(latest, activityTime(updatedAtOf(id))), 0)
  }, restoreWebPins ? undefined : { sections: roster.sections })
  if (restoreWebPins) ordered.sort((a, b) => a.item.pinned && b.item.pinned
    ? pinSlot(a.item) - pinSlot(b.item) || activityTime(b.item.pinnedAt) - activityTime(a.item.pinnedAt)
    : 0)
  return ordered
}
