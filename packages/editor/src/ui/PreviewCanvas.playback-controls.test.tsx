// @vitest-environment jsdom
import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { installManualAnimationFrames } from '../__tests__/animation-frames.js'
import { buttonByText, pickCombobox } from '../__tests__/form-gestures.js'
import {
  type MountedPreviewCanvas,
  previewCanvasProject,
  readyPreviewCanvas,
} from '../__tests__/preview-canvas-fixture.js'
import { dialogue, flowOf, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import type { LegalProject } from './__tests__/authoring-project-fixture.js'

let legal: LegalProject

beforeEach(async () => {
  legal = await previewCanvasProject('preview-controls')
})

function button(session: MountedPreviewCanvas, label: string): HTMLButtonElement {
  return buttonByText(session.host, label)
}

async function press(session: MountedPreviewCanvas, label: string): Promise<void> {
  await act(async () => {
    button(session, label).click()
    await settle()
  })
}

test('the first Step admits a single authored command and Pause holds the tail after the wait', async () => {
  const frames = installManualAnimationFrames()
  const mounted = await readyPreviewCanvas(legal, {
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
    // The first frame can predate the effect. It must not extend an in-flight wait.
    frames.pump()
    playback.tick(4_999)
    expect(playback.tick(1)).toBe(true)
    expect(playback.tick(0)).toBe(false)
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
  const mounted = await readyPreviewCanvas(legal)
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
  const mounted = await readyPreviewCanvas(legal, { focusEntityId: 'guide' })

  await press(mounted, '引擎试玩')

  expect(open).toHaveBeenCalledTimes(1)
  const [address, target] = open.mock.calls[0] ?? []
  if (!address) throw new Error('Missing engine trial URL')
  const url = new URL(address, 'https://preview.test/')
  expect(url.pathname).toBe('/play.html')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    project: legal.state.manifest.id,
    'save-workspace': '11111111-1111-4111-8111-111111111111',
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
  const mounted = await readyPreviewCanvas(legal, {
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
  const mounted = await readyPreviewCanvas(legal, {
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

test('toolbar follows the selected step and renamed actor, and applies the selected speed', async () => {
  const scene = legal.state.scenes[0]!
  const leader = {
    id: 'e59',
    label: '苗人头领',
    sprite: 'hero',
    pos: { col: 0, row: 0, height: 0 },
  }
  scene.entities.push(leader)
  assertProjectSaveValid(legal.state)
  const mounted = await readyPreviewCanvas(legal, {
    cursor: { kind: 'stage', stage: 'second' },
    flow: {
      kind: 'stages',
      initial: 'first',
      stages: [
        { id: 'first', body: [] },
        {
          id: 'second',
          label: '走到房门',
          body: [
            {
              kind: 'branch',
              cond: { kind: 'flag', flag: 'move', is: true },
              then: [{ kind: 'moveParty', to: { col: 3, row: 4, height: 0 }, speed: 'normal' }],
            },
            { kind: 'teleportParty', pos: { col: 9, row: 0, height: 0 } },
            {
              kind: 'moveEntity',
              target: { scene: scene.id, entity: 'e59' },
              to: { col: 3, row: 4, height: 0 },
              speed: 'normal',
            },
          ],
        },
      ],
    },
  })
  const { host } = mounted
  const toolbar = host.querySelector<HTMLElement>('[role="toolbar"][aria-label="演出预览控制"]')
  expect(toolbar).not.toBeNull()
  expect(toolbar?.querySelector('.pv-btn, .pv-speed')).toBeNull()
  expect(toolbar?.querySelectorAll('.ds-toolbar__group')).toHaveLength(1)
  expect(toolbar?.querySelector('.preview-toolbar__trailing')).not.toBeNull()
  const legend = host.querySelector('[role="note"][aria-label="移动轨迹"]')
  expect(legend?.textContent).toContain('轨迹 · 步骤 2 · 走到房门')
  expect(legend?.textContent).not.toContain('编排参考')
  expect(legend?.textContent).not.toContain('菱形节点')
  expect(legend?.textContent).toContain('主角队伍')
  expect(legend?.textContent).toContain('苗人头领 · e59')
  leader.label = '苗人头领（进房）'
  await mounted.refreshScene()
  expect(host.querySelector('[aria-label="移动轨迹"]')).toBe(legend)
  expect(legend?.textContent).toContain('苗人头领（进房） · e59')
  expect(legend?.textContent).not.toContain('苗人头领 · e59')
  expect(legend?.textContent).toContain('┄ 条件/动态')
  expect(legend?.textContent).toContain('◇ 瞬移')
  expect(legend?.getAttribute('title')).toContain('非避障路径')
  expect(legend?.getAttribute('title')).toContain('菱形节点')
  expect(legend?.querySelector('button')).toBeNull()
  const fitButton = [...toolbar!.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent === '显示完整轨迹',
  )!
  expect(fitButton).toBeDefined()
  await act(async () => fitButton.click())
  const recenter = toolbar?.querySelector<HTMLButtonElement>('[aria-label="回正视图"]')
  expect(recenter).not.toBeNull()
  expect(host.querySelector('.preview-stage button')).toBeNull()
  await act(async () => recenter?.click())
  expect(toolbar?.querySelector('[aria-label="回正视图"]')).toBeNull()

  const speed = button(mounted, '预览速度')
  expect(speed.classList.contains('ds-select--compact')).toBe(true)
  await pickCombobox(speed, '2×')
  expect(mounted.sessionPlayback.speed).toBe(2)
  expect(speed.textContent).toBe('2×')
  await act(async () => speed.click())
  const list = document.getElementById(speed.getAttribute('aria-controls')!)
  expect(list?.querySelector('[role="option"][aria-selected="true"]')?.textContent).toBe('2×')
  await act(async () => speed.click())
  await press(mounted, '单步')
  expect(mounted.sessionPlayback.activePath).toBe('second/0')
})

test('confirmation holds the question, defaults to no, and runs only the chosen branch', async () => {
  const mounted = await readyPreviewCanvas(legal, {
    flow: flowOf([
      dialogue('要选择「是」吗？'),
      {
        kind: 'confirm',
        onYes: [{ kind: 'setPartyFacing', facing: 'left' }],
        onNo: [{ kind: 'setPartyFacing', facing: 'right' }],
      },
    ]),
  })
  const { host, sessionPlayback: playback } = mounted
  const openPrompt = async () => {
    await press(mounted, '播放')
    await press(mounted, '下一句')
    return { no: button(mounted, '否'), yes: button(mounted, '是') }
  }
  const key = async (target: HTMLButtonElement, key: string) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    await act(async () => {
      target.dispatchEvent(event)
      await settle()
    })
    expect(event.defaultPrevented).toBe(true)
  }
  const { no, yes } = await openPrompt()
  const group = host.querySelector('fieldset.preview-confirm-actions')
  expect(group?.querySelector('legend')?.textContent).toBe('脚本二选一')
  expect([...(group?.querySelectorAll('button') ?? [])]).toEqual([no, yes])
  expect([no, yes].every((button) => button.classList.contains('ds-button'))).toBe(true)
  expect(host.querySelector('.preview-dialog .txt')?.textContent).toBe('要选择「是」吗？')
  expect(button(mounted, '单步').disabled).toBe(true)
  expect(document.activeElement).toBe(no)
  await key(no, 'ArrowRight')
  expect(playback.view.confirm?.selectedYes).toBe(true)
  await key(no, 'Enter')
  expect(playback.view.player.facing).toBe('left')
  expect(playback.mode).toBe('done')
  expect(host.querySelector('.preview-dialog')).toBeNull()

  const second = await openPrompt()
  await key(second.no, 'ArrowRight')
  await key(second.yes, 'Escape')
  expect(playback.view.player.facing).toBe('right')
  await openPrompt()
  await press(mounted, '是')
  expect(playback.view.player.facing).toBe('left')
  await openPrompt()
  await press(mounted, '否')
  expect(playback.view.player.facing).toBe('right')
})
