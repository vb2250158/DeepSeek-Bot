import { createElement as h, useMemo, useRef, useSyncExternalStore } from 'react'
import { userIdentityOf } from './user-name.js'
import { DshMark } from './dsh-mark.js'
import { useMessageChains } from './message-chains.js'

const NO_SUBSCRIBE = () => () => {}
const NO_SNAPSHOT = () => null

export function UserHead({ actions }) {
  const entry = actions?.signInEntry?.() ?? null
  const operations = useMemo(() => entry?.inject?.() ?? {}, [entry])
  const account = operations.hooks?.account
  const read = account === undefined ? NO_SNAPSHOT : () => account.getSnapshot() ?? null
  const identity = userIdentityOf(useSyncExternalStore(account?.subscribe ?? NO_SUBSCRIBE, read, read))
  return h('div', { className: 'bt-uhead' },
    h('span', { className: 'bt-uname', title: identity.name }, identity.name),
    h('span', { className: 'bt-uavatar', 'aria-hidden': true },
      identity.picture === undefined ? h(DshMark) : h('img', { src: identity.picture, alt: '' })))
}

export function UserReply({ actions, chain = true, children }) {
  const ref = useRef(null)
  useMessageChains(ref)
  return h('div', { ref, className: 'bt-urow-me', 'data-bt-speaker': chain ? 'user' : undefined },
    h(UserHead, { actions }), children)
}

export function publishUserHead({ actions, roster, isActive }) {
  const head = sessionId => {
    if (!isActive()) return null
    const snapshot = roster.getSnapshot()
    if (snapshot.roomsById?.[sessionId] === undefined && snapshot.byId?.[sessionId] === undefined) return null
    return h(UserHead, { actions })
  }
  globalThis.__dshBotUserHead = head
  return () => { if (globalThis.__dshBotUserHead === head) delete globalThis.__dshBotUserHead }
}
