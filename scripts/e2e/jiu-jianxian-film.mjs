import assert from 'node:assert/strict'
import { storyTraceSource } from './story-trace-source.mjs'

const probe = 'globalThis.__teachingFilm'

function replace(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, `016 film probe lost native anchor: ${anchor}`)
  return source.replace(anchor, () => replacement)
}

export function teachingFilmPlugin() {
  return {
    name: 'e2e-016-native-film',
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      const file = storyTraceSource(id)
      if (file === 'packages/game/src/shell/rng-player.ts') {
        let code = replace(
          source,
          'fadeInFirstFrame(options: PlayRngOptions)',
          'fadeInFirstFrame(options: PlayRngOptions, frameIndex: number)',
        )
        code = replace(
          code,
          'for (const frame of frames) {',
          'for (const [index, frame] of frames.entries()) {\n      const frameIndex = frameIndices[index]!',
        )
        code = replace(
          code,
          'await fadeInFirstFrame(options)',
          'await fadeInFirstFrame(options, frameIndex)',
        )
        // The unscaled palette is committed both by the no-fade path
        // and by subsequent frames. The two fade sites each commit once.
        for (const [palette, sites] of [
          ['options.palette', 2],
          ['scalePalette(options.palette, 0)', 1],
          ['scalePalette(options.palette, progress)', 1],
        ]) {
          const flush = `flushToCanvas(options.fb, options.canvasCtx, ${palette})`
          assert.equal(
            code.split(flush).length - 1,
            sites,
            `016 film probe lost native anchor: ${flush}`,
          )
          code = code.replaceAll(
            flush,
            `${flush}\n    ${probe}?.gamePaint(options.canvasCtx.canvas, options.chunkIdx, frameIndex)`,
          )
        }
        return code
      }
      if (file === 'packages/game/src/shell/bootstrap.ts') {
        const code = replace(
          source,
          '    gs.suspendRaf = true\n    void playRng({',
          `    ${probe}?.start(chunkIdx, startFrame, endFrame, speed)\n    gs.suspendRaf = true\n    void playRng({`,
        )
        return replace(
          code,
          "        gs.suspendRaf = false\n        if (gs.eventCursor?.waiting === 'rng-play')",
          `        ${probe}?.end()\n        gs.suspendRaf = false\n        if (gs.eventCursor?.waiting === 'rng-play')`,
        )
      }
      if (file === 'packages/reforge/src/frame-animation-player.ts') {
        return replace(
          source,
          '      options.onFrame(frame)',
          `      options.onFrame(frame)\n      ${probe}?.queue(options.asset, frameIndex)`,
        )
      }
      if (file === 'packages/reforge/src/main.ts') {
        let code = replace(
          source,
          '      const owner = beginFrameAnimationPlayback()',
          `      ${probe}?.start(opts.asset, opts.startFrame, opts.endFrame, opts.frameRate)\n      const owner = beginFrameAnimationPlayback()`,
        )
        code = replace(
          code,
          '        frameAnimationPresentation.finishPlayback(owner, {',
          `        ${probe}?.end()\n        frameAnimationPresentation.finishPlayback(owner, {`,
        )
        code = replace(
          code,
          '    frameAnimationPresentation.reset()',
          `    frameAnimationPresentation.reset()\n    ${probe}?.clear()`,
        )
        code = replace(
          code,
          '      if (dither.output) ctx.putImageData(dither.output, 0, 0)',
          `      if (dither.output) { ctx.putImageData(dither.output, 0, 0); ${probe}?.drawDither(dither.lastStep) }`,
        )
        return replace(
          code,
          '    ctx.drawImage(frameAnimationLayerCanvas, 0, 0, canvas.width, canvas.height)',
          `    ctx.drawImage(frameAnimationLayerCanvas, 0, 0, canvas.width, canvas.height)\n    ${probe}?.layerPaint()`,
        )
      }
    },
  }
}

export function installTeachingFilm() {
  const segments = []
  const paints = []
  let pending
  let current
  let drawn
  let dither
  const paint = (asset, frame) => {
    if (paints.at(-1)?.frame !== frame || paints.at(-1)?.asset !== asset)
      paints.push({ asset, frame, atMs: performance.now() })
  }
  window.__teachingFilm = {
    start(asset, start, end, speed) {
      current = { asset, start, end: end ?? null, speed, startAtMs: performance.now() }
      segments.push(current)
    },
    end() {
      if (current) current.endAtMs = performance.now()
      current = null
    },
    queue(asset, frame) {
      pending = { asset, frame }
    },
    clear() {
      pending = null
    },
    layerPaint() {
      if (!pending) return
      drawn = pending
      paint(pending.asset, pending.frame)
    },
    takeDrawn() {
      const output = drawn
      drawn = null
      return output ?? null
    },
    drawDither(step) {
      dither = step
    },
    takeDither() {
      const output = dither
      dither = null
      return output ?? null
    },
    gamePaint(canvas, asset, frame) {
      paint(asset, frame)
      window.__palacePresentation?.commit(canvas, { film: { asset, frame }, filmWrite: true })
    },
    read() {
      return { segments, paints }
    },
  }
}
