import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { abbotSource, inspectAbbotEvidence, readAbbotRecording } from './jade-abbot-compare.mjs'
import { sprite } from './story-world-frames.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'

const findings = [],
  results = []
const source = await abbotSource()
const load = (engine, i) => readAbbotRecording(process.argv[i], engine, source, findings)
const pair = [await load('game', 2), await withCheckpointAncestors(() => load('reforge', 3))]
const clean = pair.map((ctx) => inspectAbbotEvidence(ctx, source))
assert.deepEqual(findings, [])
assert.deepEqual(clean[0].shared, clean[1].shared)
for (const [i, ctx] of pair.entries()) {
  const { r, rows, recording } = ctx
  const audit = () => {
    const evidence = inspectAbbotEvidence(ctx, source)
    assert.deepEqual(findings, [])
    for (const [k, v] of Object.entries(clean[1 - i].shared))
      assert(same(evidence.shared[k], v), `different-${k}`)
    return evidence
  }
  const negative = (name, target, key, value) => {
    const previous = target[key]
    assert.notDeepEqual(value, previous, name)
    target[key] = value
    let diagnostic
    try {
      audit()
    } catch (e) {
      if (e.code !== 'ERR_ASSERTION') throw e
      diagnostic = e.message.slice(0, 120)
    } finally {
      target[key] = previous
      findings.length = 0
    }
    assert(diagnostic, `${r.engine} accepted ${name}`)
    assert(same(audit(), clean[i]), `did not restore ${name}`)
    results.push({ engine: r.engine, name, diagnostic, restored: true })
  }
  const { cast, notice, pages } = clean[i].side
  const at = (id) => rows.find((f) => f.id === id)
  const overlap = at(cast.overlap)
  negative(
    'wrong-tied-order',
    sprite(overlap, 'party-member-1'),
    'drawOrder',
    sprite(overlap).drawOrder - 1,
  )
  const follow = rows.findLast((f) => f.lit && f.world.scene === 's058')
  negative('old-follower-position', sprite(follow, 'party-member-1'), 'position', [688, 1016])
  for (const id of ['party', 'party-member-1', 'party-member-2']) {
    const lift = sprite(
      rows.find((f) => f.lit && sprite(f, id)?.frame % 3 > 0),
      id,
    )
    negative(`wrong-lead-${id}`, lift, 'frame', lift.frame + (lift.frame % 3 === 1 ? 1 : -1))
  }
  const left = rows.find((f) => f.lit && sprite(f, 'e968')?.frame === 5)
  negative(
    'unpainted-villager',
    left,
    'cast',
    left.cast.filter((p) => p.id !== 'e968'),
  )
  const bow = rows.find((f) => sprite(f, 'e962')?.frame === 1)
  negative('lost-bow', sprite(bow, 'e962'), 'frame', 0)
  const beforeBow = rows.findLast((f) => f.lit && f.id < bow.id)
  negative('early-bow', sprite(beforeBow, 'e962'), 'frame', 1)
  const rise = rows.find((f) => f.lit && f.id > bow.id && sprite(f, 'e962')?.frame === 0)
  negative('late-rise', sprite(rise, 'e962'), 'frame', 1)
  const opening = at(pages[0].frame)
  negative('wrong-dialogue-slot', opening.slots[0], 'slot', 'bottom')
  negative('black-dialogue', opening, 'backdropBlack', true)
  negative('lost-entrance-actor', sprite(opening, 'e958'), 'frame', 1)
  negative('stale-ink-at-clear', at(notice.clear), 'marks', at(notice.frame).marks)
  const temple = at(cast.fades.at(-1).first)
  negative('wrong-reveal', temple.world, 'camera', [544, 912])
  const events = (k) => recording.events.filter((e) => e.kind === k)
  negative('missing-summon', events('action')[3], 'slots', [
    null,
    events('action')[3].slots[1],
    null,
  ])
  negative('reused-victory', r.guardBattle.victory, 'requests', [true, true])
  negative('missing-robe', events('defeated-script-end')[0], 'inventory', [])
  negative('missing-bead', events('post-battle-party')[0], 'inventory', [])
  negative(
    'lost-music',
    events('music-start').find((e) => e.track === 78),
    'track',
    77,
  )
}
console.log(JSON.stringify({ status: 'passed', results }))
