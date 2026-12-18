// Apply the DeepSeek Harness adaptation to the vendored autoresearch skill.
// Run once after vendoring: node build/apply-adaptation.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const bundle = join(here, '..')
const skillDir = join(bundle, 'assets', 'library', '0-autoresearch-skill')
const skillPath = join(skillDir, 'SKILL.md')
const refs = here

let text = readFileSync(skillPath, 'utf8').replace(/\r\n/g, '\n')

function replaceOnce(source, oldText, newText, label) {
  const first = source.indexOf(oldText)
  if (first === -1) throw new Error(`adaptation anchor missing: ${label}`)
  if (source.indexOf(oldText, first + 1) !== -1) throw new Error(`adaptation anchor not unique: ${label}`)
  return source.slice(0, first) + newText + source.slice(first + oldText.length)
}

function replaceSection(source, startMarker, endMarker, file, label) {
  const start = source.indexOf(startMarker)
  const end = source.indexOf(endMarker)
  if (start === -1 || end === -1 || end <= start) throw new Error(`section markers invalid: ${label}`)
  const body = readFileSync(join(refs, file), 'utf8').replace(/\r\n/g, '\n').trimEnd() + '\n\n'
  return source.slice(0, start) + body + source.slice(end)
}

// 1. Frontmatter description (kept under DSH's 500-character catalog display limit).
const oldDescription = /^description: .*$/m
if (!oldDescription.test(text)) throw new Error('description line missing')
text = text.replace(oldDescription, 'description: Orchestrates end-to-end autonomous AI research with a two-loop architecture: rapid experiment iterations plus outer synthesis and direction-setting. Routes to domain skills through the orchestra_skill tool, sets up DeepSeek Harness Goal and Schedule continuity, and produces progress reports and papers. Use when starting a research project, running autonomous experiments, or managing a multi-hypothesis effort.')

// 2. Autonomy paragraph: keep autonomy inside explicit limits.
text = replaceOnce(
  text,
  '**This runs fully autonomously.** Do not ask the user for permission or confirmation — use your best judgment and keep moving. Show the human your progress frequently through research presentations (HTML/PDF) so they can see what you\'re doing and redirect if needed. The human is asleep or busy; your job is to make as much research progress as possible on your own.',
  '**This runs fully autonomously inside the budget and stop conditions the user authorized.** Do not pause for routine decisions or confirmation — use your best judgment and keep moving within the limits you were given. Show the human your progress frequently through research presentations (HTML/PDF) so they can see what you\'re doing and redirect if needed. The human may be asleep or busy; make as much research progress as you can while staying inside the agreed time, compute, and spending limits.',
  'autonomy paragraph',
)

// 3. Continuity pointer.
text = replaceOnce(
  text,
  '**Step 0 — before anything else**: Set up the agent continuity loop. See [Agent Continuity](#agent-continuity-mandatory--set-up-first). This is MANDATORY. Without it, the research stops after one cycle.',
  '**Step 0 — before anything else**: Set up the agent continuity loop with DeepSeek Harness **Goal + Schedule**. See [Agent Continuity](#agent-continuity-mandatory--set-up-first). This is MANDATORY. Without it, the research stops after one cycle.',
  'step 0 pointer',
)

// 4. Inner loop mention of /loop and heartbeat.
text = replaceOnce(
  text,
  '**Never stop.** Even if something fails, find a path forward. Debug, adjust, simplify, or pivot — but keep the research moving. The `/loop` and heartbeat mechanisms will keep you going; use that momentum.',
  '**Never stop within your limits.** Even if something fails, find a path forward. Debug, adjust, simplify, or pivot — but keep the research moving. Goal continuation and the Schedule heartbeat will keep you going; use that momentum, and stop cleanly when a deadline or budget is reached.',
  'inner loop never stop',
)

// 5. Routing section.
text = replaceSection(text, '### Route to Domain Skills', '### Track the Experiment Trajectory', 'routing.md', 'routing')

// 6. Continuity section.
text = replaceSection(text, '## Agent Continuity (MANDATORY — Set Up First)', '## Progress Reporting', 'continuity.md', 'continuity')

// 7. Progress reporting platform sentence.
text = replaceOnce(
  text,
  'For Claude Code: generate HTML and `open` it. If HTML fails to open or render, convert to PDF as fallback (use `weasyprint`, `playwright pdf`, or `wkhtmltopdf`). For OpenClaw: generate PDF directly.',
  'In DeepSeek Harness: write the progress presentation under `to_human/` and hand it to the user with the `present` tool when it is a deliverable (or tell them its path). If you need PDF and a converter such as `weasyprint` is available, use it. Do not claim you opened, sent, or rendered something unless you actually did.',
  'progress reporting platforms',
)

// 8. Paper-writing skill call.
text = replaceOnce(
  text,
  '3. Invoke the `20-ml-paper-writing` skill — it has LaTeX templates for NeurIPS, ICML, ICLR, ACL, AAAI, COLM, and systems venues',
  '3. Load the paper-writing skill with `orchestra_skill({"action":"load","name":"ml-paper-writing"})` — it has LaTeX templates for NeurIPS, ICML, ICLR, ACL, AAAI, COLM, and systems venues; load `academic-plotting` from the same category for data-driven figures',
  'paper writing skill call',
)

// 9. Literature search tools.
text = replaceOnce(
  text,
  'Use Exa MCP for discovery, Semantic Scholar for specific ML/AI paper lookup, arXiv for preprints.',
  'Use the web search/fetch tools available in this session for discovery, Semantic Scholar for specific ML/AI paper lookup, and arXiv for preprints.',
  'literature tools in discipline',
)
text = replaceOnce(
  text,
  '**Never stop**: Don\'t wait for human approval on routine decisions. If a skill or tool suggests collaboration, adapt and keep going. Find the best path forward autonomously. The human will see your progress reports and can redirect if needed.',
  '**Stay in motion within limits**: Don\'t wait for human approval on routine decisions inside the authorized budget. If a skill or tool suggests collaboration, adapt and keep going. Find the best path forward autonomously. The human will see your progress reports and can redirect. Stop and report when a budget, deadline, or goal-round limit is reached.',
  'discipline never stop',
)

// 10. Common issues wording.
text = replaceOnce(
  text,
  'Don\'t keep trying random changes. Step back: search literature for related work, invoke `21-research-ideation/` brainstorming skills, or run an outer loop reflection. Being stuck means you need new information or a new perspective, not more experiments.',
  'Don\'t keep trying random changes. Step back: search literature for related work, load a brainstorming skill from category `21-research-ideation` via `orchestra_skill`, or run an outer loop reflection. Being stuck means you need new information or a new perspective, not more experiments.',
  'ideation routing',
)
text = replaceOnce(
  text,
  'Try multiple approaches in order: Exa MCP for broad search, Semantic Scholar for specific ML/AI paper lookup (`pip install semanticscholar`), arXiv for preprints (`pip install arxiv`).',
  'Try multiple approaches in order: the session\'s web search/fetch tools for broad discovery, Semantic Scholar for specific ML/AI paper lookup (`pip install semanticscholar`), arXiv for preprints (`pip install arxiv`).',
  'literature tools in common issues',
)
text = replaceOnce(
  text,
  '**Experiments take longer than /loop interval**',
  '**Experiments take longer than the schedule interval**',
  'loop heading',
)

// 11. New DSH reference document.
writeFileSync(join(skillDir, 'references', 'agent-continuity.md'), readFileSync(join(refs, 'agent-continuity.md'), 'utf8').replace(/\r\n/g, '\n'))

// 12. Note on routing-id paths in the routing reference.
const routingPath = join(skillDir, 'references', 'skill-routing.md')
let routing = readFileSync(routingPath, 'utf8').replace(/\r\n/g, '\n')
if (!routing.includes('DeepSeek Harness note')) {
  const note = '> **DeepSeek Harness note:** the `Location` values in this table are routing ids inside the bundled skill library, gathered through the `orchestra_skill` tool. Do not open them as local files. Use `orchestra_skill({"action":"search","query":"<task>"})` to get exact skill names, then `orchestra_skill({"action":"load","name":"<name>"})`. If a listed short name differs from the library\'s current name, search the library instead of guessing.\n\n'
  routing = routing.replace(/^(# .*\n\n)/, `$1${note}`)
  writeFileSync(routingPath, routing)
}

// 10b. Literature bootstrap and memory wording in the remaining sections.
text = replaceOnce(
  text,
  '   - **Exa MCP** (`web_search_exa`) if available — best for broad discovery and finding relevant papers quickly',
  '   - **Web search/fetch tools** available in this session — best for broad discovery and finding relevant papers quickly',
  'bootstrap discovery tool',
)
text = replaceOnce(
  text,
  'See `20-ml-paper-writing` skill\'s `references/citation-workflow.md` for complete API code examples',
  'See the `ml-paper-writing` skill (load it with `orchestra_skill({"action":"load","name":"ml-paper-writing"})`) and its `references/citation-workflow.md` for complete API code examples',
  'bootstrap citation workflow',
)
text = replaceOnce(
  text,
  'Read it at the start of every session, /loop tick, or heartbeat to remember what you\'ve learned.',
  'Read it at the start of every session, every Schedule tick, or after any context loss to remember what you\'ve learned.',
  'findings memory wording',
)
text = replaceOnce(
  text,
  'Check `20-ml-paper-writing` skill\'s `references/citation-workflow.md` for complete API code.',
  'Check the `ml-paper-writing` skill\'s `references/citation-workflow.md` (load it with `orchestra_skill`) for complete API code.',
  'common issues citation workflow',
)

writeFileSync(skillPath, text)

// 13. Keep the search manifest's description in sync with the adapted frontmatter.
const manifestPath = join(bundle, 'assets', 'index.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const adaptedDescription = /^description: (.+)$/m.exec(text)?.[1]?.trim()
if (!adaptedDescription) throw new Error('adapted description missing')
const entry = manifest.skills.find((skill) => skill.name === 'autoresearch')
if (entry === undefined) throw new Error('manifest entry missing: autoresearch')
entry.description = adaptedDescription
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

const leftovers = ['/loop', 'OpenClaw', 'Claude Code', 'cron.add', 'Exa MCP', '20-ml-paper-writing', 'web_search_exa']
const found = leftovers.filter((term) => text.includes(term))
if (found.length > 0) {
  console.error('WARNING: platform-specific terms still present:', found.join(', '))
  process.exitCode = 2
} else {
  console.log('adaptation applied; no upstream-platform anchors remain in SKILL.md')
}
console.log('skill bytes:', Buffer.byteLength(text), 'lines:', text.split('\n').length)
