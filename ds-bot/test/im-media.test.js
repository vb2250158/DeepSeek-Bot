import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  boundedFetch, createChatQueue, detectImageMediaType, fileExtension,
  isHttpUrl, JSON_LIMIT, readCappedBytes, readJson,
} from '../src/host/im/platforms/media.js'

test('detectImageMediaType strictly matches DSH-accepted image magic bytes only', () => {
  assert.equal(detectImageMediaType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png')
  assert.equal(detectImageMediaType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg')
  assert.equal(detectImageMediaType(Buffer.from('GIF87a')), 'image/gif')
  assert.equal(detectImageMediaType(Buffer.from('GIF89a')), 'image/gif')
  assert.equal(detectImageMediaType(Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'latin1')), 'image/webp')
  // Unsupported or invalid bytes must return undefined, never guess image/jpeg.
  assert.equal(detectImageMediaType(Buffer.from('GIF8')), undefined)
  assert.equal(detectImageMediaType(Buffer.from('BM\x00\x00\x00\x00')), undefined)
  assert.equal(detectImageMediaType(Buffer.from('<svg></svg>')), undefined)
  assert.equal(detectImageMediaType(Buffer.from('<html>502 Bad Gateway</html>')), undefined)
  assert.equal(detectImageMediaType(Buffer.alloc(0)), undefined)
})

test('isHttpUrl and fileExtension reject unsafe schemes and extensionless names', () => {
  assert.equal(isHttpUrl('https://cdn.example.com/a.png'), true)
  assert.equal(isHttpUrl('http://127.0.0.1:8080/a.png'), true)
  assert.equal(isHttpUrl('data:image/png;base64,AAAA'), false)
  assert.equal(isHttpUrl('file:///etc/passwd'), false)
  assert.equal(isHttpUrl(''), false)
  assert.equal(fileExtension('png'), '')
  assert.equal(fileExtension('shot.PNG'), 'png')
  assert.equal(fileExtension('archive.tar.gz'), 'gz')
})

test('readCappedBytes cancels oversized chunked streams and oversized content-length responses', async () => {
  let cancelledDeclared = false
  const declaredResp = {
    headers: new Headers({ 'content-length': '100' }),
    body: { cancel: async () => { cancelledDeclared = true } },
  }
  const overDeclared = await readCappedBytes(declaredResp, 10)
  assert.deepEqual(overDeclared, { overLimit: true })
  assert.equal(cancelledDeclared, true)

  let cancelledStream = false
  let pulls = 0
  const stream = new ReadableStream({
    pull(controller) {
      pulls += 1
      controller.enqueue(new Uint8Array([1, 2, 3, 4, 5, 6]))
    },
    cancel() {
      cancelledStream = true
    },
  })
  const overStream = await readCappedBytes({ headers: new Headers(), body: stream }, 10)
  assert.deepEqual(overStream, { overLimit: true })
  assert.equal(cancelledStream, true)
  assert.ok(pulls <= 3, 'stopped pulling once limit exceeded')
})

test('createChatQueue preserves order and emits no unhandledRejection when a task throws', async () => {
  const unhandled = []
  const onUnhandled = (reason) => { unhandled.push(reason) }
  process.on('unhandledRejection', onUnhandled)
  try {
    const inOrder = createChatQueue()
    const seen = []
    const first = inOrder('c1', async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
      seen.push('first-fail')
      throw new Error('boom')
    })
    const second = inOrder('c1', async () => {
      seen.push('second-ok')
      return 'done'
    })
    await assert.rejects(first, /boom/)
    assert.equal(await second, 'done')
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(seen, ['first-fail', 'second-ok'])
    assert.deepEqual(unhandled, [])
  } finally {
    process.off('unhandledRejection', onUnhandled)
  }
})

// A fetch that only ends when its signal aborts, like a stalled connection.
const stalled = async (url, init) => new Promise((resolve, reject) => {
  init.signal.addEventListener('abort', () => reject(init.signal.reason))
})

test('boundedFetch gives up on a call whose response does not start, without marking it unknown', async (t) => {
  // The timer is unref()ed, so it does not hold the event loop open by itself.
  const alive = setInterval(() => {}, 1000)
  t.after(() => clearInterval(alive))
  const fetch = boundedFetch(stalled, 20)
  await assert.rejects(fetch('https://example.test/token'), error => error.name === 'TimeoutError' && error.unknown !== true)
  await assert.rejects(fetch('https://example.test/send', { method: 'POST', body: '{}' }), error => error.name === 'TimeoutError' && error.unknown !== true)
})

test('boundedFetch lets a slow body finish once the response has started', async () => {
  const slowBody = async (url, init) => new Response(new ReadableStream({
    start(controller) {
      init.signal.addEventListener('abort', () => controller.error(init.signal.reason))
      setTimeout(() => {
        try {
          controller.enqueue(new TextEncoder().encode('{"code":0}'))
          controller.close()
        } catch { /* aborted */ }
      }, 60)
    },
  }))
  const response = await boundedFetch(slowBody, 20)('https://example.test/token', { method: 'POST' })
  assert.deepEqual(await response.json(), { code: 0 })
})

test('boundedFetch keeps a signal the caller set', async () => {
  const seen = []
  const own = new AbortController().signal
  await boundedFetch(async (url, init) => { seen.push(init.signal); return new Response('') }, 20)('https://example.test', { signal: own })
  assert.equal(seen[0], own)
})

test('readJson caps streaming bodies via readCappedBytes and cancels immediately on overflow', async () => {
  let pulls = 0
  let cancelled = false
  const stream = new ReadableStream({
    pull(controller) {
      pulls += 1
      if (pulls > 8) { controller.close(); return }
      controller.enqueue(new Uint8Array(64).fill(0x61)) // 'a' * 64
    },
    cancel() {
      cancelled = true
    },
  })
  const resp = new Response(stream, { status: 200 })
  await assert.rejects(
    () => readJson(resp, { allowInvalid: true, limit: 128 }),
    error => error?.overLimit === true,
  )
  assert.equal(cancelled, true, 'oversized JSON stream must be cancelled immediately')
  assert.ok(pulls <= 4, `expected stream pulling to stop early, got ${pulls} pulls`)
  assert.equal(JSON_LIMIT, 4 * 1024 * 1024)

  // Declared Content-Length over limit cancels body without reading.
  let declaredCancelled = false
  const declaredResp = {
    headers: new Headers({ 'content-length': '2048' }),
    body: { cancel: async () => { declaredCancelled = true } },
    text: async () => { throw new Error('must not read body when content-length exceeds limit') },
  }
  await assert.rejects(
    () => readJson(declaredResp, { allowInvalid: true, limit: 512 }),
    error => error?.overLimit === true,
  )
  assert.equal(declaredCancelled, true)
})

test('readJson enforces UTF-8 byte cap on bodyless text/json mocks and default 4 MiB JSON_LIMIT', async () => {
  // 5 CJK chars = 15 UTF-8 bytes; JSON string = 17 bytes (> 16), though JS string length is 7 (<= 16).
  const multibyteJson = JSON.stringify('你好世界啊')
  assert.ok(multibyteJson.length < 16)
  assert.ok(Buffer.byteLength(multibyteJson, 'utf8') > 16)

  await assert.rejects(
    () => readJson({ text: async () => multibyteJson }, { allowInvalid: true, limit: 16 }),
    error => error?.overLimit === true,
  )
  const okText = await readJson({ text: async () => multibyteJson }, { limit: 32 })
  assert.deepEqual(okText, { ok: true, value: '你好世界啊', raw: multibyteJson })

  // Mock with only .json() still respects limit.
  await assert.rejects(
    () => readJson({ json: async () => ({ text: '你好世界啊' }) }, { allowInvalid: true, limit: 16 }),
    error => error?.overLimit === true,
  )

  // Default 4 MiB cap rejects oversized streaming response.
  let bigCancelled = false
  let bigPulls = 0
  const chunk = new Uint8Array(512 * 1024).fill(0x20)
  const bigStream = new ReadableStream({
    pull(controller) {
      bigPulls += 1
      if (bigPulls > 12) { controller.close(); return }
      controller.enqueue(chunk)
    },
    cancel() { bigCancelled = true },
  })
  await assert.rejects(
    () => readJson(new Response(bigStream), { allowInvalid: true }),
    error => error?.overLimit === true,
  )
  assert.equal(bigCancelled, true)
})

test('readJson preserves cancellation during a stalled stream and only tolerates malformed JSON', async () => {
  const started = Promise.withResolvers()
  const controller = new AbortController()
  let cancelled = false
  const response = new Response(new ReadableStream({
    pull() { started.resolve() },
    cancel() { cancelled = true },
  }))
  const options = { allowInvalid: true, signal: controller.signal }
  const reading = readJson(response, options)
  await started.promise
  const reason = new Error('Stopped by the caller')
  controller.abort(reason)
  await assert.rejects(reading, error => error === reason)
  assert.equal(cancelled, true)
  assert.equal(response.body.locked, false)
  const invalid = await readJson(new Response('not-json'), { allowInvalid: true })
  assert.deepEqual(invalid, { ok: false, value: {}, raw: 'not-json' })
})
