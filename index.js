/**
 * Orchestra AI Research Skills for DeepSeek Harness.
 *
 * The bundle vendors the 98-skill Orchestra AI Research library, but it does NOT register all
 * of them in the DSH skill catalog. Only the adapted `autoresearch` orchestrator is a native
 * skill. The rest of the library is reachable on demand through the `orchestra_skill` tool
 * (list / search / load), so a session pays one skill description and one tool definition
 * instead of a 98-description catalog.
 */
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'orchestra-research-skills'
export const inject = ['skills', 'tools']

const HERE = dirname(fileURLToPath(import.meta.url))
const LIBRARY_ROOT = join(HERE, 'assets', 'library')
const MANIFEST_PATH = join(HERE, 'assets', 'index.json')
const PROVIDER_NAME = 'orchestra-research-skills'
const ENTRY_SKILL = 'autoresearch'

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'))
const skillByName = new Map(manifest.skills.map((skill) => [skill.name, skill]))
const categoriesById = new Map(manifest.categories.map((category) => [category.id, category]))
const entrySkill = skillByName.get(ENTRY_SKILL)
if (entrySkill === undefined) throw new Error('orchestra-research-skills: bundled manifest has no autoresearch skill')

/** Absolute directory of a skill's SKILL.md, as a forward-slash path for display. */
function skillDirectory(skill) {
  return join(LIBRARY_ROOT, ...skill.path.split('/'))
}

function toDisplayPath(path) {
  return path.split(sep).join('/')
}

/** Remove the YAML frontmatter that the skill registry already consumes as metadata. */
export function stripFrontmatter(raw) {
  const match = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(raw)
  return (match === null ? raw : raw.slice(match[0].length)).trim()
}

function skillBodyPath(skill) {
  return join(skillDirectory(skill), 'SKILL.md')
}

async function readSkillBody(skill, signal) {
  const raw = await readFile(skillBodyPath(skill), { encoding: 'utf8', signal })
  return stripFrontmatter(raw)
}

function normalizeCategoryFilter(filter) {
  if (filter === undefined || filter === null) return ''
  if (typeof filter !== 'string') throw new Error('category must be a string')
  return filter.trim().toLowerCase().replace(/^\/+|\/+$/g, '')
}

/** Accept a full category id or any distinctive substring such as `fine-tuning`. */
function categoryMatches(categoryId, filter) {
  if (filter === '') return true
  return categoryId.toLowerCase().includes(filter)
}

function resolveCategoryIds(filter) {
  const normalized = normalizeCategoryFilter(filter)
  if (normalized === '') return manifest.categories.map((category) => category.id)
  const ids = manifest.categories.map((category) => category.id).filter((id) => categoryMatches(id, normalized))
  if (ids.length === 0) {
    throw new Error(`unknown category "${filter}". Available categories: ${manifest.categories.map((category) => category.id).join(', ')}`)
  }
  return ids
}

function listText(categoryFilter) {
  const ids = resolveCategoryIds(categoryFilter)
  const lines = [
    `Orchestra AI Research Skills — ${manifest.skills.length} skills in ${manifest.categories.length} categories (bundled library, upstream commit ${manifest.upstream.commit.slice(0, 12)}, MIT).`,
    '',
  ]
  for (const id of ids) {
    const category = categoriesById.get(id)
    lines.push(`- ${id} (${category.count}): ${category.skills.join(', ')}`)
  }
  lines.push('', 'Call action "search" with task keywords to find a skill, then action "load" with an exact name for its full instructions. "search" also accepts an optional category filter.')
  return lines.join('\n')
}

const SEARCH_STOP_WORDS = new Set(['a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'how', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'this', 'to', 'use', 'using', 'with', 'what', 'when', 'which', 'skill', 'skills', 'library'])

function tokenize(query) {
  return [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 1 && !SEARCH_STOP_WORDS.has(token)))]
}

/** Rank library skills against task keywords. Pure, bounded, and independent of model-visible state. */
export function searchSkills(query, options = {}) {
  if (typeof query !== 'string' || query.trim() === '') throw new Error('search requires a non-empty query string')
  const limitInput = options.limit === undefined ? 8 : options.limit
  if (!Number.isInteger(limitInput) || limitInput < 1 || limitInput > 20) throw new Error('limit must be an integer from 1 to 20')
  const allowedCategories = options.category === undefined ? null : new Set(resolveCategoryIds(options.category))
  const text = query.trim().toLowerCase()
  const tokens = tokenize(query)
  if (tokens.length === 0) tokens.push(text)
  const scored = []
  for (const skill of manifest.skills) {
    if (allowedCategories !== null && !allowedCategories.has(skill.category)) continue
    const name = skill.name.toLowerCase()
    const description = skill.description.toLowerCase()
    const category = skill.category.toLowerCase()
    let score = 0
    if (name === text) score += 100
    else if (name.includes(text)) score += 40
    for (const token of tokens) {
      if (name.includes(token)) score += 14
      if (category.includes(token)) score += 6
      if (description.includes(token)) score += 4
    }
    if (score > 0) scored.push({ skill, score })
  }
  scored.sort((a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name))
  return { total: scored.length, hits: scored.slice(0, limitInput).map(({ skill, score }) => ({ name: skill.name, category: skill.category, description: skill.description, score })) }
}

function searchText(query, options) {
  const result = searchSkills(query, options)
  if (result.total === 0) {
    return `No skill matched "${query.trim()}". Try fewer or different keywords, call action "list" to see all category ids and names, or drop the category filter.`
  }
  const shown = result.hits.length
  const lines = [`Top ${shown} of ${result.total} matching skills for "${query.trim()}" (titles and summaries only — load one for its full instructions):`]
  for (const hit of result.hits) {
    const summary = hit.description.length > 300 ? `${hit.description.slice(0, 299)}…` : hit.description
    lines.push(`- ${hit.name} [${hit.category}] — ${summary}`)
  }
  lines.push('', 'Call action "load" with the exact name for the full skill and its resource directory.')
  return lines.join('\n')
}

async function loadText(skillName, signal) {
  if (typeof skillName !== 'string' || skillName.trim() === '') throw new Error('load requires an exact skill name (use action "list" or "search" to find one)')
  const wanted = skillName.trim()
  const skill = skillByName.get(wanted)
  if (skill === undefined) {
    const similar = manifest.skills.map((item) => item.name).filter((item) => item.includes(wanted.toLowerCase()) || wanted.toLowerCase().includes(item)).slice(0, 5)
    const hint = similar.length > 0 ? ` Did you mean: ${similar.join(', ')}?` : ''
    throw new Error(`unknown skill "${wanted}".${hint} Use action "search" or "list" to find the exact kebab-case name.`)
  }
  const body = await readSkillBody(skill, signal)
  const resourceDir = toDisplayPath(skillDirectory(skill))
  return [
    `Loaded skill: ${skill.name}`,
    `Category: ${skill.category}`,
    `Resource directory: ${resourceDir}`,
    'Resolve relative paths cited below (references/…, templates/…, scripts/…) against the resource directory.',
    'Source: Orchestra-Research/AI-Research-SKILLs, MIT license, vendored into this DeepSeek Harness bundle.',
    '',
    '----- BEGIN SKILL INSTRUCTIONS -----',
    body,
    '----- END SKILL INSTRUCTIONS -----',
  ].join('\n')
}

const TOOL_NAME = 'orchestra_skill'
const TOOL_DESCRIPTION = 'Search and load the bundled Orchestra AI Research Skills library: 98 curated AI/ML research and engineering skills in 23 categories (training, post-training, inference, evaluation, RAG, agents, multimodal, paper writing, autoresearch). Use action "search" with task keywords to find skills, "load" with an exact name to get full instructions plus a resource directory for its references and templates, and "list" for all categories and names. Most of the library is not in the native skill catalog; load a skill here when a task needs its guidance.'
const TOOL_PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'search', 'load'],
      description: 'list = categories and skill names; search = rank skills by task keywords; load = full instructions for one exact skill name.',
    },
    query: {
      type: 'string',
      description: 'Task keywords for search, e.g. "LoRA fine-tuning" or "vLLM serving". Required for search.',
    },
    name: {
      type: 'string',
      description: 'Exact kebab-case skill name for load, taken from list or search results.',
    },
    category: {
      type: 'string',
      description: 'Optional category id or distinctive part of it, e.g. "03-fine-tuning"; filters list and search.',
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 20,
      description: 'Maximum search hits to return (default 8, max 20). Not used by list or load.',
    },
  },
  required: ['action'],
  additionalProperties: false,
}
const TOOL_OUTPUT = {
  schema: {
    type: 'object',
    properties: { text: { type: 'string' } },
    required: ['text'],
    additionalProperties: false,
  },
  render: (_args, value) => [{ type: 'text', text: value.text }],
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Register the single native `autoresearch` skill and the `orchestra_skill` on-demand library tool.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context carrying `skills` and `tools`
 */
export function apply(ctx) {
  const entryPath = skillBodyPath(entrySkill)
  const entryDir = toDisplayPath(skillDirectory(entrySkill))

  ctx.skills.registerProvider((control) => ({
    name: PROVIDER_NAME,
    async list() {
      return {
        candidates: [{
          name: entrySkill.name,
          description: entrySkill.description,
          invocation: { modelInvocable: true, userInvocable: true },
          provider: PROVIDER_NAME,
          source: 'runtime',
          rank: 450,
          resourceBase: { kind: 'directory', path: entryDir },
          locator: entryPath,
        }],
        complete: true,
      }
    },
    async get(candidate, options) {
      if (candidate.name !== ENTRY_SKILL) return undefined
      let raw
      try {
        raw = await readFile(entryPath, { encoding: 'utf8', signal: options?.signal })
      } catch (error) {
        if (options?.signal?.aborted !== true) control.invalidate()
        throw error
      }
      const { rank: _rank, locator: _locator, ...summary } = candidate
      return { ...summary, content: stripFrontmatter(raw) }
    },
  }))

  const tool = {
    name: TOOL_NAME,
    description: TOOL_DESCRIPTION,
    parameters: TOOL_PARAMETERS,
    output: TOOL_OUTPUT,
    timeoutMs: 30_000,
    isConcurrencySafe: () => true,
    async execute(input, exec) {
      const args = input
      if (args === null || typeof args !== 'object' || Array.isArray(args)) throw new Error('orchestra_skill: arguments must be an object with an "action"')
      const { action } = args
      const signal = exec?.signal
      if (action === 'list') {
        return { text: listText(args.category) }
      }
      if (action === 'search') {
        return { text: searchText(args.query, { category: args.category, limit: args.limit }) }
      }
      if (action === 'load') {
        return { text: await loadText(args.name, signal) }
      }
      throw new Error(`orchestra_skill: action must be "list", "search", or "load" (received ${JSON.stringify(action)})`)
    },
  }
  ctx.tools.register(tool)
}

/** Read-only introspection used by build checks; not part of the plugin contract. */
export const _inspect = {
  manifest,
  providerName: PROVIDER_NAME,
  entrySkill: ENTRY_SKILL,
  libraryRoot: LIBRARY_ROOT,
  /** Resolve an absolute asset path relative to the bundle root, refusing to escape it. */
  assetPath(relativePath) {
    const resolved = join(HERE, relativePath)
    if (relative(HERE, resolved).startsWith('..')) throw new Error('asset path escapes the bundle')
    return resolved
  },
  errorMessage,
}
