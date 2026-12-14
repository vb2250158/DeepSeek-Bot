#!/usr/bin/env node
// Scans a copy of the repository tree for secrets, personal data and private material.
//
//   git archive HEAD | tar -x -C /tmp/tree && node scripts/scan.mjs /tmp/tree [--json <file>] [--all]
//
// Findings are "must fix" (exit code 1) or "can stay" (read and accept). Matched secrets
// are never printed in full. --all prints every location instead of the first few per rule.
//
// Extra "must fix" patterns, one regular expression per line, come from the SCAN_EXTRA_PATTERNS
// environment variable and from a `.scan-extra` file at the root of the checkout (ignored by
// Git). They hold markers that must not appear in this repository and must not be named in it
// either, such as a maintainer's machine or account names.
import { spawnSync } from 'node:child_process'
import { lstatSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const MUST = 'must fix'
const KEEP = 'can stay'

const SELF = 'scripts/scan.mjs'
const PLACEHOLDER = /mock|test|fake|dummy|example|placeholder|should-not|xxx|your|<|\$\{|redact|sample/i
const VENDORS = /\b(qwen|minimax|stepfun|kimi|moonshot|zhipu|glm|mimo|anthropic|claude|openai|gemini|mistral|xai|zai)\b/i
// Files that define the look (characters, inks, logos, themes). Vendor names there are
// brand references; elsewhere they name model routes and can stay.
const LOOK_FILES = /(^|\/)(src\/(?:client|shared)\/(inks|characters)\.js|src\/client\/(mark|themes|styles|avatar\/(models|outlines))\.js|dev\/(?:mascot-outlines|characters)\.mjs)$/
const NOT_PUBLIC = /(^|[\s(`'"]|\.\.\/)(spec|research|backup|shots|attachments|workspace)\/|\.dsh-home/
// Migration code and its tests must name the legacy ids (old package name, old theme and
// color keys) to move saved data over; there, and on lines that say "legacy" (旧版), old names stay.
const LEGACY_FILES = /(^|\/)(src\/client\/storage\.js|src\/legacy\.mjs|test\/legacy[\w-]*\.test\.(?:js|mjs))$/
const PUBLIC_REPOSITORY_URL = /(?<![\w/:.+-])(?:git\+)?https:\/\/(?:github\.com\/|api\.github\.com\/repos\/|raw\.githubusercontent\.com\/)([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/(DeepSeek-Bot)(?:\.git)?(?=$|[/?#\s"'`<>)\]},;:。！，、])/gi
// A peer is `"*"` or a lower bound such as `">=0.2.2-rc.5"`; anything else pins the host.
const LOWER_BOUND_PEER = /^>=\s*\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u

const checkout = realpathSync.native(join(dirname(fileURLToPath(import.meta.url)), '..'))
const localRules = readLocalRules(checkout)
const extra = extraPatterns(localRules)

const TEXT_RULES = [
  // Secrets.
  { id: 'secret-openai-style', level: MUST, re: /\bsk-[A-Za-z0-9_-]{20,}/g, secret: true },
  { id: 'secret-github', level: MUST, re: /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,})/g, secret: true },
  { id: 'secret-aws', level: MUST, re: /\bAKIA[0-9A-Z]{16}\b/g, secret: true },
  { id: 'secret-google', level: MUST, re: /\bAIza[0-9A-Za-z_-]{35}\b/g, secret: true },
  { id: 'secret-slack', level: MUST, re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/g, secret: true },
  { id: 'secret-private-key', level: MUST, re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, secret: true },
  { id: 'secret-bearer', level: MUST, re: /\bBearer\s+[A-Za-z0-9._~+/-]{24,}=*/g, secret: true },
  {
    id: 'secret-assignment', level: MUST, secret: true,
    re: /\b(api[_-]?key|secret|token|password|passwd)["']?\s*[:=]\s*["'][A-Za-z0-9_\-./+=]{16,}["']/gi,
  },
  // Personal data.
  { id: 'personal-path', level: MUST, re: /\/home\/(?!<|user\b|runner\b|node\b)[a-z_][a-z0-9_-]*\/|\/Users\/(?!<|Shared\b)[A-Za-z][\w.-]*\/|[A-Za-z]:\\Users\\(?!<|Public\b)[^\\\s`"'<>]+/g },
  { id: 'personal-email', level: MUST, re: /\b[\w.+-]+@(qq|163|126|gmail|outlook|hotmail|foxmail|icloud|yahoo)\.(com|cn)\b/gi },
  { id: 'other-email', level: KEEP, re: /\b[\w.+-]+@(?!(\d|example\.|users\.noreply\.github\.com|localhost|(qq|163|126|gmail|outlook|hotmail|foxmail|icloud|yahoo)\.))[\w-]+\.[a-z]{2,}\b/gi },
  // Only original material: no vendor brands in the look, no third-party logos.
  { id: 'vendor-look-identifier', level: MUST, re: /\b(KIMI|MINIMAX|STEPFUN|QWEN|MIMO|ZAI|ZHIPU|GLM|DEEPSEEK)_(BODY|WAVE|STAR|MARK|LOGO|INK|INKS|COLOR|COLORS)\b|\bLAB_(INKS|COLORS)\b/g, legacyOk: true },
  { id: 'vendor-in-look-file', level: MUST, re: new RegExp(VENDORS.source, 'gi'), files: LOOK_FILES, legacyOk: true },
  { id: 'vendor-brand', level: MUST, re: /brand[^\n]{0,40}\b(qwen|minimax|stepfun|kimi|zhipu|mimo|deepseek)\b|\b(qwen|minimax|stepfun|kimi|zhipu|mimo)\b[^\n]{0,40}brand/gi, legacyOk: true },
  // A test may name the logo to check that the look no longer uses it.
  { id: 'third-party-logo', level: MUST, re: /WhaleLogo|favicon\.svg/g, notFiles: /(^|\/)test\// },
  { id: 'vendor-name', level: KEEP, re: new RegExp(VENDORS.source, 'gi'), notFiles: LOOK_FILES, summary: true },
  // Former names of the project and the package.
  { id: 'retired-product-name', level: MUST, re: /deepseek[-_ ]?bot/gi, legacyOk: true, notFiles: /^CHANGELOG(?:\.[a-z]+)?\.md$/, allowMatch: publicRepositoryReference },
  { id: 'old-project-name', level: MUST, re: /DSH Bot\b/g, legacyOk: true },
  { id: 'old-package-name', level: MUST, re: /\bdsh-bot\b/g, legacyOk: true },
  { id: 'legacy-name-in-migration', level: KEEP, re: /\bdsh-bot\b|DeepSeek Bot\b/gi, onlyLegacy: true, summary: true },
  // Drafts and local-only material.
  { id: 'draft-marker', level: MUST, re: /TBD\(|DRAFT for|草稿/g },
  { id: 'not-public-path-in-docs', level: MUST, re: new RegExp(NOT_PUBLIC.source, 'g'), files: /\.md$/ },
  { id: 'not-public-path-in-code', level: KEEP, re: new RegExp(NOT_PUBLIC.source, 'g'), notFiles: /\.md$/ },
  { id: 'public-ip', level: KEEP, re: /\b(?!(127|10|0)\.)(?!192\.168\.)(?!172\.(1[6-9]|2\d|3[01])\.)(?!192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|169\.254\.)(\d{1,3}\.){3}\d{1,3}\b/g, unless: /version|v\d|@\d/i },
]

const FORBIDDEN_FILES = [
  { re: /^(spec|research|backup|shots|attachments|workspace|deepseek-harness)\//, why: 'local-only folder' },
  { re: /(^|\/)\.dsh-(home|test)/, why: 'DSH data' },
  { re: /(^|\/)node_modules\//, why: 'installed packages' },
  { re: /\.(env|pem|key|p12|sqlite|db)$/, why: 'secret or data file' },
  { re: /(^|\/)\.scan-extra$/, why: 'local scan patterns' },
]

const args = process.argv.slice(2)
const root = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--json')
if (!root) {
  console.error('usage: node scripts/scan.mjs <dir> [--json <file>] [--all]')
  process.exit(2)
}
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null
const showAll = args.includes('--all')

const findings = []
const checkedRoot = realpathSync.native(root)
const ignoreLocalRules = localRules !== undefined
  && independentlyUntracked(checkout)
  && independentlyUntracked(checkedRoot, { allowExport: true })
  && readLocalRules(checkedRoot)?.equals(localRules)
const files = walk(root).map(path => relative(root, path).split('\\').join('/')).sort()

for (const file of files) {
  if (file === '.scan-extra' && ignoreLocalRules) continue
  for (const rule of FORBIDDEN_FILES) {
    if (rule.re.test(file)) add(MUST, 'forbidden-file', file, 0, rule.why)
  }
  // The scanner names the patterns it looks for.
  if (file === SELF) continue
  const data = readFileSync(join(root, file))
  if (data.includes(0)) continue
  const lines = data.toString('utf8').split('\n')
  lines.forEach((line, index) => {
    const privateMatches = extra.flatMap(re => [...line.matchAll(re)])
    for (const match of privateMatches) add(MUST, 'extra-pattern', file, index + 1, redacted(match[0].length))
    const secretMatches = TEXT_RULES.filter(rule => rule.secret).flatMap(rule => [...line.matchAll(rule.re)])
    const spans = redactionSpans([...privateMatches, ...secretMatches])
    for (const rule of TEXT_RULES) {
      if (rule.files && !rule.files.test(file)) continue
      if (rule.notFiles && rule.notFiles.test(file)) continue
      if (rule.unless && rule.unless.test(line)) continue
      const legacy = LEGACY_FILES.test(file) || /legacy|旧版/i.test(line)
      if (rule.legacyOk && legacy) continue
      if (rule.onlyLegacy && !legacy) continue
      rule.re.lastIndex = 0
      for (const match of line.matchAll(rule.re)) {
        if (rule.allowMatch?.(line, match)) continue
        if (rule.secret && PLACEHOLDER.test(match[0])) continue
        const shown = rule.secret ? redacted(match[0].length) : snippet(line, match.index, match[0].length, spans)
        add(rule.level, rule.id, file, index + 1, shown, rule.summary)
      }
    }
  })
}

// Package checks: the license and the fields that npm and DSH read.
if (!files.includes('LICENSE')) add(MUST, 'license', 'LICENSE', 0, 'no LICENSE at the root')
if (!files.includes('ds-bot/package.json')) add(MUST, 'plugin-folder', '.', 0, 'no ds-bot/package.json')
else {
  const pkg = JSON.parse(readFileSync(join(root, 'ds-bot/package.json'), 'utf8'))
  if (pkg.name !== 'ds-bot') add(MUST, 'package', 'ds-bot/package.json', 0, `name is "${pkg.name}", expected "ds-bot"`)
  if (!files.includes('ds-bot/LICENSE')) add(MUST, 'package', 'ds-bot/LICENSE', 0, 'the package has no LICENSE file')
  if (!(pkg.files ?? []).includes('LICENSE')) add(MUST, 'package', 'ds-bot/package.json', 0, '"files" does not list LICENSE')
  for (const field of ['repository', 'homepage', 'bugs']) {
    if (!pkg[field]) add(MUST, 'package', 'ds-bot/package.json', 0, `no "${field}" field`)
  }
  for (const [name, range] of Object.entries(pkg.peerDependencies ?? {})) {
    const spec = String(range).trim()
    if (spec !== '*' && !LOWER_BOUND_PEER.test(spec)) {
      add(KEEP, 'package', 'ds-bot/package.json', 0, `peer ${name} is "${range}": use "*" or a ">=<version>" lower bound`)
    }
  }
}
for (const name of ['README.md', 'README.zh.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'AGENTS.md', '.gitignore']) {
  if (!files.includes(name)) add(MUST, 'root-file', name, 0, 'missing at the root')
}

report()

// Repository slugs and exact labels linking to that repository are references,
// not product copy. Only their matched spans are exempt; the line is still scanned.
function publicRepositoryReference(line, match) {
  for (const url of line.matchAll(PUBLIC_REPOSITORY_URL)) {
    const slugAt = url.index + url[0].lastIndexOf(url[2])
    if (match.index === slugAt && match[0].length === url[2].length) return true
    const label = /\[(?:([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/)?(DeepSeek-Bot)(?:\.git)?\]\($/i.exec(line.slice(0, url.index))
    if (label === null || (label[1] !== undefined && label[1].toLowerCase() !== url[1].toLowerCase())) continue
    if (!/^[^\s<>"']*\)/.test(line.slice(url.index + url[0].length))) continue
    const labelAt = label.index + label[0].lastIndexOf(label[2])
    if (match.index === labelAt && match[0].length === label[2].length) return true
  }
  return false
}

// Read only an ordinary file owned by this checkout, without following a link.
function readLocalRules(dir) {
  const file = join(dir, '.scan-extra')
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) return undefined
  return readFileSync(file)
}

// Git queried below an enclosing checkout does not describe the target as its root.
// Only the scanner's own verified checkout may supply the trusted untracked copy.
function independentlyUntracked(dir, { allowExport = false } = {}) {
  const env = { ...process.env }
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE']) delete env[name]
  const options = { cwd: dir, encoding: 'utf8', env }
  const result = spawnSync('git', ['rev-parse', '--show-toplevel'], options)
  if (result.error !== undefined) return false
  if (result.status !== 0) return allowExport && /not a git repository/i.test(result.stderr)
  const top = realpathSync.native(result.stdout.trim())
  if (relative(top, dir) !== '') return allowExport
  const tracked = spawnSync('git', ['ls-files', '--', '.scan-extra'], options)
  return tracked.status === 0 && tracked.stdout === ''
}

function extraPatterns(localRules) {
  const sources = [
    ['SCAN_EXTRA_PATTERNS', process.env.SCAN_EXTRA_PATTERNS ?? ''],
    ['.scan-extra', localRules?.toString('utf8') ?? ''],
  ]
  return sources.flatMap(([source, text]) => text.split(/\r?\n/).flatMap((line, index) => {
    const pattern = line.trim()
    if (!pattern || pattern.startsWith('#')) return []
    try {
      return [new RegExp(pattern, 'gi')]
    } catch (_error) {
      console.error(`invalid extra scan pattern in ${source} (line ${index + 1})`)
      process.exit(2)
    }
  }))
}

function redacted(length) {
  return `<redacted> (${length} chars)`
}

// Compute spans on the complete line before slicing a snippet, so clipped or
// overlapping matches do not expose tails. A zero-width match hides the line.
function redactionSpans(matches) {
  if (matches.some(match => match[0].length === 0)) return [[0, Infinity]]
  const spans = []
  for (const match of matches.sort((a, b) => a.index - b.index)) {
    const end = match.index + match[0].length
    const last = spans.at(-1)
    if (last !== undefined && match.index <= last[1]) last[1] = Math.max(last[1], end)
    else spans.push([match.index, end])
  }
  return spans
}

function add(level, id, file, line, text, summary = false) {
  findings.push({ level, id, file, line, text, summary })
}

function report() {
  const byLevel = level => findings.filter(f => f.level === level)
  console.log(`scanned ${files.length} files in ${root}${extra.length > 0 ? ' (with extra patterns)' : ''}`)
  for (const level of [MUST, KEEP]) {
    const list = byLevel(level)
    console.log(`\n== ${level}: ${list.length}`)
    const rules = Map.groupBy(list, f => f.id)
    for (const [id, items] of rules) {
      const perFile = Map.groupBy(items, f => f.file)
      console.log(`- ${id}: ${items.length} in ${perFile.size} files`)
      if (items[0].summary) {
        for (const [file, hits] of perFile) console.log(`    ${file}: ${hits.length}`)
        continue
      }
      const shown = showAll ? items : items.slice(0, 6)
      for (const f of shown) console.log(`    ${f.file}${f.line ? `:${f.line}` : ''}  ${f.text}`)
      if (shown.length < items.length) console.log(`    … ${items.length - shown.length} more (--all or --json)`)
    }
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(findings, null, 2))
  process.exit(byLevel(MUST).length > 0 ? 1 : 0)
}

function snippet(line, at, length, spans) {
  const start = Math.max(0, at - 40)
  const end = Math.min(line.length, at + length + 40)
  let cursor = start
  let text = ''
  for (const [from, to] of spans) {
    if (to <= start || from >= end) continue
    text += line.slice(cursor, Math.max(cursor, from)) + '<redacted>'
    cursor = Math.min(end, to)
  }
  text += line.slice(cursor, end)
  return `${start > 0 ? '…' : ''}${text.trim()}${end < line.length ? '…' : ''}`
}

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}
