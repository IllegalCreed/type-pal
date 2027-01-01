import assert from 'node:assert/strict'
import shared from '../../projects/pal/content/shared-scripts.json' with { type: 'json' }
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'
import { originalRun } from './shushan-pillar-script.mjs'
import { asset } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { ambientTasks, forestOwners } from './yangzhou-ambient.mjs'
import { bindAmbient } from './yangzhou-eaves.mjs'

// Original mono 16-bit samples at 22050 Hz, in the order of L38685..L38720.
const buffers = [
  [63, 82995],
  [64, 92880],
  [65, 94416],
  [68, 59483],
  [69, 88021],
  [70, 83046],
  [84, 32535],
  [83, 21566],
]
const samples = new Map(buffers.map(([id, n]) => [id, Math.floor((n * 48000) / 22050)]))
const varied = 'environment-sound-varied'

export function forestAudio(ctx, source, battle = false) {
  const { r, story, priorSide, recording } = ctx
  const game = r.engine === 'game'
  const tasks = game ? undefined : ambientTasks(story, priorSide?.ambientRuns)
  const emitted = []
  for (const [scene, area] of Object.entries(source.scenes)) {
    const id = forestOwners[scene]
    if (!id) continue
    const owner = area.eventObjects.find((x) => `e${x.id}` === id)
    assert.equal(owner.autoLabel, 'L_38674')
    const def = source.definitions[scene].entities.find((x) => x.id === id)
    const flow = def.behaviors.auto.default.flow
    assert.deepEqual(flow.stages.find((s) => s.id === flow.initial).body, [
      { kind: 'callScript', script: varied },
    ])
    assert.equal(shared[varied].self, 'none')
    compareAutomaticLanguages(
      sourceAutomaticLanguage(source.commands, 38674),
      authoredAutomaticLanguage(shared[varied].body),
    )
  }
  for (const q of story.causes) {
    if (q.phase !== 'command') continue
    const action = q.occurrence?.command?.command
    if (
      game
        ? q.command?.opcode !== 71 || q.channel !== 'auto'
        : action?.kind !== 'playSound' || q.occurrence.timing !== 'auto'
    )
      continue
    const sound = game ? q.command.operands[0] : asset(action.asset)
    const id = forestOwners[q.scene]
    assert(id && samples.has(sound))
    if (game) {
      const ip = 38685 + buffers.findIndex(([n]) => n === sound) * 5
      assert.deepEqual([q.actor, q.ip, q.command], [Number(id.slice(1)), ip, source.commands[ip]])
    } else tasks.verify(q, id)
    emitted.push({ scene: q.scene, id, asset: sound, atMs: q.atMs, order: q.order })
  }
  const result = bindAmbient(ctx, emitted, samples)
  if (!battle) assert.equal(bindBattleSounds(recording.events).requests.length, result.ambient.size)
  return result
}

// Ordinary map transfers here use direct selection, not the explicit
// silence in the wind jewel cutscene. Check the original hooks as well
// as the independently expected music for each visited map.
export function entryTracks(source, hooks, tracks) {
  let current = source.spec.track
  assert.equal(current, tracks[0])
  const changes = []
  for (const entry of hooks) {
    for (const ip of originalRun(source, entry)) {
      const command = source.commands[ip]
      assert.notEqual(command.opcode, 0x77, `unexpected music stop at L${ip}`)
      if (command.opcode !== 0x43) continue
      const [track] = command.operands
      assert(track > 0)
      if (track !== current) changes.push(['music-start', track])
      current = track
    }
  }
  assert.deepEqual(
    changes.map(([, track]) => track),
    compact(tracks, (n) => n).slice(1),
  )
  return changes
}
