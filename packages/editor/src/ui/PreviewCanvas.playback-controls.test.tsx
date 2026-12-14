// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { installJsdomStageSemantics } from '../__tests__/canvas-stage-test-ports.js'
import { installBrowserHardwarePorts } from '../__tests__/cursor-asset-r1/image-ports.js'
import {
  type LegalProject,
  loadLegalProject,
  stubNodeTestHost,
} from '../__tests__/cursor-asset-r1/kit.js'
import {
  type MountedPreviewCanvas,
  mountPreviewCanvas,
} from '../__tests__/preview-canvas-fixture.js'
import { flowOf, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'

let mounted: MountedPreviewCanvas | undefined
let legal: LegalProject

beforeEach(async () => {
  await stubNodeTestHost()
  installBrowserHardwarePorts()
  installJsdomStageSemantics()
  legal = await loadLegalProject('preview-controls')
})

afterEach(async () => {
  await mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function button(session: MountedPreviewCanvas, label: string): HTMLButtonElement {
  const match = session.host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!match) throw new Error(`Missing preview button ${label}`)
  return match
}

async function press(session: MountedPreviewCanvas, label: string): Promise<void> {
  await act(async () => {
    button(session, label).click()
    await settle()
  })
}

test('the first Step admits a single authored command and Pause holds the tail after the wait', async () => {
  mounted = await mountPreviewCanvas(legal, {
    flow: flowOf([
      { kind: 'setPartyFacing', facing: 'left' },
      { kind: 'wait', ms: 5_000 },
      { kind: 'setPartyFacing', facing: 'up' },
    ]),
  })
  const { sessionPlayback: playback } = mounted
  expect(button(mounted, '重置').disabled).toBe(true)

  await press(mounted, '单步')
  expect(playback.view.player.facing).toBe('left')
  expect(playback.mode).toBe('paused')
  expect(playback.activePath).toBe('main/0')
  expect(mounted.host.textContent).toContain('当前第 1 条指令')

  await press(mounted, '恢复播放')
  expect(playback.activePath).toBe('main/1')
  await press(mounted, '暂停')
  await act(async () => {
    playback.tick(5_000)
    await settle()
  })
  expect(playback.view.player.facing).toBe('left')
  expect(playback.mode).toBe('paused')

  await press(mounted, '恢复播放')
  expect(playback.view.player.facing).toBe('up')
  expect(playback.mode).toBe('done')
  await press(mounted, '重置')
  expect(playback.mode).toBe('idle')
  expect(button(mounted, '重置').disabled).toBe(true)
})

test('a scene without an authored flow can start and reset an empty preview', async () => {
  mounted = await mountPreviewCanvas(legal)
  await press(mounted, '播放')
  expect(mounted.sessionPlayback.mode).toBe('done')
  expect(mounted.sessionPlayback.stepNumber).toBe(0)
  await press(mounted, '重置')
  expect(mounted.sessionPlayback.mode).toBe('idle')
  await press(mounted, '单步')
  expect(mounted.sessionPlayback.mode).toBe('done')
  expect(mounted.sessionPlayback.stepNumber).toBe(0)
})

test('engine trial requests the focused entity landing in the same project and scene', async () => {
  const scene = legal.state.scenes?.[0]
  if (!scene) throw new Error('Expected an authored scene')
  scene.entities.push({ id: 'guide', zone: true, pos: { col: 3, row: 4, height: 0 } })
  assertProjectSaveValid(legal.state)
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  mounted = await mountPreviewCanvas(legal, { focusEntityId: 'guide' })

  await press(mounted, '引擎试玩')

  expect(open).toHaveBeenCalledTimes(1)
  const [address, target] = open.mock.calls[0] ?? []
  if (!address) throw new Error('Missing engine trial URL')
  const url = new URL(address, 'https://preview.test/')
  expect(url.pathname).toBe('/play.html')
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    project: legal.state.manifest.id,
    scene: scene.id,
    pos: '3,5',
    facing: 'up',
  })
  expect(target).toBe('_blank')
})

test('authored actor dialogue resolves its name and advances through the visible next button', async () => {
  const actor = legal.state.actors?.[0]
  if (!actor) throw new Error('Expected a registered preview actor')
  legal.state.locale = {
    ...legal.state.locale,
    [actor.name]: '旅人',
    'dialog.preview.greeting': '请进',
  }
  mounted = await mountPreviewCanvas(legal, {
    flow: flowOf([
      {
        kind: 'dialog',
        cue: {
          identity: { kind: 'actor', actor: actor.id },
          rows: [{ text: 'dialog.preview.greeting' }],
        },
      },
      { kind: 'setPartyFacing', facing: 'right' },
    ]),
  })

  await press(mounted, '播放')
  const dialog = mounted.host.querySelector('.preview-dialog')
  expect(dialog?.querySelector('.spk')?.textContent).toBe('旅人')
  expect(dialog?.textContent).toContain('请进')
  const next = [...mounted.host.querySelectorAll<HTMLButtonElement>('button')].find(
    (candidate) => candidate.textContent?.trim() === '下一句',
  )
  if (!next) throw new Error('Missing Next command in active dialogue')

  await act(async () => {
    next.click()
    await settle()
  })
  expect(mounted.sessionPlayback.mode).toBe('done')
  expect(mounted.sessionPlayback.view.player.facing).toBe('right')
})

test('预演对白绘制颜色标记，保留行分隔、字面文字和奖励行', async () => {
  legal.state.locale = {
    ...legal.state.locale,
    'preview.night': '<yellow>门外传来哭泣声．．</yellow>　<未识别>',
    'preview.replies': '怎么了？<cyan>说话</cyan><red>退开</red><redAlt>快走</redAlt>',
    'preview.item': '灵山仙芝',
  }
  mounted = await mountPreviewCanvas(legal, {
    flow: flowOf([
      {
        kind: 'dialog',
        cue: {
          identity: { kind: 'narration' },
          rows: [
            { text: 'preview.night' },
            { text: 'preview.replies' },
            { reward: { kind: 'item', itemName: 'preview.item', count: 2 } },
          ],
        },
      },
    ]),
  })
  await press(mounted, '播放')
  const text = mounted.host.querySelector('.preview-dialog .txt')
  expect(text?.textContent).toBe(
    '门外传来哭泣声．．　<未识别>\n怎么了？说话退开快走\n获得灵山仙芝 × 2',
  )
  expect(
    [...(text?.querySelectorAll('span') ?? [])].map((span) => [span.textContent, span.style.color]),
  ).toEqual([
    ['门外传来哭泣声．．', 'rgb(255, 223, 134)'],
    ['说话', 'rgb(121, 219, 186)'],
    ['退开', 'rgb(190, 73, 60)'],
    ['快走', 'rgb(150, 32, 24)'],
  ])
})
