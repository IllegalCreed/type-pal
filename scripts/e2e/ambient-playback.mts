import assert from 'node:assert/strict'
import type { Plugin } from 'vite'

// Observe the native last-SFX rejection itself. A second request within
// one buffer duration isn't proof: another sound could have intervened.
export const ambientPlayback: Plugin = {
  name: 'story-same-sound-decision',
  enforce: 'pre',
  transform(source, id) {
    const file = id.split('?')[0]
    const game = file.endsWith('/game/src/shell/audio.ts')
    if (!game && !file.endsWith('/reforge/src/audio/sfx.ts')) return null
    const guard = game
      ? 'if (!sfxDedup.tryPlay(soundId)) return'
      : 'if (buffer === undefined || this.lastSfx === asset) return false'
    const cue = game ? '__battleGameCue' : '__battleAudioCueId'
    assert(source.includes(`const ${cue} =`), 'missing native cue tap')
    assert.equal(source.split(guard).length, 2)
    const tapped = game
      ? "if (!sfxDedup.tryPlay(soundId)) { globalThis.__defeat?.event('sfx-duplicate', {cue:__battleGameCue,asset:soundId}); return }"
      : "if (buffer === undefined) return false; if (this.lastSfx === asset) { globalThis.__defeat?.event('sfx-duplicate', {cue:__battleAudioCueId,asset:Number(asset.split('.').at(-1))}); return false }"
    return { code: source.replace(guard, tapped), map: null }
  },
}
