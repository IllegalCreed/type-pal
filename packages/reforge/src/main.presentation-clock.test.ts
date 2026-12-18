// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { bootScenario, installShellHost, state } from './__tests__/runtime-shell/scenarios.js'
import type { DialogueObservation, DialogueSlotObservation } from './dialog/dialog-box.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
  for (const property of ['__tpObserve', '__rfDither', '__rfSceneEntry'])
    Reflect.deleteProperty(window, property)
})

function dialogue(): DialogueObservation | null {
  const observer: unknown = Reflect.get(window, '__tpObserve')
  if (
    !observer ||
    typeof observer !== 'object' ||
    !('readRuntime' in observer) ||
    typeof observer.readRuntime !== 'function'
  )
    throw new Error('real runtime observation missing')
  // Detached product observation only; no input or world mutation through this diagnostic.
  return observer.readRuntime().dialogue
}
function visibleDialogue(): readonly DialogueSlotObservation[] {
  const observer: unknown = Reflect.get(window, '__tpObserve')
  if (
    !observer ||
    typeof observer !== 'object' ||
    !('readRuntime' in observer) ||
    typeof observer.readRuntime !== 'function'
  )
    throw new Error('real runtime observation missing')
  return observer.readRuntime().dialogueSlots
}
function dither(): { active: boolean; step: number; pr: number; prepareMs: number | null } {
  return Reflect.get(window, '__rfDither')
}
function pauseWorld() {
  const label = [...document.querySelectorAll<HTMLLabelElement>('label')].find((candidate) =>
    candidate.textContent?.startsWith('帧步进（'),
  )
  const input = label?.querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (!input) throw new Error('real debug world-step checkbox missing')
  input.click()
  expect(input.checked).toBe(true)
}
async function harness(
  body: AuthorCommand[],
  debug = false,
  trigger: 'interact' | 'touch' = 'interact',
) {
  host = await installShellHost(debug ? '?debug' : '')
  const h = host
  let wall = 0,
    raf = 0
  vi.spyOn(performance, 'now').mockImplementation(() => wall)
  const present = h.frame
  h.frame = (dt = 100) => {
    wall += dt
    const elapsed = wall - raf
    raf = wall
    return present(elapsed)
  }
  // External Canvas data adapter. Blank pixels cannot establish visual correctness; these
  // cases assert actual production step calls, dialogue phase and awaited script completion.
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
  const first = shellScene('a')
  // Face the interaction target one step east of the entry.
  if (trigger === 'interact') first.entry.facing = 'right'
  first.entities = [
    {
      id: 'talker',
      zone: true,
      pos: { col: 3, row: 2, height: 0 },
      initialPage: 'normal',
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          trigger: 'show',
          triggerActivation: { on: trigger, range: trigger === 'touch' ? 0 : 2 },
        },
      ],
      behaviors: {
        trigger: {
          show: {
            label: 'Presentation',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'once',
              stages: [{ id: 'once', body, next: { kind: 'complete' } }],
            },
          },
        },
      },
    },
  ]
  if (trigger === 'touch') {
    const screen = document.querySelector('canvas')
    if (!screen) throw new Error('missing game canvas')
    screen.width = 1280
    screen.height = 800
    first.entities.push({
      id: 'guest',
      sprite: 'walker',
      pos: { col: 4, row: 3, height: 0 },
      facing: 'down',
      collide: false,
    })
  }
  const fixture = await bootScenario(h, {
    first,
    sharedScripts: { cancelFilm: { name: 'Cancelable presentation', self: 'none', body } },
  })
  await drain()
  const transition = await import('./dither-transition.js')
  const steps = vi.spyOn(transition, 'applyDitherPaletteTransition')
  return {
    h,
    fixture,
    steps,
    now: () => wall,
    cost: (ms: number) => {
      wall += ms
    },
    frame: async (dt: number) => {
      await h.frame(dt)
      await drain()
      await h.settleIO()
    },
    start: async () => {
      await key(h, 'Enter', 0)
      await h.settleIO()
      expect(state().script.running).toBe(true)
    },
  }
}
const cue: AuthorCommand = {
  kind: 'dialog',
  cue: {
    identity: { kind: 'unbound', speaker: 'A' },
    slot: 'bottom',
    rows: [{ text: 'AAAAAAAA', speed: 100 }],
  },
}
const tail: AuthorCommand = { kind: 'giveMoney', delta: 7 }

test('real script retains confirmed top/bottom draws until replacement, clear and root completion', async () => {
  if (cue.kind !== 'dialog') throw new Error('ordinary dialogue fixture missing')
  const top: AuthorCommand = {
    ...cue,
    cue: { ...cue.cue, slot: 'top', rows: [{ text: 'AA', speed: 0 }] },
  }
  const r = await harness([
    top,
    { kind: 'wait', ms: 100 },
    cue,
    { kind: 'wait', ms: 100 },
    { ...top, cue: { ...top.cue, rows: [{ text: 'AAAA', speed: 0 }] } },
    { kind: 'clearDialog' },
    { kind: 'wait', ms: 100 },
    top,
    tail,
  ])
  const bodyDraws = () =>
    r.h.text.mock.calls
      .filter((call) => call[2] === 44 && (call[3] === 26 || call[3] === 126))
      .map((call) => ({ text: call[1].map((span) => span.text).join(''), y: call[3] }))
  await r.start()
  await r.frame(0)
  const firstId = visibleDialogue()[0]?.presentationId
  await key(r.h, 'Enter', 0)
  r.h.text.mockClear()
  await r.frame(0)
  expect(dialogue()).toBeNull()
  expect(state().script.running).toBe(true)
  expect(visibleDialogue()).toMatchObject([
    { slot: 'top', active: false, phase: 'retained', visibleText: 'AA', presentationId: firstId },
  ])
  expect(bodyDraws()).toEqual([{ text: 'AA', y: 26 }])
  await r.frame(100)
  r.h.text.mockClear()
  await r.frame(300)
  expect(dialogue()).toMatchObject({ slot: 'bottom', phase: 'typing' })
  expect(visibleDialogue()).toMatchObject([
    { slot: 'bottom', active: true, visibleText: 'AAA' },
    { slot: 'top', active: false, visibleText: 'AA', presentationId: firstId },
  ])
  expect(bodyDraws()).toEqual([
    { text: 'AAAAAAAA', y: 126 },
    { text: 'AA', y: 26 },
  ])
  await key(r.h, 'Enter', 0) // finish typing only
  await key(r.h, 'Enter', 0) // finish bottom command only
  await r.frame(100)
  await r.frame(0)
  expect(visibleDialogue()).toMatchObject([
    { slot: 'bottom', active: false, visibleText: 'AAAAAAAA' },
    { slot: 'top', active: true, visibleText: 'AAAA' },
  ])
  expect(visibleDialogue()[1]?.presentationId).not.toBe(firstId)
  await key(r.h, 'Enter', 0)
  r.h.text.mockClear()
  await r.frame(0)
  expect(state().script.running).toBe(true)
  expect(visibleDialogue()).toEqual([])
  expect(bodyDraws()).toEqual([])
  await r.frame(100)
  await r.frame(0)
  expect(dialogue()?.slot).toBe('top')
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  expect(visibleDialogue()).toEqual([])
  r.fixture.assertInputUnchanged()
})

test('confirming centered narration fades its last submitted glyphs before the script continues', async () => {
  const r = await harness([
    {
      kind: 'dialog',
      cue: { identity: { kind: 'narration' }, slot: 'center', rows: [{ text: 'A', speed: 0 }] },
    },
    { kind: 'fade', dir: 'out', ms: 600 },
    tail,
  ])
  const ctx = document.querySelector('canvas')?.getContext('2d')
  if (!ctx) throw new Error('missing game canvas')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const world = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const read = vi.spyOn(ctx, 'getImageData')
  const put = vi.spyOn(ctx, 'putImageData')
  const fill = ctx.fillRect.bind(ctx)
  const shades: string[] = []
  vi.spyOn(ctx, 'fillRect').mockImplementation((x, y, width, height) => {
    if (x === 0 && y === 0 && width === ctx.canvas.width && height === ctx.canvas.height)
      shades.push(String(ctx.fillStyle))
    fill(x, y, width, height)
  })
  await r.start()
  await r.frame(0)
  expect(visibleDialogue()).toMatchObject([{ slot: 'center', visibleText: 'A' }])
  expect(
    r.h.draws.some(
      ({ canvas, method, args: [image, x, y] }) =>
        canvas === ctx.canvas &&
        method === 'drawImage' &&
        image instanceof HTMLCanvasElement &&
        image.width === 8 &&
        image.height === 8 &&
        x === 80 &&
        y === 40,
    ),
  ).toBe(true)
  world.mockClear()
  read.mockClear()
  await key(r.h, 'Enter', 0)
  expect(visibleDialogue()).toEqual([])
  expect(read).toHaveBeenCalledTimes(1)
  const held = read.mock.results[0]?.value
  expect(held).toBeDefined()
  expect(put.mock.lastCall?.[0]).toBe(held)
  for (let i = 0; i < 3; i++) await r.frame(100)
  expect(shades.at(-1)).toBe('rgba(0,0,0,0.500)')
  expect(put.mock.lastCall?.[0]).toBe(held)
  expect(world).not.toHaveBeenCalled()
  expect(state().world.money).toBe(50)
  for (let i = 0; i < 3; i++) await r.frame(100)
  expect(shades.at(-1)).toBe('rgba(0,0,0,1.000)')
  expect(put.mock.lastCall?.[0]).toBe(held)
  expect(state().world.money).toBe(50)
  await r.frame(0)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test('canceling a root after confirmation clears retained draws while a real wait is pending', async () => {
  if (cue.kind !== 'dialog') throw new Error('ordinary dialogue fixture missing')
  const r = await harness(
    [
      { ...cue, cue: { ...cue.cue, rows: [{ text: 'AA', speed: 0 }] } },
      { kind: 'wait', ms: 1000 },
      tail,
    ],
    true,
  )
  const run = [...document.querySelectorAll<HTMLButtonElement>('.tpd-trigger-button')].find(
    (button) => button.textContent?.includes('shared/cancelFilm'),
  )
  if (!run) throw new Error('real shared presentation trigger missing')
  run.click()
  await drain()
  await r.frame(0)
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(dialogue()).toBeNull()
  expect(visibleDialogue()).toMatchObject([{ active: false, visibleText: 'AA' }])
  const cancel = [...document.querySelectorAll<HTMLButtonElement>('.tpd-trigger-button')].find(
    (button) => button !== run && button.textContent?.includes('shared/cancelFilm'),
  )
  if (!cancel) throw new Error('real running presentation cancellation button missing')
  cancel.click()
  await drain()
  await r.frame(2000)
  expect(visibleDialogue()).toEqual([])
  expect(state().world.money).toBe(50)
  r.fixture.assertInputUnchanged()
})

test('a real scene switch clears source dialogue before the same root continues waiting', async () => {
  if (cue.kind !== 'dialog') throw new Error('ordinary dialogue fixture missing')
  const r = await harness([
    { ...cue, cue: { ...cue.cue, rows: [{ text: 'AA', speed: 0 }] } },
    { kind: 'loadScene', scene: 'b', pos: { col: 3, row: 2, height: 0 } },
    { kind: 'wait', ms: 1000 },
    tail,
  ])
  const waits = vi.spyOn(
    (await import('./cutscene-controller.js')).CutsceneController.prototype,
    'waitPassive',
  )
  const decodes = vi.spyOn(globalThis, 'createImageBitmap')
  await r.start()
  await r.frame(0)
  await key(r.h, 'Enter', 0)
  // Committing scene b precedes its fade-in. Observe the real wait registration
  // before measuring its duration; map IO can make any fixed prelude frame count wrong.
  await vi.waitFor(async () => {
    await r.frame(100)
    expect(waits.mock.calls.some(([ms]) => ms === 1000)).toBe(true)
  })
  expect(state().sceneId).toBe('b')
  expect(state().script.running).toBe(true)
  expect(visibleDialogue()).toEqual([])
  for (let frame = 0; frame < 9; frame++) await r.frame(100)
  expect(state().world.money).toBe(50)
  expect(state().script.running).toBe(true)
  await r.frame(100)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  // This root crossed scenes, so its completion also queues one real auto-save.
  // Join the thumbnail refresh before the external browser host is disposed.
  await vi.waitFor(() => expect(decodes).toHaveBeenCalledOnce())
  await decodes.mock.results[0]!.value
  await r.h.settleIO()
  r.fixture.assertInputUnchanged()
})

test.each([
  false,
  true,
])('ordinary first cue uses UI time despite accumulated long-frame lag: %s', async (lag) => {
  const r = await harness([cue, tail])
  if (lag) {
    await r.frame(3000)
    await r.frame(3000)
  }
  await r.start()
  await r.frame(0)
  expect(dialogue()).toMatchObject({ phase: 'typing', pageStartedAtMs: r.now() })
  expect(r.h.text.mock.lastCall?.[4]?.maxChars).toBe(0)
  await r.frame(300)
  expect(dialogue()?.phase).toBe('typing')
  expect(r.h.text.mock.lastCall?.[4]?.maxChars).toBe(3)
  await r.frame(500)
  expect(dialogue()?.phase).toBe('waiting-input')
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  r.fixture.assertInputUnchanged()
})

test('world single-step pause does not pause dialogue typing, input or the next script effect', async () => {
  const r = await harness([cue, tail], true)
  pauseWorld()
  await r.frame(2000)
  const position = structuredClone(state().player.pos)
  await r.start()
  await r.frame(0)
  expect(dialogue()?.phase).toBe('typing')
  await r.frame(800)
  expect(dialogue()?.phase).toBe('waiting-input')
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(state().world.money).toBe(57)
  expect(state().player.pos).toEqual(position)
  r.fixture.assertInputUnchanged()
})

test('world pause keeps legal skip and automatic tail timing on the same UI clock', async () => {
  if (cue.kind !== 'dialog') throw new Error('ordinary dialogue fixture missing')
  const r = await harness([{ ...cue, cue: { ...cue.cue, autoAdvance: 300 } }, tail], true)
  pauseWorld()
  await r.frame(2000)
  await r.start()
  await r.frame(0)
  expect(dialogue()?.phase).toBe('typing')
  await r.frame(200)
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(dialogue()?.phase).toBe('auto-advance')
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(dialogue()?.phase).toBe('auto-advance')
  await r.frame(899)
  expect(dialogue()?.phase).toBe('auto-advance')
  expect(state().world.money).toBe(50)
  await r.frame(1)
  await r.frame(0)
  expect(dialogue()).toBeNull()
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test('ordinary page skip and next-page typing retain real-time start after a lagged first cue', async () => {
  if (cue.kind !== 'dialog') throw new Error('ordinary dialogue fixture missing')
  const r = await harness([
    {
      ...cue,
      cue: {
        ...cue.cue,
        rows: Array.from({ length: 6 }, () => ({ text: 'AAAAAAAA', speed: 100 })),
      },
    },
    tail,
  ])
  await r.frame(6000)
  await r.start()
  await r.frame(0)
  expect(dialogue()).toMatchObject({ phase: 'typing', pageIndex: 0, pageCount: 2 })
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(dialogue()).toMatchObject({ phase: 'waiting-input', pageIndex: 0 })
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(dialogue()).toMatchObject({ phase: 'typing', pageIndex: 1, pageStartedAtMs: r.now() })
  await r.frame(400)
  expect(dialogue()?.phase).toBe('typing')
  await key(r.h, 'Enter', 0)
  await key(r.h, 'Enter', 0)
  await r.frame(0)
  expect(dialogue()).toBeNull()
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

const hideLandingGuest: AuthorCommand = {
  kind: 'setEntityState',
  target: { scene: 'a', entity: 'guest' },
  state: 0,
}

test('a touch draws the committed foot and its visible guest before the hide writes', async () => {
  const r = await harness([hideLandingGuest, tail], false, 'touch')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const draws = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  await r.frame(0)
  draws.mockClear()

  await key(r.h, 'ArrowRight')
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(draws.mock.lastCall?.[0].sprites.filter((sprite) => sprite.eventObject)).toHaveLength(1)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  // A static zone scans on the next world tick and starts its body on the following one.
  await r.frame(100)
  expect(draws.mock.lastCall?.[0].sprites.filter((sprite) => sprite.eventObject)).toHaveLength(1)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  expect(state().world.money).toBe(50)
  await r.frame(100)
  expect(state().world.script?.entityState.a?.guest).toBe(0)
  expect(state().world.money).toBe(57)

  await r.frame(0)
  expect(draws.mock.lastCall?.[0].sprites.filter((sprite) => sprite.eventObject)).toHaveLength(0)
  r.fixture.assertInputUnchanged()
})

test('the same touch can hide during an authored black hold and then reveal', async () => {
  const r = await harness(
    [
      { kind: 'holdScreen', color: 'black', token: 'guest-exit' },
      hideLandingGuest,
      { kind: 'revealScreen', token: 'guest-exit', ditherMs: 40 },
      tail,
    ],
    false,
    'touch',
  )
  await r.frame(0)
  await key(r.h, 'ArrowRight')
  await r.frame(100)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  expect(dither().active).toBe(false)
  await r.frame(100)
  expect(state().world.script?.entityState.a?.guest).toBeUndefined()
  await r.frame(0)
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(state().world.script?.entityState.a?.guest).toBe(0)
  expect(state().world.money).toBe(50)
  expect(dither()).toMatchObject({ active: true, step: 0 })
  await r.frame(40)
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test('normal dither keeps its forced zero frame and all 72 time-derived steps before resolving', async () => {
  const r = await harness([{ kind: 'ditherScreen', ms: 720 }, tail])
  await r.start()
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0 })
  for (let step = 1; step <= 72; step++) {
    await r.frame(10)
    expect(r.steps.mock.lastCall?.[3]).toBe(step)
    if (step < 72) expect(dither()).toMatchObject({ active: true, step, pr: step / 72 })
  }
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  r.fixture.assertInputUnchanged()
})

test('a held black screen reveals the world through submitted dither frames before the script continues', async () => {
  const r = await harness([
    { kind: 'holdScreen', color: 'black', token: 'night' },
    { kind: 'wait', ms: 100 },
    { kind: 'revealScreen', token: 'night', ditherMs: 720 },
    tail,
  ])
  const ctx = document.querySelector('canvas')?.getContext('2d')
  if (!ctx) throw new Error('missing game canvas')
  ctx.canvas.width = 4
  ctx.canvas.height = 4
  // The shell's Canvas adapter has no rasterizer. Give its world image a visible gray
  // palette sample, then let the real full-screen curtain and dither writes replace it.
  const world = 15
  let shown = -1
  vi.spyOn(ctx, 'drawImage').mockImplementation(() => {
    shown = world
  })
  vi.spyOn(ctx, 'fillRect').mockImplementation((x, y, w, h) => {
    if (
      x === 0 &&
      y === 0 &&
      w === ctx.canvas.width &&
      h === ctx.canvas.height &&
      ctx.fillStyle === 'rgba(0,0,0,1.000)'
    )
      shown = 0
  })
  vi.spyOn(ctx, 'getImageData').mockImplementation((_x, _y, w, h) => {
    const image = ctx.createImageData(w, h)
    image.data.set([shown, shown, shown, 255])
    return image
  })
  vi.spyOn(ctx, 'putImageData').mockImplementation((image) => {
    shown = image.data[0] ?? -1
  })
  await r.frame(0)
  expect(shown).toBe(world)
  await r.start()
  await r.frame(0)
  expect(shown).toBe(0)
  await r.frame(100)
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0 })
  expect(shown).toBe(0)
  await r.frame(360)
  expect(r.steps.mock.lastCall?.[3]).toBe(36)
  expect(shown).toBeGreaterThan(0)
  expect(shown).toBeLessThan(world)
  expect(state().script.running).toBe(true)
  expect(state().world.money).toBe(50)
  await r.frame(360)
  expect(r.steps.mock.lastCall?.[3]).toBe(72)
  expect(shown).toBe(world)
  expect(state().script.running).toBe(false)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test.each([
  false,
  true,
])('dither UI progress agrees with real output and finishes while gameplay lags or pauses: %s', async (paused) => {
  const r = await harness([{ kind: 'ditherScreen', ms: 720 }, tail], true)
  if (paused) pauseWorld()
  await r.frame(3000)
  await r.frame(3000)
  await r.start()
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0 })
  await r.frame(360)
  expect(dither()).toMatchObject({ active: true, step: 36, pr: 0.5 })
  expect(r.steps.mock.lastCall?.[3]).toBe(36)
  expect(state().world.money).toBe(50)
  await r.frame(360)
  expect(r.steps.mock.lastCall?.[3]).toBe(72)
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  r.fixture.assertInputUnchanged()
})

test('palette preparation cost is excluded from the existing 720ms dither budget', async () => {
  const r = await harness([{ kind: 'ditherScreen', ms: 720 }, tail])
  const transition = await import('./dither-transition.js'),
    build = transition.buildDitherPalettePlan
  vi.spyOn(transition, 'buildDitherPalettePlan').mockImplementation((...args) => {
    const result = build(...args)
    r.cost(2000) // Transparent real implementation; only model elapsed external CPU work.
    return result
  })
  await r.start()
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0, prepareMs: 2000 })
  await r.frame(0)
  expect(dither()).toMatchObject({ active: true, step: 0, pr: 0 })
  await r.frame(10)
  expect(r.steps.mock.lastCall?.[3]).toBe(1)
  await r.frame(710)
  expect(r.steps.mock.lastCall?.[3]).toBe(72)
  expect(state().world.money).toBe(57)
  r.fixture.assertInputUnchanged()
})

test.each([
  'dialog',
  'dither',
] as const)('canceling a real detached %s rejects its awaited effect and never executes the tail', async (effect) => {
  const r = await harness(
    [effect === 'dialog' ? cue : { kind: 'ditherScreen', ms: 720 }, tail],
    true,
  )
  const run = [...document.querySelectorAll<HTMLButtonElement>('.tpd-trigger-button')].find(
    (button) => button.textContent?.includes('shared/cancelFilm'),
  )
  if (!run) throw new Error('real shared presentation trigger missing')
  run.click()
  await drain()
  await r.frame(0)
  expect(effect === 'dialog' ? dialogue() !== null : dither().active).toBe(true)
  const cancel = [...document.querySelectorAll<HTMLButtonElement>('.tpd-trigger-button')].find(
    (button) => button !== run && button.textContent?.includes('shared/cancelFilm'),
  )
  if (!cancel) throw new Error('real running presentation cancellation button missing')
  cancel.click()
  await drain()
  await r.frame(2000)
  expect(dialogue()).toBeNull()
  expect(dither().active).toBe(false)
  expect(state().world.money).toBe(50)
  r.fixture.assertInputUnchanged()
})
