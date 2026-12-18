// Local smoke test for the bundle. Run: node build/smoke.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const bundle = join(here, '..')
const mod = await import(pathToFileURL(join(bundle, 'index.js')).href)

const providers = []
const tools = []
const disposers = []
const ctx = {
  skills: {
    registerProvider(create) {
      providers.push(create({ signal: new AbortController().signal, invalidate() {} }))
      const dispose = () => {}
      disposers.push(dispose)
      return dispose
    },
  },
  tools: {
    register(definition) {
      tools.push(definition)
      const dispose = () => {}
      disposers.push(dispose)
      return dispose
    },
  },
}
mod.apply(ctx, {})

// --- Registrations -----------------------------------------------------------
assert.equal(providers.length, 1, 'one skill provider registered')
assert.equal(providers[0].name, 'orchestra-research-skills')
assert.equal(tools.length, 1, 'exactly one tool registered')
assert.equal(tools[0].name, 'orchestra_skill')
assert.equal(disposers.length, 2)
const tool = tools[0]
assert.equal(typeof tool.execute, 'function')
assert.equal(tool.parameters.type, 'object')
assert.deepEqual(tool.parameters.required, ['action'])
assert.deepEqual(tool.parameters.properties.action.enum, ['list', 'search', 'load'])

// --- Skill provider: exactly one native skill (autoresearch) ------------------
const listed = await providers[0].list()
assert.equal(listed.complete, true)
assert.equal(listed.candidates.length, 1, 'library skills other than autoresearch are NOT in the native catalog')
const candidate = listed.candidates[0]
assert.equal(candidate.name, 'autoresearch')
assert.equal(candidate.source, 'runtime')
assert.equal(candidate.provider, 'orchestra-research-skills')
assert.equal(candidate.invocation.modelInvocable, true)
assert.ok(candidate.description.length <= 500, `description length ${candidate.description.length} fits DSH's 500-char catalog display`)
assert.equal(candidate.description, mod._inspect.manifest.skills.find((skill) => skill.name === 'autoresearch').description)
assert.equal(candidate.resourceBase.kind, 'directory')
assert.ok(statSync(candidate.resourceBase.path).isDirectory())
assert.ok(existsSync(join(candidate.resourceBase.path, 'references', 'agent-continuity.md')))
const loadedEntry = await providers[0].get(candidate, { signal: new AbortController().signal })
assert.ok(loadedEntry.content.includes('Goal + Schedule'), 'native skill body is the DSH adaptation')
assert.ok(!loadedEntry.content.includes('/loop'))
assert.ok(!loadedEntry.content.startsWith('---'), 'frontmatter is stripped from loaded content')
assert.equal(loadedEntry.name, 'autoresearch')
assert.equal(loadedEntry.provider, 'orchestra-research-skills')
assert.equal(loadedEntry.rank, undefined, 'candidate-only fields are not leaked into the definition')
assert.equal(loadedEntry.locator, undefined)

// --- Manifest integrity -------------------------------------------------------
const manifest = mod._inspect.manifest
assert.equal(manifest.skills.length, 98)
assert.equal(manifest.categories.length, 23)
assert.equal(manifest.upstream.commit, '773a52944ba4747a18bd4ae9ade53fff041adcbc')
const names = new Set()
let catalogChars = 0
for (const skill of manifest.skills) {
  assert.match(skill.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.ok(!names.has(skill.name), `duplicate ${skill.name}`)
  names.add(skill.name)
  assert.ok(skill.description.length > 0)
  catalogChars += Math.min(500, skill.description.length)
  const dir = join(bundle, 'assets', 'library', ...skill.path.split('/'))
  assert.ok(statSync(join(dir, 'SKILL.md')).isFile(), `missing SKILL.md for ${skill.name}`)
  const category = manifest.categories.find((item) => item.id === skill.category)
  assert.ok(category?.skills.includes(skill.name))
}
assert.equal(mod._inspect.entrySkill, 'autoresearch')
console.log(`manifest ok: ${manifest.skills.length} skills / ${manifest.categories.length} categories; upstream catalog would be ${catalogChars} chars`)

// --- Tool: list ---------------------------------------------------------------
const call = (args) => tool.execute(args, { signal: new AbortController().signal })
const listAll = (await call({ action: 'list' })).text
for (const id of manifest.categories.map((category) => category.id)) assert.ok(listAll.includes(id), `list missing ${id}`)
assert.ok(listAll.includes('serving-llms-vllm'))
assert.ok(listAll.includes('98 skills in 23 categories'))
const listOne = (await call({ action: 'list', category: 'fine-tuning' })).text
assert.ok(listOne.includes('03-fine-tuning (4)'))
assert.ok(!listOne.includes('12-inference-serving'))
await assert.rejects(() => call({ action: 'list', category: 'nope' }), /unknown category/)
assert.equal(tool.output.render({}, { text: listAll })[0].type, 'text')

// --- Tool: search -------------------------------------------------------------
const searchVllm = (await call({ action: 'search', query: 'vLLM serving' })).text
assert.match(searchVllm, /serving-llms-vllm/, 'vLLM search finds the serving skill')
const searchLora = (await call({ action: 'search', query: 'fine-tune LoRA', category: '03-fine-tuning', limit: 3 })).text
assert.ok(searchLora.includes('Top 3 of') || searchLora.includes('matching skills'))
assert.ok(searchLora.split('\n').length <= 8, 'search output stays bounded')
assert.ok(searchLora.includes('peft-fine-tuning') || searchLora.includes('fine-tuning-with-trl') || searchLora.includes('axolotl'))
const searchNone = (await call({ action: 'search', query: 'zzzzqqqqnotaskill' })).text
assert.match(searchNone, /No skill matched/)
await assert.rejects(() => call({ action: 'search' }), /non-empty query/)
await assert.rejects(() => call({ action: 'search', query: 'x', limit: 0 }), /limit/)
await assert.rejects(() => call({ action: 'search', query: 'x', limit: 99 }), /limit/)

// --- Tool: load ---------------------------------------------------------------
const peft = (await call({ action: 'load', name: 'peft-fine-tuning' })).text
assert.ok(peft.includes('Loaded skill: peft-fine-tuning'))
assert.ok(peft.includes('Resource directory: '))
assert.ok(peft.includes('BEGIN SKILL INSTRUCTIONS'))
assert.ok(peft.includes('PEFT'), 'actual SKILL.md body returned')
assert.ok(!peft.includes('----- END SKILL INSTRUCTIONS -----\n---'), 'no frontmatter wrapper leaked')
const adapt = (await call({ action: 'load', name: 'autoresearch' })).text
assert.ok(adapt.includes('Agent Continuity (MANDATORY — Set Up First)'))
assert.ok(adapt.includes('schedule_create'))
assert.ok(!adapt.includes('/loop'))
await assert.rejects(() => call({ action: 'load' }), /requires an exact skill name/)
await assert.rejects(() => call({ action: 'load', name: 'fine-tuning-skill' }), /unknown skill/)
await assert.rejects(() => call({ action: 'bogus' }), /action must be/)
await assert.rejects(() => call(null), /arguments must be an object/)

// --- Display resources and package manifest -----------------------------------
const pkg = JSON.parse(readFileSync(join(bundle, 'package.json'), 'utf8'))
assert.equal(pkg.name, '@local/orchestra-research-skills')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(pkg.exports['./icon'], './icon.svg')
assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
assert.equal(pkg.engines.dsh, '^0.3.0-rc.4')
for (const file of ['index.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'LICENSE', 'assets/index.json']) assert.ok(existsSync(join(bundle, file)), `missing ${file}`)
for (const locale of ['en', 'zh']) {
  const data = JSON.parse(readFileSync(join(bundle, 'locale', `${locale}.json`), 'utf8'))
  assert.ok(data.meta.title.length > 0 && data.meta.description.length > 0)
  assert.equal(data.meta.detail, undefined, 'README fallback is used; no dangling detail document')
}
const icon = readFileSync(join(bundle, 'icon.svg'), 'utf8')
assert.ok(icon.startsWith('<svg'))
assert.ok(/width="36" height="36" viewBox="0 0 36 36"/.test(icon))
for (const banned of ['<script', '<style', '<text', '<image', 'foreignObject', 'onload', 'onclick']) assert.ok(!icon.includes(banned), `icon must not contain ${banned}`)
assert.ok(Buffer.byteLength(icon) <= 256 * 1024)

console.log('smoke test passed: registrations, manifest, list/search/load, locales, icon')
