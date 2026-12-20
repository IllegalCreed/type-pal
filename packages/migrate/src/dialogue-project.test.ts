import {
  checkAuthorDialogueCue,
  dialogueCuesAtNode,
  parseRichText,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorSharedScripts,
  validateLocale,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { readRegisteredProject } from './__tests__/registered-project.js'

const { scenes, readContent, defaultEntry } = readRegisteredProject('pal')
const locale = validateLocale(readContent('locale'), { allowSoftWrap: true })
const roots = {
  scenes,
  items: validateAuthorItems(readContent('items')),
  enemies: validateAuthorEnemies(readContent('enemies')),
  sharedScripts: validateAuthorSharedScripts(readContent('sharedScripts')),
}

function* descendants(node: unknown): Generator<object> {
  if (!node || typeof node !== 'object') return
  if (!Array.isArray(node)) yield node
  for (const value of Object.values(node)) yield* descendants(value)
}

function assertBalancedRichText(text: string): void {
  const tags = /<(\/)?(cyan|red|redAlt|yellow)>/g
  const expectedColors: string[] = []
  let activeColor: string | undefined
  for (const match of text.matchAll(tags)) {
    const color = match[2]!
    if (!match[1]) {
      expect(activeColor, `富文本颜色标签不可嵌套: ${text}`).toBeUndefined()
      activeColor = color
      expectedColors.push(color)
    } else {
      expect(activeColor, `富文本颜色标签闭合错误: ${text}`).toBe(color)
      activeColor = undefined
    }
  }
  expect(activeColor, `富文本颜色标签未闭合: ${text}`).toBeUndefined()
  const spans = parseRichText(text)
  if (expectedColors.length)
    expect(
      spans.flatMap((span) => (span.color ? [span.color] : [])),
      text,
    ).toEqual(expectedColors)
  expect(spans.map((span) => span.text).join('')).toBe(text.replace(tags, ''))
}

describe('PAL 对话迁移产物', () => {
  test('按登记场景、物品、敌人和共享脚本核对对白与自定义奖励提示', () => {
    const referenced = new Set<string>()
    const rewardRows = new Set<string>()
    let dialogs = 0
    let rows = 0
    for (const [source, root] of Object.entries(roots)) {
      let inSource = 0
      for (const node of descendants(root)) {
        const dialog = 'kind' in node && node.kind === 'dialog'
        const cues = dialogueCuesAtNode(node)
        if (dialog) {
          inSource++
          expect(node, source).not.toHaveProperty('line')
          expect(cues, source).toHaveLength(1)
        }
        for (const { cue, path } of cues) {
          const location = [source, ...path].join('.')
          checkAuthorDialogueCue(cue, location)
          for (const row of cue.rows) {
            // PAL 迁移得到的对白逐行指向译文，作者格式另允许结构化奖励行。
            if (!('text' in row)) throw new Error(`${location} 缺少正文引用`)
            referenced.add(row.text)
            if (dialog) rows++
            else rewardRows.add(row.text)
          }
        }
      }
      expect(inSource, source).toBeGreaterThan(0)
      dialogs += inSource
    }

    expect(dialogs).toBeGreaterThan(6_000)
    expect(rows).toBeGreaterThan(dialogs)
    // s017 同一处取物的成功提示和取空反馈。
    expect(rewardRows).toContain('dlg.1574')
    expect(rewardRows).toContain('dlg.1575')
    for (const id of referenced) {
      const text = locale[id]
      if (!Object.hasOwn(locale, id) || typeof text !== 'string')
        throw new Error(`locale 缺少 ${id}`)
      expect(text, `${id} 残留旧控制字符`).not.toMatch(/\$\d{2}|~\d{2}|["'@()\\-]/)
      expect(text, `${id} 不得用换行模拟 rows`).not.toMatch(/[\r\n]/)
      assertBalancedRichText(text)
    }
  })

  test('开场三段使用明确的逐行速度和 cue 自动推进时间', () => {
    expect(defaultEntry.scene).toBe('s000')
    const channel = scenes.find((scene) => scene.id === defaultEntry.scene)?.hooks?.onEnter
    const flow = channel?.initial ? channel.variants[channel.initial]?.flow : undefined
    const stage = flow?.stages.find((stage) => stage.id === flow.initial)
    if (!stage) throw new Error('开场场景缺少初始入场阶段')
    const dialogs = stage.body.filter((command) => command.kind === 'dialog')

    expect(dialogs.map((command) => command.cue)).toEqual([
      {
        identity: { kind: 'narration' },
        rows: [{ text: 'dlg.0', speed: 112 }],
        slot: 'center',
        autoAdvance: 342,
      },
      {
        identity: { kind: 'unbound', speaker: 'spk.李逍遥' },
        rows: [{ text: 'dlg.2', speed: 16 }],
        autoAdvance: 457,
      },
      {
        identity: { kind: 'unbound', speaker: 'spk.李逍遥' },
        rows: [
          { text: 'dlg.3', speed: 16 },
          { text: 'dlg.4', speed: 16 },
        ],
        autoAdvance: 685,
      },
    ])
  })
})
