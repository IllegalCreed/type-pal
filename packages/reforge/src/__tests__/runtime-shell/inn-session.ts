import { type EntityDef, gridToPixel, spriteScreenY } from '@type-pal/content'
import { expect, onTestFinished, vi } from 'vitest'
import { loadCurrentProjectFrom } from '../../project-loader.js'
import type { SpriteDraw } from '../../render.js'
import type { CurrentSavePayload } from '../../save/types.js'
import type { WorldSpriteInput } from '../../world-scene-presentation.js'
import { installShellHost, type ShellHost } from './dom-host.js'
import { drain, key } from './driver.js'
import { type InnScenario, innProject, readInnFont } from './inn-project.js'
import { state } from './scenarios.js'

function installInnCanvas(h: ShellHost) {
  const present = h.frame
  let realNow = 0
  vi.spyOn(performance, 'now').mockImplementation(() => realNow)
  h.frame = async (dt = 100) => {
    realNow += dt
    await present(dt)
    // These external IO records are not a pixel oracle. Bound unused per-frame draw logs.
    h.draws.length = 0
  }
  vi.stubGlobal(
    'ImageData',
    class {
      readonly colorSpace = 'srgb'
      constructor(
        readonly data: Uint8ClampedArray,
        readonly width: number,
        readonly height: number,
      ) {}
    },
  )
  const contextFor = vi.mocked(HTMLCanvasElement.prototype.getContext).getMockImplementation()
  if (!contextFor) throw new Error('external Canvas IO adapter missing')
  // Extend external Canvas IO only. Script/menu/state assertions never use these blank pixels
  // as a visual oracle; the actual PAL map exercises the production foreground-mask path.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    kind,
  ) {
    const context = contextFor.call(this, kind)
    if (kind === '2d' && context) {
      Reflect.set(context, 'getTransform', () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }))
    }
    return context
  })
}

// 只观察实际提交的事件帧。高度参与纵坐标，同行的其他人物可能复用同一套图片。
function entityFrame(input: WorldSpriteInput, sprites: readonly SpriteDraw[], entity: EntityDef) {
  const definition = input.entitySprite(entity.id)
  const loaded = definition && input.loadedSprite(definition)
  if (!loaded) return null
  const x = gridToPixel(entity.pos).x
  const y = spriteScreenY(entity.pos)
  const draw = sprites.find(
    (s) => s.eventObject && s.worldX === x && s.worldY === y && loaded.frames.includes(s.frame),
  )
  return draw ? loaded.frames.indexOf(draw.frame) : null
}

async function observeInn(h: ShellHost, caseId: InnScenario) {
  const { WorldScenePresentation } = await import('../../world-scene-presentation.js')
  const visual = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const { Canvas2DRenderer } = await import('../../render.js')
  const renderScene = Canvas2DRenderer.prototype.renderScene
  let leaderSprite: string | undefined
  const escortDraws: { col: number; frame: number }[] = []
  const guestDraws: { col: number; row: number }[] = []
  const openingDraws: {
    player: { col: number; row: number; sprite: string | undefined }
    aunt: { row: number; hidden: boolean; facing: string; frame: number | null }
  }[] = []
  vi.spyOn(Canvas2DRenderer.prototype, 'renderScene').mockImplementation(function (
    this: InstanceType<typeof Canvas2DRenderer>,
    ...args
  ) {
    const start = h.draws.length
    renderScene.apply(this, args)
    // 预计算的精灵列表不能证明本帧已交给画布，排除空绘制及其它图层的提交。
    if (h.draws.length === start || visual.mock.results.at(-1)?.value !== args[3]) return
    const input = visual.mock.lastCall?.[0]
    if (!input) return
    const leader = input.party[0]
    leaderSprite = leader ? input.partyVisual(leader)?.def.id : undefined
    if (caseId === 'inn') {
      const guest = input.entities.find((e) => e.id === 'e59')
      if (guest && entityFrame(input, args[3], guest) !== null)
        guestDraws.push({ col: guest.pos.col, row: guest.pos.row })
    }
    if (caseId === 'opening') {
      const aunt = input.entities.find((e) => e.id === 'e10')
      if (!aunt) throw new Error('缺少开场 e10')
      openingDraws.push({
        player: {
          col: input.player.pos.col,
          row: input.player.pos.row,
          sprite: leaderSprite,
        },
        aunt: {
          row: aunt.pos.row,
          hidden: !input.visible(aunt),
          facing: aunt.facing ?? 'down',
          frame: entityFrame(input, args[3], aunt),
        },
      })
    }
    if (caseId === 'serve') {
      const escort = input.entities.find((e) => e.id === 'e26')
      if (!escort || escort.facing !== 'left') return
      const frame = entityFrame(input, args[3], escort)
      if (frame !== null) escortDraws.push({ col: escort.pos.col, frame })
    }
  })
  return {
    escortDraws,
    openingDraws,
    guestDraws,
    leaderSprite: () => leaderSprite,
  }
}

export async function bootInn(caseId: InnScenario, restore?: CurrentSavePayload) {
  const h = await installShellHost(restore ? '?e2e-load=/carried.save.json' : '')
  onTestFinished(() => h.close())
  installInnCanvas(h)
  const { ENGINE_CHROME } = await import('../../engine-chrome/registry.js')
  if (restore)
    h.overrides.set('/carried.save.json', async () => new Response(JSON.stringify(restore)))
  // Use the actual bundled font and production BDF parser, never a fabricated glyph table.
  h.overrides.set(ENGINE_CHROME.fontBdf, async () => new Response(await readInnFont()))
  const fixture = await innProject(caseId)
  const loaded = await loadCurrentProjectFrom(fixture.source)
  expect(loaded.sceneIds).toEqual(['s001', 's003'])
  const observed = await observeInn(h, caseId)
  await (await import('../../main.js')).bootGame(loaded, { kind: 'project', projectId: 'pal' })
  await h.frame()
  await drain()
  await h.settleIO()
  return {
    h,
    fixture,
    loaded,
    ...observed,
  }
}

export function paintedSpans(h: ShellHost) {
  return h.text.mock.calls.flatMap((call) => call[1].map((span) => span.text))
}

export async function finishDialogs(h: ShellHost, frameBudget = 160) {
  for (let step = 0; step < frameBudget && (state().script.running || state().dialogue); step++) {
    if (state().dialogue) await key(h, 'Enter')
    else {
      await h.frame(100)
      await drain()
    }
    await h.settleIO()
  }
  expect(state().script.running).toBe(false)
  expect(state().dialogue).toBe(false)
}
