import assert from 'node:assert/strict'
import { inspectRepeatEvidence, readRepeatEvidence } from './jade-repeat-compare.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { walkEvents } from './suzhou-city-paths.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'

const results = []
for (const [i, engine] of ['game', 'reforge'].entries()) {
  const findings = []
  const source = await caveSource(
    ['s056'],
    [{ scene: 's056', first: 11802, last: 11804, initialSlot: 'top' }],
  )
  const read = () => readRepeatEvidence(process.argv[2 + i], engine, source, findings)
  const { issue, original, ...data } = await (i ? withCheckpointAncestors(read) : read())
  const ctx = { ...structuredClone(data), issue, original }
  const audit = () => {
    const value = inspectRepeatEvidence(ctx, source)
    assert.deepEqual(findings, [])
    return value
  }
  const baseline = audit()
  const stop = ctx.rows.find((r) => r.id === baseline.side.pages[0].frame)
  const cast = (q, id) => q.cast.find((a) => a.id === id)
  const negative = (name, obj, k, value) => {
    const saved = obj[k]
    assert.notDeepEqual(value, saved)
    obj[k] = value
    let diagnostic
    try {
      audit()
    } catch (error) {
      if (error.code !== 'ERR_ASSERTION') throw error
      diagnostic = error.message.slice(0, 130)
    } finally {
      obj[k] = saved
      findings.length = 0
    }
    assert(diagnostic, `${engine} controls did not reject ${name}`)
    assert.deepEqual(audit(), baseline)
    results.push({ engine, name, diagnostic, restored: true })
  }
  const steps = walkEvents(ctx.story, 'e939')
  negative('monk-wrong-first-step', steps[0].state.position, 0, steps[0].state.position[0] + 1)
  negative('monk-extra-beat', steps[2], 'tick', steps[2].tick + 1)
  const resume = steps[baseline.side.monk.stop.steps]
  negative('monk-no-resume', resume.state, 'position', resume.before.position)
  negative('monk-phantom-commit', steps.at(-1).state, 'position', steps.at(-1).before.position)
  negative('wrong-conversation-pose', cast(stop, 'e939'), 'frame', 7)
  negative('wrong-follower', cast(stop, 'party-member-1').position, 0, 999)
  negative('wrong-follower-frame', cast(stop, 'party-member-2'), 'frame', 6)
  negative('stale-camera', stop.world.camera, 1, stop.world.camera[1] + 8)
  negative('black-dialogue', stop, 'backdropBlack', true)
  negative(
    'wrong-music',
    ctx.recording.events.find((e) => e.track === 10),
    'track',
    11,
  )
  negative(
    'wrong-search',
    ctx.recording.events.find((e) => e.kind === 'scene-route-trigger'),
    'owner',
    'e940',
  )
  if (!i) negative('wrong-resume', ctx.save.gs.allEventObjects[939].triggerResume, 'ip', 11781)
  else
    negative(
      'wrong-resume',
      ctx.save.world.script.behaviors.entities.s056.e939.trigger.cursor.at,
      'stage',
      'initial',
    )
}
console.log(JSON.stringify(results, null, 2))
