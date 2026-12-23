/** Register failure recovery on the request waterfall exposed by the host. */
export function onRequestFailure(ctx, recover) {
  const options = { prepend: true }
  ctx.on?.('agent/request-error', recover, options)
  ctx.on?.('agent/request-finish', (payload, next) => {
    const { reason } = payload
    if (reason.kind !== 'error' && reason.kind !== 'aborted') return next()
    const request = { ...payload, provider: payload.config.provider, failure: reason.failure }
    return recover(request, async () => {
      if (request.failure === reason.failure) return next()
      // Only downstream retry policy sees the normalized failure. The host still owns the original finish.
      payload.reason = { ...reason, failure: request.failure }
      try {
        return await next()
      } finally {
        payload.reason = reason
      }
    })
  }, options)
}
