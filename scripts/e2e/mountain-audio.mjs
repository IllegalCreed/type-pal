import assert from 'node:assert/strict'
import { asset } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { ambientTasks, mountainOwners as owners } from './yangzhou-ambient.mjs'
import { bindAmbient } from './yangzhou-eaves.mjs'

const sources = new Map([
  [80, 38734],
  [74, 38738],
])
// The original 22050 Hz chunks have 18664 and 34126 samples.
const samples = new Map(
  [
    [80, 18664],
    [74, 34126],
  ].map(([id, n]) => [id, Math.floor((n * 48000) / 22050)]),
)
export function mountainAudio({ r, story, recording, priorSide }, source) {
  if (!Object.keys(source.scenes).some((scene) => owners[scene]))
    return { ambient: new Set(), emitted: [] }
  const game = r.engine === 'game'
  const emitted = []
  const tasks = game ? undefined : ambientTasks(story, priorSide?.ambientRuns)
  for (const q of story.causes) {
    if (q.phase !== 'command') continue
    const action = q.occurrence?.command?.command
    const sound =
      game && q.command?.opcode === 71
        ? q.command.operands[0]
        : !game && action?.kind === 'playSound'
          ? asset(action.asset)
          : undefined
    if (!sources.has(sound)) continue
    const n = owners[q.scene]
    assert(n)
    const owner = source.scenes[q.scene].eventObjects.find((a) => a.id === n)
    assert.equal(owner.autoLabel, 'L_38733')
    const ip = sources.get(sound)
    const raw = source.commands[ip]
    assert.deepEqual([raw.opcode, raw.operands], [71, [sound, 0, 0]])
    if (game) assert.deepEqual([q.actor, q.channel, q.ip, q.command], [n, 'auto', ip, raw])
    else {
      tasks.verify(q, `e${n}`)
      assert.deepEqual(action, {
        kind: 'playSound',
        asset: `sound.pal.${String(sound).padStart(3, '0')}`,
      })
    }
    emitted.push({ scene: q.scene, id: `e${n}`, asset: sound, atMs: q.atMs, order: q.order })
  }
  return bindAmbient({ recording, r, priorSide }, emitted, samples)
}

// For walking-only scenes every sound must be accounted for. During a
// fight, retain only the verified ambient cue numbers for the battle audit.
export function fieldSounds(ctx, source, other = []) {
  const { ambient, emitted } = mountainAudio(ctx, source)
  const sounds = bindBattleSounds(ctx.recording.events)
  for (const events of [sounds.requests, sounds.sounds])
    assert.deepEqual(
      events.filter((e) => !ambient.has(e.cue)).map((e) => e.asset),
      other,
    )
  return emitted
}
