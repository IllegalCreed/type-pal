import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { palacePresentationObserver } from './palace-overnight-presentation.mjs'

// A byte-array stand-in for drawImage misses the browser's default source-over blending.
const { Canvas } = createRequire(new URL('../../packages/game/package.json', import.meta.url))(
  'canvas',
)

function samplingHost() {
  const host = { OffscreenCanvas: Canvas, btoa, performance }
  runInNewContext(palacePresentationObserver('reforge', ['s020'], true), host)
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
