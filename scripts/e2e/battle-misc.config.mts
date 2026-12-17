import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import game from './battle-game.config.mts'
import reforge from './battle-reforge.config.mts'

const engine = process.env.Q2_MISC_ENGINE
if (engine !== 'game' && engine !== 'reforge') throw new Error('Q2_MISC_ENGINE is required')
const isGame = engine === 'game'
const base = isGame ? game : reforge
const target = fileURLToPath(
  new URL(
    isGame
      ? '../../packages/game/src/present/menu/draw-player-status.ts'
      : '../../packages/reforge/src/menu/menu-box.ts',
    import.meta.url,
  ),
).replaceAll('\\', '/')
const renderer = isGame ? 'drawPlayerStatus' : 'renderMemberStatus'

function statusPanel(source: ts.SourceFile) {
  const bodies: ts.Block[] = []
  function visit(node: ts.Node) {
    if (
      (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) &&
      node.name?.getText(source) === renderer &&
      node.body
    )
      bodies.push(node.body)
    ts.forEachChild(node, visit)
  }
  visit(source)
  const body = bodies[0]
  if (bodies.length !== 1 || !body) throw new Error(`${renderer} paint anchor changed`)
  return body
}

// Record the arguments sent to the number renderers and the execution of the
// portrait blit. A loaded asset alone is not evidence that a draw took place.
function observeStatus(code: string): string {
  if (code.includes('__battleMiscStatusPaint')) throw new Error('status instrumented twice')
  const source = ts.createSourceFile(target, code, ts.ScriptTarget.Latest, true)
  const body = statusPanel(source)
  const edits: { start: number; end: number; text: string }[] = []
  const found = new Set<string>()
  function capture(label: string, node: ts.Node, text: string) {
    if (found.has(label)) throw new Error(`duplicate ${label} draw`)
    found.add(label)
    edits.push({ start: node.getStart(source), end: node.end, text })
  }
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(source)
      const args = node.arguments
      const asset = isGame ? args[1] : args[0]
      if (
        name === (isGame ? 'blitSpriteOpaque' : 'ctx.drawImage') &&
        asset?.getText(source) === (isGame ? 'portrait' : 'avatar') &&
        ts.isExpressionStatement(node.parent)
      )
        capture('portrait', node.parent, `{ ${node.getText(source)}; statusPaint.portrait = true }`)
      const value = args[1]
      if (value && isGame && name === 'drawNumber') {
        const where = args[3]?.getText(source)
        if (where === 'ROLE_CUR_HP' || where === 'ROLE_CUR_MP') {
          const stat = where === 'ROLE_CUR_HP' ? 'hp' : 'mp'
          capture(stat, value, `statusNumber('stat.${stat}', ${value.getText(source)})`)
        }
      } else if (
        value &&
        !isGame &&
        name === 'drawStatNumber' &&
        value.getText(source) === 'row.value'
      ) {
        capture('row', value, 'statusNumber(row.labelId, row.value)')
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(body)
  if (!found.has('portrait')) throw new Error(`${renderer} portrait draw changed`)
  for (const label of isGame ? ['hp', 'mp'] : ['row'])
    if (!found.has(label)) throw new Error(`${renderer} number draw changed: ${label}`)
  const start = body.getStart(source) + 1
  const end = body.end - 1
  const id = isGame ? 'roleId' : 'c.template'
  let panel = code.slice(0, end)
  for (const edit of edits.sort((a, b) => b.start - a.start))
    panel = panel.slice(0, edit.start) + edit.text + panel.slice(edit.end)
  return `${panel.slice(0, start)}
    const statusPaint = { portrait: false }
    const statusNumber = (label, value) => {
      if (label === 'stat.hp') statusPaint.hp = value
      if (label === 'stat.mp') statusPaint.mp = value
      return value
    }
  ${panel.slice(start)}
    globalThis.__battleMiscStatusPaint?.({ id: ${id}, ...statusPaint })
  ${code.slice(end)}`
}

export default {
  ...base,
  plugins: [
    ...base.plugins,
    {
      name: 'q2-battle-misc-status-paint',
      apply: 'serve' as const,
      enforce: 'pre' as const,
      transform(code: string, id: string) {
        if (id.split('?')[0]?.replaceAll('\\', '/') !== target) return null
        return { code: observeStatus(code), map: null }
      },
    },
  ],
}
