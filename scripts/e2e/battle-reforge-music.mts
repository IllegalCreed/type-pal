import assert from 'node:assert/strict'

/** Observe the committed track, not the requested one. A later play can cancel
 * either the score read or the fade wait without stopping the audible track. */
export function observeBattleMusic(source: string, hooks: { play: string; stop: string }) {
  const played = '      player.play()\n      playingAsset = asset'
  const immediate = '        sequencer?.pause()\n        playingAsset = undefined\n        return'
  const faded = '          sequencer.pause()\n          playingAsset = undefined'
  for (const anchor of [played, immediate, faded]) {
    assert.equal(source.split(anchor).length, 2, `Reforge music commit changed: ${anchor}`)
  }
  return source
    .replace(played, `${played}\n      ${hooks.play}`)
    .replace(
      immediate,
      `        sequencer?.pause()
        if (sequencer && playingAsset !== undefined) ${hooks.stop}
        playingAsset = undefined
        return`,
    )
    .replace(
      faded,
      `          sequencer.pause()
          ${hooks.stop}
          playingAsset = undefined`,
    )
}
