import semver from 'semver'
import host from '@deepseek-ai/dsh-tools/package.json' with { type: 'json' }

const minimum = '0.2.3-alpha.3'
const required = ['@deepseek-ai/dsh-tool-registry-native', '@deepseek-ai/dsh-tool-registry-ptc', '@deepseek-ai/dsh-ptc-runtime', '@deepseek-ai/schemastery']
const missing = required.filter(name => {
  try {
    import.meta.resolve(name)
    return false
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
    return true
  }
})
const requirement = `DS Bot code-mode requires DSH >= ${minimum}; host @deepseek-ai/dsh-tools is ${host.version}`
if (missing.length > 0 || semver.lt(host.version, minimum)) {
  const error = new Error(`${requirement}${missing.length > 0 ? `; missing packages: ${missing.join(', ')}` : ''}`)
  error.code = 'DS_BOT_CODE_MODE_UNAVAILABLE'
  throw error
}

const implementation = await import('./src/host/code-mode.js').catch(error => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
  throw new Error(`${requirement}; ${error.message}`, { cause: error })
})

export const { name, inject, Config, apply, createFallbackRegistry } = implementation
