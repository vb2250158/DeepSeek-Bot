import { createElement as h, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TeamSidebar } from './sidebar.js'
import { DetailsDrawer } from './details-drawer.js'
import { FishLogo } from './dsh-primitives.js'
import { GROUP_LIBRARY_CSS } from './group-library-styles.js'
import { ColumnResizer, useColumnWidth } from './column-resizer.js'
import { t } from './i18n.js'

import { PanelMenu } from './browser-pane.js'

export const BOT_PANEL = 'ds-bot'

export function BotPanelIcon({ size = 18 }) {
  return h(FishLogo, { size })
}

export function BotChatLauncher({ actions }) {
  return h('button', {
    type: 'button', className: 'bt-chat-tab', 'data-bot-chat-launcher': '',
    onClick: () => actions.selectPanel(BOT_PANEL),
  }, t('Bot chat'))
}

const emptyViews = select => select([])
const noEntryActions = select => select(false)
const noIcon = () => null

export function BotChatTabs(props) {
  return props.selectView ? h(ConversationTabs, props) : null
}

function ConversationTabs({ actions, useStore, useConversationViews = emptyViews, useEntryPins = emptyViews, useEntryActions = noEntryActions, selectView }) {
  const views = useConversationViews(value => value)
  const unpinned = useEntryPins(value => value)
  const hasMenu = useEntryActions(value => value)
  const row = useRef(null)
  const request = useStore(value => value.viewRequest)
  const previousRequest = useRef(request)
  const [limit, setLimit] = useState(1)
  useEffect(() => {
    // In-chat inspection requests carry a focus target that the native View consumes.
    if (request && request !== previousRequest.current && request.view !== 'chat') actions.selectPanel(null)
    previousRequest.current = request
  }, [request, actions])
  useLayoutEffect(() => {
    const element = row.current
    const measure = () => setLimit(Math.max(1, Math.floor((element.clientWidth - 110) / 120)))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const preferred = [
    ...views.filter(view => view.id === 'chat'),
    ...views.filter(view => view.id !== 'chat' && !unpinned.includes(view.id)),
  ]
  const visible = hasMenu ? preferred.slice(0, limit) : preferred
  const hidden = hasMenu ? views.filter(view => !visible.includes(view)) : []
  const open = (id) => {
    selectView(id)
    actions.selectPanel(null)
  }
  return h('div', { className: 'bt-chat-tabs', ref: row },
    h('div', { className: 'bt-chat-tab-list', role: 'tablist', 'aria-label': t('Bot chat') },
      h('button', { type: 'button', role: 'tab', className: 'bt-chat-tab', 'aria-selected': true }, t('Bot chat')),
      visible.map(view => h('button', {
        key: view.id, type: 'button', role: 'tab', className: 'bt-chat-tab', 'aria-selected': false,
        onClick: () => open(view.id),
      }, view.label))),
    h(PanelMenu, {
      items: hidden.map(view => ({ key: view.id, icon: noIcon, label: view.label, onPick: () => open(view.id) })),
      className: 'bt-chat-tab bt-chat-tab-more', 'aria-label': t('More'),
    }))
}

export function BotWorkbench({ renderSlot }) {
  return h('div', { className: 'bt-workbench', 'data-dsh-private-ui': 'ds-bot' },
    renderSlot('bot.team', {}), renderSlot('bot.conversation', {}))
}

export function BotTeam(props) {
  const [width, onChange] = useColumnWidth('team')
  return h('aside', { className: 'bt-team-column', 'aria-label': t('DS Bot'), style: { '--bt-team-width': `${width}px` } },
    h('button', { type: 'button', className: 'bt-native-back', onClick: () => props.actions.selectPanel(null) }, t('Back to DSH')),
    h(TeamSidebar, { ...props, wide: true, embedded: true }),
    h(ColumnResizer, { side: 'team', width, onChange }))
}

const chatViews = ({ renderSlot }) => renderSlot('conversation.session', { view: 'chat' })
const chatSlots = { views: chatViews }

export function BotConversation(props) {
  const { sessionId, renderFactorySlot, renderSlot, useRoster, useUi } = props
  const roster = useRoster(value => value)
  const panel = useUi(value => value.details)
  const [width, onChange] = useColumnWidth('details')
  const owner = roster.byId[sessionId] ?? roster.roomsById[sessionId]
  return h('div', { className: 'bt-workbench-conversation' },
    h('section', { className: 'bt-chat-column', 'aria-label': t('Message') },
      owner ? renderSlot('bot.conversation.tabs', {}) : null,
      renderFactorySlot('conversation.content',
        { variant: 'embedded', phase: 'active', hero: false, ...(owner ? { busyEnterOverride: 'steer' } : {}) },
        owner ? { slots: chatSlots } : undefined)),
    owner && panel == null ? h('aside', { className: 'bt-info-column', 'aria-label': t('View conversation details'), style: { '--bt-details-width': `${width}px` } },
      h(DetailsDrawer, { ...props, key: owner.id, sessionId: owner.id, roster, hasStrip: true, compact: true }),
      h(ColumnResizer, { side: 'details', width, onChange })) : null)
}

export const BOT_CHAT_TABS_CSS = `
.bt-chat-tab{position:relative;box-sizing:border-box;min-height:35px;margin:-10px -10px 0;padding:10px 10px 9px;border:0;background:transparent;font:500 13px/16px var(--dsw-font-family,inherit);color:var(--dsw-alias-label-tertiary);white-space:nowrap;cursor:pointer}
.bt-chat-tab:is(:hover,:focus-visible){color:var(--dsw-alias-label-primary)}
.bt-chat-tab[aria-selected=true]{color:var(--dsw-alias-state-business-primary)}
.bt-chat-tab[aria-selected=true]::after{content:'';position:absolute;inset:auto 10px -1px;height:2px;border-radius:999px;background:currentColor}
[data-conversation-header-leading] [data-bot-chat-launcher]{margin:0 8px 0 0;padding:5px 8px;min-height:30px}
header:has([data-bot-chat-launcher]):has([data-conversation-tabs]) [data-conversation-header-leading]{grid-row:2;align-self:start;margin:10px 24px 0 8px}
header:has([data-conversation-tabs]) [data-conversation-header-leading] [data-bot-chat-launcher]{margin:-10px -10px 0;padding:10px 10px 9px;min-height:35px}
header:has(> [data-conversation-header-leading] [data-bot-chat-launcher]) :has(> [data-conversation-tabs]){grid-row:2;grid-column:2}
header:has([data-bot-chat-launcher]):has([data-conversation-tabs]) :has(> [data-conversation-header-corner]){grid-row:1;grid-column:1/-1}
.bt-chat-tabs{display:flex;flex:none;align-items:flex-start;gap:20px;min-width:0;padding:12px 28px 0;border-bottom:.5px solid var(--dsw-alias-border-l3)}
.bt-chat-tab-list{display:flex;flex-wrap:wrap;gap:12px 32px;min-width:0;min-height:25px}
.bt-chat-tab-more{display:grid;place-items:center}
`

export const WORKBENCH_CSS = `
${GROUP_LIBRARY_CSS}
.bt-workbench,.bt-workbench-conversation{display:flex;position:relative;height:100%;min-width:0;min-height:0;overflow:hidden}
.bt-workbench{container-type:inline-size;color:var(--bt-ink);background:var(--bt-main)}
.bt-team-column{display:flex;position:relative;box-sizing:border-box;flex:0 0 min(var(--bt-team-width,280px),max(200px,calc(100cqw - 560px)));flex-direction:column;min-width:0;min-height:0;border-right:1px solid var(--bt-line);background:var(--bt-sidebar)}
.bt-team-column>.bt-side{display:flex;flex:1;min-width:0;min-height:0;flex-direction:column}
.bt-native-back{align-self:flex-start;margin:8px 10px 0;padding:6px 8px;border:0;border-radius:6px;color:var(--bt-ink-2);background:transparent;font:inherit;font-size:12px;text-align:start;cursor:pointer}
.bt-native-back:is(:hover,:focus-visible){background:var(--bt-hover);color:var(--bt-ink)}
.bt-team-column .bt-side-top{padding:10px 6px}
.bt-team-column .bt-leftcol-foot{flex:none}
.bt-workbench-conversation,.bt-chat-column{flex:1;min-width:0;min-height:0}
.bt-chat-column{display:flex;flex-direction:column;overflow:hidden}
.bt-info-column{display:flex;position:relative;box-sizing:border-box;flex:0 0 min(var(--bt-details-width,320px),max(240px,calc(100% - 320px)));min-width:0;min-height:0;flex-direction:column;overflow:hidden;border-left:1px solid var(--bt-line)}
.bt-info-column>.bt-drawer-body{min-height:0}
.bt-column-resizer{position:absolute;z-index:5;top:0;bottom:0;right:0;width:6px;cursor:col-resize;touch-action:none;user-select:none;outline:none}
.bt-column-resizer[data-side=details]{left:0;right:auto}
.bt-column-resizer:is(:hover,:focus-visible){background:var(--bt-accent)}
.bt-workbench [data-slot="conversation.input.permission"],.bt-workbench [data-slot="conversation.input.model"]{display:none}
.bt-info-column .bt-drawer-current-model,.bt-info-column .bt-drawer-current-model>div{width:100%;min-width:0}
.bt-info-column .bt-drawer-current-model button[aria-haspopup]{width:100%;min-height:28px}
@container(max-width:760px){.bt-info-column{display:none}}
@container(max-width:600px){.bt-team-column{flex-basis:72px}.bt-team-column .bt-row-body,.bt-team-column .bt-tile-name,.bt-team-column .bt-side-top .bt-brand,.bt-column-resizer{display:none}.bt-team-column .bt-side-top{flex-wrap:wrap}.bt-team-column .bt-row{justify-content:center}}
`
