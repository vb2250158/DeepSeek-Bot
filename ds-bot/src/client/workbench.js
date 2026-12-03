import { createElement as h } from 'react'
import { TeamSidebar } from './sidebar.js'
import { DetailsDrawer } from './details-drawer.js'
import { FishLogo } from './dsh-primitives.js'
import { t } from './i18n.js'

export const BOT_PANEL = 'ds-bot'

export function BotPanelIcon({ size = 18 }) {
  return h(FishLogo, { size })
}

export function BotWorkbench({ renderSlot }) {
  return h('div', { className: 'bt-workbench', 'data-dsh-private-ui': 'ds-bot' },
    renderSlot('bot.team', {}), renderSlot('bot.conversation', {}))
}

export function BotTeam(props) {
  return h('aside', { className: 'bt-team-column', 'aria-label': t('DS Bot') },
    h('button', { type: 'button', className: 'bt-native-back', onClick: () => props.actions.selectPanel(null) }, t('Back to DSH')),
    h(TeamSidebar, { ...props, wide: true, embedded: true }))
}

const chatViews = ({ renderSlot }) => renderSlot('conversation.session', { view: 'chat' })
const chatSlots = { views: chatViews }

export function BotConversation(props) {
  const { sessionId, renderFactorySlot, useRoster, useUi } = props
  const roster = useRoster(value => value)
  const panel = useUi(value => value.details)
  const owner = roster.byId[sessionId] ?? roster.roomsById[sessionId]
  return h('div', { className: 'bt-workbench-conversation' },
    h('section', { className: 'bt-chat-column', 'aria-label': t('Message') },
      renderFactorySlot('conversation.content',
        { variant: 'embedded', phase: 'active', hero: false, ...(owner ? { busyEnterOverride: 'steer' } : {}) },
        owner ? { slots: chatSlots } : undefined)),
    owner && panel == null ? h('aside', { className: 'bt-info-column', 'aria-label': t('View conversation details') },
      h(DetailsDrawer, { ...props, key: owner.id, sessionId: owner.id, roster, hasStrip: true })) : null)
}

export const WORKBENCH_CSS = `
.bt-workbench,.bt-workbench-conversation{display:flex;position:relative;height:100%;min-width:0;min-height:0;overflow:hidden}
.bt-workbench{container-type:inline-size;color:var(--bt-ink);background:var(--bt-main)}
.bt-team-column{display:flex;flex:0 0 min(280px,34%);flex-direction:column;min-width:0;min-height:0;border-right:1px solid var(--bt-line);background:var(--bt-sidebar)}
.bt-team-column>.bt-side{display:flex;flex:1;min-width:0;min-height:0;flex-direction:column}
.bt-native-back{align-self:flex-start;margin:8px 10px 0;padding:6px 8px;border:0;border-radius:6px;color:var(--bt-ink-2);background:transparent;font:inherit;font-size:12px;text-align:start;cursor:pointer}
.bt-native-back:is(:hover,:focus-visible){background:var(--bt-hover);color:var(--bt-ink)}
.bt-team-column .bt-side-top{padding:10px 6px}
.bt-team-column .bt-leftcol-foot{flex:none}
.bt-workbench-conversation,.bt-chat-column{flex:1;min-width:0;min-height:0}
.bt-chat-column{display:flex;flex-direction:column;overflow:hidden}
.bt-info-column{display:flex;flex:0 1 320px;min-width:240px;min-height:0;flex-direction:column;overflow:auto;border-left:1px solid var(--bt-line)}
.bt-workbench [data-slot="conversation.input.permission"],.bt-workbench [data-slot="conversation.input.model"]{display:none}
@container(max-width:760px){.bt-info-column{display:none}}
@container(max-width:600px){.bt-team-column{flex-basis:72px}.bt-team-column .bt-row-body,.bt-team-column .bt-tile-name,.bt-team-column .bt-side-top .bt-brand{display:none}.bt-team-column .bt-side-top{flex-wrap:wrap}.bt-team-column .bt-row{justify-content:center}}
`
