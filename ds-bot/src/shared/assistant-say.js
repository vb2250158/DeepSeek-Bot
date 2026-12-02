// A legacy local say result carries the same committed text in typed metadata and its payload.
export function assistantSayText(event) {
  if (event.type !== 'tool/result') return undefined
  return assistantSayResultText(event.data?.message, event.data?.meta)
}

/** Read agreed-on text from either a durable tool event or a projected tool node. */
export function assistantSayResultText(message, meta) {
  if (message?.isError !== false || meta?.kind !== 'rabi-assistant-say' || typeof meta.text !== 'string') return undefined
  const blocks = message.content
  if (!Array.isArray(blocks) || blocks.length !== 1 || blocks[0]?.type !== 'text' || typeof blocks[0].text !== 'string') return undefined
  let value
  try {
    value = JSON.parse(blocks[0].text)
  } catch (error) {
    // Malformed tool payloads never become chat messages.
    if (error instanceof SyntaxError) return undefined
    throw error
  }
  return typeof value?.text === 'string' && value.text.trim() !== '' && value.text === meta.text ? value.text : undefined
}
