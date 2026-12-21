import z from '@deepseek-ai/schemastery'
import { NativeToolRegistry } from '@deepseek-ai/dsh-tool-registry-native'
import { PtcToolRegistry, jsonSchemaToTs } from '@deepseek-ai/dsh-tool-registry-ptc'
import { RUN_CODE_NAME } from '@deepseek-ai/dsh-tools'

export const name = 'ds-bot-code-mode'
export const inject = ['tools', 'systemPrompt', 'ptcRuntime']
export const Config = z.object({
  mode: z.union([z.const('hybrid'), z.const('code-only')]).default('hybrid'),
  maxResultChars: z.natural().min(256).default(8000),
})

const PROGRAM_TOOLS = new Set(['bash', 'pwsh', 'read', 'read_image', 'write', 'edit', 'apply_patch', 'glob', 'grep', 'working_directory', 'web_fetch', 'web_search'])
const OUTPUTS = {
  bash: '{ kind: "foreground"; stdout: { text: string }; stderr: { text: string }; exitCode: number | null } | { kind: "background" | "promoted"; jobId: string }',
  read: '{ path: string; lines: { number: number; text: string }[]; totalLines: number }',
  grep: '{ matches: { path: string; lineNumber: number; line: string }[]; [key: string]: unknown }',
  glob: '{ paths: string[]; [key: string]: unknown }',
  edit: '{ path: string; [key: string]: unknown }',
  write: '{ path: string; [key: string]: unknown }',
  web_fetch: '{ url: string; statusCode: number; body: { kind: "html" | "text"; content: string }; truncated: boolean }',
  apply_patch: '{ phase: string; operations: unknown[]; affectedPaths: string[]; [key: string]: unknown }',
}

export const isProgramTool = tool => PROGRAM_TOOLS.has(tool.name) || tool.name.startsWith('mcp__')

function withoutDescriptions(value) {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(withoutDescriptions)
  const { description: _description, ...schema } = value
  for (const mapKey of ['properties', '$defs', 'definitions']) {
    if (schema[mapKey] && typeof schema[mapKey] === 'object' && !Array.isArray(schema[mapKey])) {
      schema[mapKey] = Object.fromEntries(Object.entries(schema[mapKey]).map(([key, child]) => [key, withoutDescriptions(child)]))
    }
  }
  for (const key of ['items', 'additionalProperties']) if (schema[key] && typeof schema[key] === 'object') schema[key] = withoutDescriptions(schema[key])
  for (const key of ['anyOf', 'oneOf', 'allOf', 'prefixItems']) if (Array.isArray(schema[key])) schema[key] = schema[key].map(withoutDescriptions)
  return schema
}

export function renderCompactSdk(tools, mode = 'hybrid', programFormat = 'function-body') {
  const selected = mode === 'hybrid' ? tools.filter(isProgramTool) : tools
  const guidance = 'Use run_code for many related calls, repeated edits across files, filtering big outputs, or parallel independent operations. '
    + 'Do a whole multi-file change in one program: locate, apply_patch/edit all files, verify, return a summary. '
    + 'Return only counts, paths, or short excerpts; never raw dumps. '
    + (mode === 'hybrid' ? 'For a single simple call, use its normal tool. Unlisted tools are native-only. ' : '')
    + 'Call await tools.name(args); independent read-only calls can use Promise.all, mutations run serially. '
    + 'Catch ToolCallError (toolName, message) to recover. Images are attached separately. '
    + (programFormat === 'function-body' ? 'Code is an async TypeScript function body; await and return work. ' : 'Use await and a final expression, not top-level return. ')
    + 'Only printed or returned output reaches the model; do not print intermediate results.'
  if (mode === 'hybrid') {
    const outputs = [...selected].sort((a, b) => a.name.localeCompare(b.name))
      .map(tool => `  ${JSON.stringify(tool.name)} -> ${OUTPUTS[tool.name] ?? 'unknown'}`)
    return `${guidance}\n\ntools.<name>(args) takes the same arguments as the native tool <name>.\n\nProgram-only SDK (result shapes show common fields, not complete declarations):\n${outputs.join('\n')}`
  }
  const declarations = programDeclarations(selected)
  return `${guidance}\n\nProgram-only SDK (result shapes show common fields, not complete declarations):\n\`\`\`ts\ndeclare const tools: {\n${declarations.join('\n')}\n};\n\`\`\``
}

function programDeclarations(selected) {
  return [...selected].sort((a, b) => a.name.localeCompare(b.name)).map(tool => {
    const description = String(tool.description ?? '').replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 100)
    const args = jsonSchemaToTs(withoutDescriptions(tool.parameters))
    return `  /** ${description} */\n  ${JSON.stringify(tool.name)}(args: ${args}): Promise<${OUTPUTS[tool.name] ?? 'unknown'}>;`
  })
}

export function capResultText(text, maxChars) {
  const chars = Array.from(text)
  const budget = Math.max(0, Math.floor(maxChars))
  if (chars.length <= budget) return text
  let omitted = chars.length
  let marker
  let kept
  let previous
  do {
    previous = omitted
    marker = `\n[code-mode: ${omitted} characters omitted. Filter in code and return only what is needed instead of raw dumps.]\n`
    kept = Math.max(0, budget - marker.length)
    omitted = chars.length - kept
  } while (omitted !== previous)
  if (kept === 0) return Array.from(marker).slice(0, budget).join('')
  const head = Math.ceil(kept * 0.7)
  const tail = kept - head
  return chars.slice(0, head).join('') + marker + (tail > 0 ? chars.slice(-tail).join('') : '')
}

function capContent(content, maxChars) {
  const text = content.filter(block => block.type === 'text').map(block => block.text).join('\n')
  const capped = capResultText(text, maxChars)
  if (capped === text) return content
  let inserted = false
  return content.flatMap(block => {
    if (block.type !== 'text') return [block]
    if (inserted) return []
    inserted = true
    return [{ ...block, text: capped }]
  })
}

export class CodeModeRegistry {
  constructor(ctx, config = {}, { filterTools, filterConnectorTools } = {}) {
    this.ctx = ctx
    this.config = Config(config)
    this.filterConnectorTools = filterConnectorTools
    const runtime = ctx.ptcRuntime
    if (runtime.language !== 'typescript') throw new Error('DS Bot code-mode requires a TypeScript PTC runtime')
    this.native = new NativeToolRegistry('DS Bot code-mode native tools')
    // Preserve completion values, which the stock registry discards in favor of logs.
    this.program = new PtcToolRegistry(ctx, {
      name: RUN_CODE_NAME,
      description: 'Run a TypeScript program using the program-only tools SDK. Return a concise summary, not raw results.',
      runtime: {
        get language() { return runtime.language },
        get programFormat() { return runtime.programFormat },
        get executionInstructions() { return runtime.executionInstructions },
        get sandboxMode() { return runtime.sandboxMode },
        get timeout() { return runtime.timeout },
        get retainsState() { return runtime.retainsState },
        release: owner => runtime.release(owner),
        resolve: request => runtime.resolve({ ...request, discardCompletion: false }),
        async run(spec) {
          const result = await runtime.run(spec)
          if (result.error !== undefined || result.value === undefined) return result
          const text = typeof result.value === 'string' ? result.value : JSON.stringify(result.value)
          const last = result.output.at(-1)
          const boundary = last?.type === 'text' && !last.text.endsWith('\n') ? '\n' : ''
          return { ...result, output: [...result.output, { type: 'text', text: boundary + text }] }
        },
      },
    })
    this.programFormat = runtime.programFormat
    const bindings = scope => {
      const visible = this.native.getAll(scope)
      const admitted = this.config.mode === 'hybrid' ? visible.filter(isProgramTool) : visible
      return filterTools === undefined ? admitted : filterTools(admitted)
    }
    this.program.include({
      get: (name, scope) => {
        const selected = this.native.get(name, scope)
        return bindings(scope).includes(selected) ? selected : undefined
      },
      getAll: bindings,
    })
    const entry = this.program.get(RUN_CODE_NAME)
    // Keep DSH's runtime-dependent schema getters and PTC output projection. Core
    // finalizes content after policy and owns the ordinary root call/result events.
    this.entry = Object.create(entry, {
      finalizeContent: { value: (_exec, result) => capContent(result.content, this.config.maxResultChars) },
    })
  }

  register(tool) { return this.native.register(tool) }

  include(registry) { return this.native.include(registry) }

  get(name, scope) {
    if (name === RUN_CODE_NAME) return this.entry
    if (this.config.mode !== 'hybrid') return undefined
    const tool = this.native.get(name, scope)
    return tool !== undefined && (this.filterConnectorTools?.([tool]).includes(tool) ?? true) ? tool : undefined
  }

  getAll(scope) {
    if (this.config.mode !== 'hybrid') return [this.entry]
    const tools = this.native.getAll(scope)
    return [...(this.filterConnectorTools?.(tools) ?? tools), this.entry]
  }

  // RC.4 PTC binds flat tool names. Publish only the newly mounted MCP
  // declarations visible in this Agent's filtered program registry.
  renderMountedTools(scope, prefixes) {
    const tools = this.program.bindings(scope).filter(tool => prefixes.some(prefix => tool.name.startsWith(prefix)))
    if (tools.length === 0) return ''
    return `Script tools loaded:\n\`\`\`ts\ndeclare const tools: {\n${programDeclarations(tools).join('\n')}\n};\n\`\`\``
  }

  mount(onRootMounted) {
    const { ctx, entry, program } = this
    return ctx.effect(function* () {
      const releaseRoot = ctx.tools.setRoot(this)
      yield releaseRoot
      yield ctx.systemPrompt.section({
        name: 'tools:code-mode',
        order: ctx.systemPrompt.getSectionOrder('TOOLS_SDK'),
        interpolate: false,
        text: ({ toolStep }) => toolStep?.declares(entry)
          ? renderCompactSdk(program.bindings(toolStep.agent, toolStep), this.config.mode, this.programFormat)
          : '',
      })
      onRootMounted?.(releaseRoot, this)
    }.bind(this), 'ds-bot: code-mode root')
  }
}

export const createFallbackRegistry = () => new NativeToolRegistry()

export function apply(ctx, config, options) {
  return new CodeModeRegistry(ctx, config, options).mount(options?.onRootMounted)
}
