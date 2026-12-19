/** 对作者工程中实际引用的对白查自动折行。显式分行和单行卷轴不算溢出。 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  checkAuthorDialogueCue,
  type DialogueCue,
  dialogueCuesAtNode,
  lookupText,
  resolveAuthorDialogueCue,
} from '@type-pal/content'
import { authorProjectSource } from '../../../scripts/author-project-source.js'
import { dialogTextStart, layoutLines, MAX_RIGHT } from '../src/dialog/layout.js'
import { loadAllAuthorScenes, loadCurrentProjectFrom } from '../src/project-loader.js'
import { withStableProjectRead } from '../src/project-save-state.js'
import { measureSpans, parseBdfGlyphs } from '../src/text/glyph-table.js'

const root = resolve(import.meta.dirname, '../../..')
const source = await authorProjectSource(resolve(root, 'projects/pal'))
const { project, scenes } = await withStableProjectRead(source, async () => {
  const project = await loadCurrentProjectFrom(source)
  return { project, scenes: await loadAllAuthorScenes(project) }
})
const font = resolve(root, 'data/raw/unifont-cn.bdf')
const glyphs = parseBdfGlyphs(await readFile(font, 'utf8'), font)
const text = (id: string) => lookupText(id, project.locale)

// 旧提取表的六个超宽样本在当前译文中均可单行显示。分别核位置、起点与字宽，防止漏扫。
const samples = new Map([
  ['s100/dlg.7569', [96, 192]],
  ['s143/dlg.8217', [96, 192]],
  ['s151/dlg.9198', [96, 208]],
  ['s158/dlg.8565', [80, 208]],
  ['s193/dlg.10164', [96, 208]],
  ['s198/dlg.10208', [96, 208]],
])
const violations: string[] = []
const seen = new Set<string>()
const rowCounts = { scenes: 0, sharedScripts: 0, items: 0, enemies: 0 }
type Scope = keyof typeof rowCounts
let scrollRows = 0

function checkLines(cue: DialogueCue, where: string) {
  const slot = cue.slot ?? 'bottom'
  if (slot === 'narration') {
    scrollRows += cue.rows.length
    return
  }
  const start = dialogTextStart(slot, cue.portraitLayout ?? Boolean(cue.portrait))
  for (const row of cue.rows) {
    const id = 'text' in row ? row.text : row.reward.kind
    const key = `${where}/${id}`
    const authored = layoutLines([row], glyphs, text, Number.POSITIVE_INFINITY, start)
    const rendered = layoutLines([row], glyphs, text, MAX_RIGHT, start)
    const widths = authored.map((line) => measureSpans(line.spans, glyphs))
    if (rendered.length !== authored.length || widths.some((width) => start + width > MAX_RIGHT))
      violations.push(`${key} 自动折行，起点 ${start}，各行宽 ${widths}`)
    const sample = samples.get(key)
    if (sample) {
      if (seen.has(key) || sample[0] !== start || widths.length !== 1 || sample[1] !== widths[0])
        violations.push(`${key} 样本不符，起点 ${start}，各行宽 ${widths}`)
      seen.add(key)
    }
  }
}

function scan(value: unknown, scope: Scope, where: string): void {
  if (!value || typeof value !== 'object') return
  for (const { cue } of dialogueCuesAtNode(value)) {
    checkAuthorDialogueCue(cue, where)
    rowCounts[scope] += cue.rows.length
    checkLines(resolveAuthorDialogueCue(cue, project.actorsById, where), where)
  }
  for (const child of Object.values(value)) scan(child, scope, where)
}

for (const scene of scenes) scan(scene, 'scenes', scene.id)
for (const [id, script] of Object.entries(project.authorContent.sharedScripts))
  scan(script, 'sharedScripts', `script/${id}`)
for (const item of project.authorContent.items) scan(item, 'items', `item/${item.id}`)
for (const enemy of project.authorContent.enemies) scan(enemy, 'enemies', `enemy/${enemy.id}`)
for (const key of samples.keys()) if (!seen.has(key)) violations.push(`缺少样本 ${key}`)
console.log(
  JSON.stringify(
    { scenes: scenes.length, rowCounts, scrollRows, samples: [...seen], violations },
    null,
    2,
  ),
)
if (violations.length) process.exitCode = 1
