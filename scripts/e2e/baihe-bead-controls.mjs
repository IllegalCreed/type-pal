import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { beadSource, inspectBeadEvidence, readBeadRecording } from './baihe-bead-compare.mjs'
import { sprite } from './story-world-frames.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'

const source = await beadSource(),
  results = [],
  findings = []
const pair = [
  await readBeadRecording(process.argv[2], 'game', source, findings),
  await withCheckpointAncestors(() =>
    readBeadRecording(process.argv[3], 'reforge', source, findings),
  ),
]
assert.deepEqual(findings, [])
const clean = pair.map((q) => inspectBeadEvidence(q, source))
assert.deepEqual(clean[0].shared, clean[1].shared)
for (const [i, ctx] of pair.entries()) {
  const { rows, r, reloaded, recording } = ctx
  const { side } = clean[i]
  const deny = (name, target, key, value, evidence = ctx) => {
    const original = target[key]
    assert.notDeepEqual(original, value, name)
    let why
    try {
      target[key] = value
      const result = inspectBeadEvidence(evidence, source)
      assert(same(result.shared, clean[1 - i].shared), 'different side')
    } catch (e) {
      if (e.code !== 'ERR_ASSERTION') throw e
      why = e.message.slice(0, 100)
    } finally {
      target[key] = original
    }
    assert(why, `${name} was accepted`)
    results.push({ engine: r.engine, name, diagnostic: why })
  }
  const { grid, focus, swapped, after } = r.jadeBead
  if (r.engine === 'reforge') {
    const gate = ctx.save.world.script.entityState.s064
    deny('barrier reappeared', gate, 'e1219', 1)
    deny('stairs lost on return', gate, 'tomb-stairs', 0)
  } else {
    deny('barrier restarted', ctx.save.gs.allEventObjects[1219].triggerResume, 'ip', 11986)
  }
  deny('cursor scrolled too far', grid.marker, 1, grid.marker[1] + 18)
  deny('wrong wearer', focus, 'wearer', r.jadeBead.leader.wearer)
  deny('no equipment change', swapped.accessories, 1, '248')
  deny('sachet not returned', after.inventory, '248', 0)
  deny('ordinary victory reused', r.encounters[0], 'receipt', [true, true])
  const dead = recording.events.find((q) => q.kind === 'fighter-drawn' && q.side === 'enemy')
  deny('wrong foe', dead, 'frame', 4)
  const first = rows.find((f) => f.id === side.pages[0].frame)
  deny('misplaced mist warning', first.marks[1], 3, 40)
  deny('entrant stayed put', sprite(first), 'position', [576, 256])
  const clear = rows.find((f) => f.atMs > ctx.steps.key.atMs)
  deny('caption over menu', clear, 'marks', first.marks)
  const mist = rows.find((f) => f.lit && sprite(f, 'e1220'))
  deny('frozen mist', sprite(mist, 'e1220'), 'frame', (sprite(mist, 'e1220').frame + 1) % 4)
  const hold = rows.find((q) => q.atMs >= ctx.steps.menu[2][1].atMs)
  const sceneMist = sprite(hold, 'e1220')
  deny('mist changed under menu', sceneMist, 'frame', (sceneMist.frame + 1) % 4)
  const takeover = ctx.story.events.find(
    (e) =>
      e.kind === 'control' &&
      e.sceneVisit === side.cast.pursuit.handoff.visit &&
      e.tick === side.cast.pursuit.handoff.resume,
  )
  // The committed trace is immutable. Fork just this event for the control.
  const earlier = { ...takeover }
  const events = ctx.story.events.map((event) => (event === takeover ? earlier : event))
  deny('first stair takeover too soon', earlier, 'tick', takeover.tick - 1, {
    ...ctx,
    story: { ...ctx.story, events },
  })
  const step = rows.find((f) => f.lit && f.world.scene === 's060' && sprite(f).position[0] === 1386)
  deny('lost stair cover', step.world, 'cover', [])
  deny('wrong follower', sprite(step, 'party-member-2'), 'position', [1344, 1536])
  const arrival = rows.find((f) => f.id === side.cast.fades[0].firstLight)
  deny('wrong first camera', arrival.world, 'camera', [1216, 1408])
  deny('lost entry gesture', sprite(arrival), 'frame', 0)
  const back = rows.find(
    (f) =>
      f.id > arrival.id && f.lit && f.world?.scene === 's064' && sprite(f)?.position[0] === 592,
  )
  // Shift all three feet together, so simple intra-party agreement cannot pass.
  const moved = ['party', 'party-member-1', 'party-member-2'].map((key) => {
    const actor = sprite(back, key)
    return { ...actor, frame: actor.frame - (actor.frame % 3) + ((actor.frame + 1) % 3) }
  })
  const byOwner = new Map(moved.map((m) => [m.id, m]))
  deny(
    'shared gait reset after return',
    back,
    'cast',
    back.cast.map((q) => byOwner.get(q.id) ?? q),
  )
  const lift = rows.find((f) => f.lit && sprite(f)?.frame % 3 === 1)
  const reversed = lift.cast.map((q) =>
    ['party', 'party-member-1', 'party-member-2'].includes(q.id) ? { ...q, frame: q.frame + 1 } : q,
  )
  deny('opposite lift for all three actors', lift, 'cast', reversed)
  deny('lost reloaded gesture', sprite(reloaded[0]), 'frame', 0)
  assert(same(inspectBeadEvidence(ctx, source), clean[i]), 'failed to restore baseline')
}
console.log(JSON.stringify({ status: 'passed', results }))
