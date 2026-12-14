import { useLayoutEffect } from 'react'
import { syncHostAncestors } from './chat-room.js'

const DIRECT = '[data-bt-speaker]'
const HOST = ':is([data-bt-flow-kind],[data-chat-flow-kind])'
const GROUP = '.bt-group-msg'
const ROW = '.bt-urow, .bt-umsg'
const BREAK = '.bt-event, .bt-think, .bt-time-sep, .bt-new-sep, .bt-part-line, .bt-q-inline, .bt-btw-card, .bt-learn-card, .bt-silent-run'
const HOST_BREAK = '[data-bt-flow-kind=user], [data-bt-flow-kind=command-input], [data-chat-flow-kind=user], [data-chat-flow-kind=steering], [data-chat-flow-kind=command-input], [data-chat-flow-kind=question-reply], [data-chat-flow-kind=turn-error], [data-chat-flow-kind=model-retry], [data-pending-steering]'

const sameSpeaker = (a, b) => a?.dataset.btSpeaker !== undefined && a.dataset.btSpeaker === b?.dataset.btSpeaker
const sameGroup = (a, b) => Boolean(a?.matches(GROUP) && b?.matches(GROUP) && a.dataset.botId && a.dataset.botId === b.dataset.botId)

/** Apply neighboring speaker seams to the mounted transcript, excluding empty tool rows. */
export function syncGroupChains(flow) {
  const rows = [...flow.querySelectorAll(DIRECT)]
  const hostRows = new Set(rows.map(row => row.closest(HOST)))
  const items = [...flow.querySelectorAll([DIRECT, GROUP, ROW, BREAK, HOST_BREAK].join(','))].filter(row => {
    if (row.closest('[hidden]')) return false
    if (row.dataset.chatFlowKind === 'model-retry' && !row.querySelector('details[data-active]')) return false
    if (row.dataset.btSpeaker !== undefined) return true
    return !hostRows.has(row) && !row.parentElement?.closest(DIRECT)
  })
  for (let index = 0; index < items.length; index += 1) {
    const row = items[index]
    const previous = items[index - 1]
    const next = items[index + 1]
    if (row.dataset.btSpeaker !== undefined) {
      row.toggleAttribute('data-seam-prev', sameSpeaker(row, previous))
      row.toggleAttribute('data-seam-next', sameSpeaker(row, next))
    } else if (row.matches(GROUP)) {
      const previousMatches = sameGroup(row, previous)
      const nextMatches = sameGroup(row, next)
      row.toggleAttribute('data-chain-prev', previousMatches)
      row.toggleAttribute('data-chain-next', nextMatches)
      const turn = row.closest('[data-bt-group-key],[data-chat-group-key]')
      turn?.toggleAttribute('data-bt-chain-prev', previousMatches)
      turn?.toggleAttribute('data-bt-chain-next', nextMatches)
    }
  }
}

const pendingFlows = new WeakSet()

function schedule(flow) {
  if (pendingFlows.has(flow)) return
  pendingFlows.add(flow)
  queueMicrotask(() => {
    pendingFlows.delete(flow)
    if (flow.isConnected) syncGroupChains(flow)
  })
}

/** Schedule one seam update per mounted flow when a row renders or unmounts. */
export function useMessageChains(ref) {
  useLayoutEffect(() => {
    const row = ref.current
    if (!row?.closest) return undefined
    syncHostAncestors(row)
    const flow = row.closest('[data-bt-flow],[data-chat-flow],.bt-earlier')
    if (!flow) return undefined
    schedule(flow)
    return () => schedule(flow)
  })
}
