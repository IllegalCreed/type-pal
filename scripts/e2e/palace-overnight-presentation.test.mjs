import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { palacePresentationObserver } from './palace-overnight-presentation.mjs'
import { readPresentedPage, storyPageKey } from './story-battle-playback.mjs'
import { liveStoryObservation } from './story-journey.mjs'

// A byte-array stand-in for drawImage misses the browser's default source-over blending.
const { Canvas } = createRequire(new URL('../../packages/game/package.json', import.meta.url))(
  'canvas',
)

function presentationHost(engine) {
  const host = { OffscreenCanvas: Canvas, btoa, performance }
  runInNewContext(palacePresentationObserver(engine, ['s020'], true), host)
  return host
}

function samplingHost() {
  const host = presentationHost('reforge')
  const canvas = new Canvas(320, 200)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const tap = host.__palacePresentation
  tap.arm()
  return { canvas, tap, clear: () => ctx.clearRect(0, 0, canvas.width, canvas.height) }
}

test('a transparent composite cannot reuse light from the backdrop sampled before it', () => {
  const { canvas, tap, clear } = samplingHost()
  tap.canvasBackdrop(canvas, false)
  clear()
  tap.commit(canvas, {})
  const { frames, pixels } = tap.read()
  const { backdrop, pixels: composite } = frames[0]
  assert.equal(pixels[backdrop], Buffer.alloc(64 * 40, 255).toString('base64'))
  assert.equal(pixels[composite], Buffer.alloc(64 * 40, 0).toString('base64'))
})

test('the after-tint sample is independent of the before-tint surface', () => {
  const { canvas, tap, clear } = samplingHost()
  const before = tap.beforeTint(canvas)
  clear()
  tap.afterTint(canvas, before)
  tap.commit(canvas, {})
  const { tintAudit } = tap.read().frames[0]
  assert.deepEqual([...tintAudit.before], [255, 255, 255])
  assert.deepEqual([...tintAudit.after], [0, 0, 0])
})

test('an unchanged Reforge caption can start waiting, freeze, then lose its cursor on release', () => {
  const host = presentationHost('reforge')
  host.__rfScene = { id: 's020' }
  const tap = host.__palacePresentation
  const canvas = new Canvas(64, 40)
  const slot = {
    slot: 'top',
    active: true,
    phase: 'typing',
    visibleText: '好',
    portraitAsset: null,
  }
  tap.arm()
  const paint = () => {
    host.__openingCauseDialogueDraw('reforge', [slot])
    tap.ink('text', '好', 44, 26)
    if (slot.active && slot.phase === 'waiting-input') tap.ink('cursor', 0, 60, 26)
    tap.commit(canvas, {})
  }
  paint()
  slot.phase = 'waiting-input'
  paint()
  tap.commit(canvas, { held: true })
  slot.active = false
  slot.phase = 'retained'
  paint()
  const { frames, dialogues } = tap.read()
  assert.equal(dialogues.length, 1)
  assert.deepEqual(
    Array.from(frames, (f) => f.dialogueWait),
    [null, 'top', 'top', null],
  )
  assert.equal(frames[1].ink, frames[2].ink)
  assert.equal(frames[0].ink, frames[3].ink)
  assert.notEqual(frames[0].ink, frames[1].ink)
})

test('indexed backdrop, final composite and recorded surface retain separate exact luminance bytes', () => {
  const host = presentationHost('game')
  const tap = host.__palacePresentation
  const canvas = new Canvas(64, 40)
  tap.arm()
  tap.indexedBackdrop({ width: 2, height: 1, indices: [0, 1] }, [[255, 0, 0]])
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#00ff00'
  ctx.fillRect(0, 0, 1, 1)
  tap.commit(canvas, {})
  ctx.fillStyle = '#0000ff'
  ctx.fillRect(0, 0, 1, 1)
  host.__e2eSceneHandoff.sample(canvas, 18, 200)
  tap.canvasBackdrop(canvas, false)
  ctx.clearRect(0, 0, 64, 40)
  tap.commit(canvas, {})
  const { pixels, frames, media } = tap.read()
  assert.equal(pixels.length, 4)
  assert.equal(media[0].native, frames[0].id)
  assert.equal(media[0].pixels, frames[1].backdrop)
  const bytes = (id) => Buffer.from(pixels[id], 'base64')
  const expected = Buffer.alloc(64 * 40)
  for (let y = 0; y < 40; y++) expected.fill(76, y * 64, y * 64 + 32)
  assert.deepEqual(bytes(frames[0].backdrop), expected)
  for (const [id, first] of [
    [frames[0].pixels, 150],
    [media[0].pixels, 29],
    [frames[1].pixels, 0],
  ]) {
    expected.fill(0)
    expected[0] = first
    assert.deepEqual(bytes(id), expected)
  }
})

test('a page is sampled before replacement only after both time floors and a second paint', async () => {
  const host = presentationHost('reforge')
  const tap = host.__palacePresentation
  const canvas = new Canvas(320, 200)
  let now = 0
  host.performance = { now: () => now }
  const box = { text: '等一下', phase: 'waiting-input' }
  const page = {
    evaluate: (sample, arg) =>
      runInNewContext(`(${sample})(afterNextPaint)`, {
        window: { __palacePresentation: tap, __defeat: { read: () => ({ state: { box } }) } },
        afterNextPaint: arg,
        performance: host.performance,
        setTimeout,
        clearTimeout,
      }),
  }
  tap.arm()
  tap.commit(canvas, {})
  const sample = readPresentedPage(page, storyPageKey(box), true)
  now = 2
  tap.beforeRefresh()
  tap.commit(canvas, {})
  now = 4
  tap.beforeRefresh()
  tap.commit(canvas, {})
  now = 6
  tap.beforeRefresh()
  tap.commit(canvas, {})
  now = 14
  tap.beforeRefresh()
  const { atMs, readyFrame, sampledFrame } = await sample
  assert.deepEqual([atMs, readyFrame, sampledFrame], [14, 0, 3])
  const changed = readPresentedPage(page, storyPageKey(box), true)
  tap.commit(canvas, {})
  box.text = '已经翻页'
  now = 30
  tap.beforeRefresh()
  await assert.rejects(changed, /changed before confirmation/u)
})

test('a continuous handoff samples the prior submission once even if the reader arms inside a refresh', () => {
  const events = new EventTarget()
  const host = {
    OffscreenCanvas: Canvas,
    btoa,
    performance,
    AbortController,
    structuredClone,
    TextEncoder,
    addEventListener: events.addEventListener.bind(events),
  }
  const observe = (id, scene) =>
    runInNewContext(
      liveStoryObservation(id, [palacePresentationObserver('reforge', [scene])], {
        diagnosticStart: id === '037',
      }),
      host,
    )
  observe('037', 's049')
  const map = {}
  host.__liveStoryMapIds.set(map, 's053')
  observe('038', 's053')
  const tap = host.__palacePresentation
  const canvas = new Canvas(320, 200)
  const draw = () => tap.world('s053', map, { x: 12, y: 24 }, {})
  tap.arm()
  draw()
  tap.commit(canvas, {})
  const seen = []
  tap.beforeRefresh()
  tap.onRefresh(() => seen.push(tap.read().frames.at(-1).id))
  draw()
  tap.commit(canvas, {})
  tap.beforeRefresh()
  assert.deepEqual(seen, [0])
  assert.equal(tap.read().errors.length, 0)
  assert.equal(tap.read().frames.length, 2)
})
