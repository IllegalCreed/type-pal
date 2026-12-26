import assert from 'node:assert/strict'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

// Instrument actual row transfers and signed output shifts. Neither the script's
// request nor a retained canvas is evidence that a fresh draw applied them.
const sample = 'globalThis.__baiheFieldEffects'
const reset = `${sample} = { wave:null, shift:0 }`
// Battle effects can update the last world recorder between two commits.
// Keep each observed phase and band independent of future writes.
const snapshot = `${sample} ? { wave:${sample}.wave?.slice() ?? null, shift:${sample}.shift } : null`
const sites = {
  'packages/game/src/present/present.ts': [['  advanceEffects = true,\n): void {', reset]],
  'packages/game/src/present/screen-wave.ts': [
    [
      '  if (advance) s_waveIndex = (s_waveIndex + 1) % 32',
      `if (${sample}) ${sample}.wave = [gs.wScreenWave,s_waveIndex,advance]`,
      true,
    ],
  ],
  'packages/game/src/present/screen-shake.ts': [
    [
      'indices.fill(0, (SCREEN_H - level) * SCREEN_W, SCREEN_H * SCREEN_W)',
      `if (${sample}) ${sample}.shift = -level`,
    ],
    ['indices.fill(0, 0, shift)', `if (${sample}) ${sample}.shift = level`],
  ],
  'packages/reforge/src/screen-wave.ts': [
    [
      'drawWaveRows(ctx, src, w, this.waveIndex, worldScale)',
      `if (${sample}) ${sample}.wave = [w,this.waveIndex,advancePhase]`,
    ],
  ],
  'packages/reforge/src/screen-shake-presentation.ts': [
    [
      'context.fillRect(0, shift > 0 ? 0 : canvas.height + shift, canvas.width, Math.abs(shift))',
      `if (${sample}) ${sample}.shift = shift/scale`,
    ],
  ],
  'packages/game/src/shell/bootstrap.ts': [
    ['globalThis.__palacePresentation?.commit(canvasCtx.canvas, {', `fieldMotion:${snapshot},`],
  ],
  'packages/reforge/src/main.ts': [
    ['runWithPresentationFinalizer(() => render(frameAt), abortScript)', reset, true],
    [
      'held: Boolean(sceneEntrySession.heldFrame || fadingSourceFrame || preserveClosedDialogFrame),',
      'fieldMotion:' +
        snapshot +
        ', wave:' +
        sample +
        '.wave?.[0] ?? 0, shake:Math.abs(' +
        sample +
        '.shift),',
    ],
  ],
}
export const fieldMotion = {
  name: 'baihe-field-motion',
  enforce: 'pre',
  apply: 'serve',
  transform(source, id) {
    const file = storyTraceSource(id)
    if (!Object.hasOwn(sites, file)) return null
    let code = source
    for (const [anchor, tap, before] of sites[file]) {
      assert.equal(code.split(anchor).length, 2, `${file} motion source changed: ${anchor}`)
      code = code.replace(anchor, () => (before ? `${tap}\n${anchor}` : `${anchor}\n${tap}`))
    }
    return { code, map: null }
  },
}
export function withFieldMotion(base, options) {
  const config = withPalacePresentation(base, options)
  return { ...config, plugins: [...config.plugins, fieldMotion] }
}
