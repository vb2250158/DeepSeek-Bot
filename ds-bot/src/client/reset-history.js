export const RESET_HISTORY_NODE = 'ds-bot-reset-history'

/** Reconnect archived Bot parts when the current Session starts from a reset. */
export const resetHistoryDefinition = {
  kind: RESET_HISTORY_NODE,
  target: 'chat',
  match(event) {
    const reset = event.type === 'session/history-cleared' && event.data.startsConversation === true
    const handoff = event.type === 'user/message' && event.data.source?.kind === 'bot' && event.data.source.handoff === true
    return reset || handoff ? { id: RESET_HISTORY_NODE, role: 'start' } : null
  },
  start: () => null,
  update: () => null,
  buildViewNode(context) {
    const latest = context.matches.at(-1)
    if (latest?.event.type !== 'session/history-cleared') return null
    return { key: context.key, kind: RESET_HISTORY_NODE, id: context.id, target: 'chat', anchorSeq: latest.event.seq,
      location: latest.location, groupTree: 'turn', visibility: 'visible', data: {} }
  },
}
