import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { childSource, inspectChild } from './baihe-child-compare.mjs'
import { guardSource, inspectGuards } from './baihe-guards-compare.mjs'
import { inspectRevisit, revisitSource } from './baihe-revisit-compare.mjs'
import { readSide } from './baihe-side-evidence.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'
import { renderPasses } from './suzhou-world-draws.mjs'

export async function verifySideControls(which, engine, path) {
  assert(['game', 'reforge'].includes(engine))
  const revisit = which === 'market' || which === 'residents'
  assert(revisit || ['child', 'guards'].includes(which))
  const child = which === 'child'
  const source = await (revisit
    ? revisitSource(`052-${which}`)
    : child
      ? childSource()
      : guardSource())
  const inspect = revisit ? inspectRevisit : child ? inspectChild : inspectGuards
  const findings = []
  const load = () => readSide(resolve(path), engine, source, findings)
  const { issue, original, ...data } =
    engine === 'game' ? await load() : await withCheckpointAncestors(load)
  // The decoder interns immutable state. Mutate only a detached copy.
  const ctx = { ...structuredClone(data), issue, original }
  const clean = () => {
    const result = inspect(ctx, source)
    assert.deepEqual(findings, [])
    return result
  }
  const base = clean()
  const results = []
  function reject(name, obj, key, value, reason) {
    const original = obj[key]
    assert.notDeepEqual(original, value, name)
    let diagnosis
    try {
      obj[key] = value
      inspect(ctx, source)
      diagnosis = findings.map((q) => q.issue).join(',')
    } catch (e) {
      if (e.code !== 'ERR_ASSERTION') throw e
      diagnosis = e.message
    } finally {
      obj[key] = original
      findings.length = 0
    }
    assert.match(diagnosis, reason, `${name}: ${diagnosis.slice(0, 220)}`)
    results.push({ engine, name, diagnosis: diagnosis.slice(0, 170) })
  }
  const { rows, reloaded, r, recording, story, fresh } = ctx
  const frame = rows.find((q) => q.id === base.side.pages.at(-1).frame)
  const actor = (row, id) => row.cast.find((a) => a.id === id)
  reject(
    'wrong trigger owner',
    recording.events.find((e) => e.kind === 'scene-route-trigger'),
    'owner',
    'e0',
    /deep-equal|e0/,
  )
  reject(
    'wrong dialogue slot',
    frame.slots[0],
    'slot',
    'bottom',
    /dialogue|slot|wrong-drawn|missing top/,
  )
  reject('unlit field behind dialogue', frame, 'backdropBlack', true, /unexpected blackout/)
  reject('field camera shifted', frame.world, 'camera', [0, 0], /camera|deep-equal/)
  reject(
    'wrong party pose after readback',
    actor(reloaded.at(-1), 'party-member-1'),
    'frame',
    revisit ? (actor(reloaded.at(-1), 'party-member-1').frame + 1) % 12 : 11,
    revisit
      ? new RegExp(`^${source.spec.end.scene} frame ${reloaded.at(-1).id}\\n`)
      : /formation|party|deep-equal|facing/,
  )
  reject('changed dialogue text', r.pages.at(-1), 'text', '错误句子', /dialogue-page-not-bound/)
  if (revisit) {
    const at = (page) => rows.find((row) => row.id === base.side.pages[page].frame)
    const scene = source.spec.end.scene
    const first = rows.find((q) => q.lit && q.world?.scene === scene)
    reject('wrong house on first light', first.world, 'camera', [0, 0], /camera|transfer/)
    reject('unintended purchase', r.after, 'money', 12725, /money|deep-equal/)
    if (which === 'market') {
      const guard = at(2).slots.find((slot) => slot.slot === 'bottom')
      reject('guard inherited the portrait', guard, 'portrait', 1, /slot|dialogue|portrait/)
      reject('guard lost the indent', guard, 'portraitLayout', false, /slot|dialogue|portrait/)
      reject(
        'vendor vanished',
        frame,
        'cast',
        frame.cast.filter((a) => a.id !== 'e844'),
        /viewport clipping|missing/,
      )
      reject(
        'manager still selling',
        frame,
        'cast',
        [...frame.cast, { ...actor(frame, 'e844'), id: 'e848', asset: 117 }],
        /hidden actor/,
      )
    } else {
      for (const [i, id, prior] of [
        [0, 'e811', 0],
        [1, 'e811', 0],
        [3, 'e883', 1],
        [5, 'e882', 0],
      ]) {
        reject(
          `${id} did not turn on page ${i + 1}`,
          actor(at(i), id),
          'frame',
          prior,
          /beat|facing|deep-equal|pose/,
        )
      }
      if (engine === 'reforge') {
        // Both tiles intersect the same companion. Only one has a direct
        // owner capable of arming the reveal on the restored formation.
        const { world } = reloaded[0]
        const pass = renderPasses(fresh)(reloaded[0])
        const prior = fresh.worldRenders.findLast((p) => p.renderId < pass.renderId)
        const latched =
          prior?.sceneVisit === pass.sceneVisit && prior.causalFrame.realNow + 120 > pass.atMs
        const overlay = (x, y) => world.cover.find((c) => c.rect[0] === x && c.rect[1] === y)
        const active = overlay(144, 136)
        const adjacent = overlay(112, 136)
        const owner = world.cover
          .flatMap((t) => t.owners ?? [])
          .find((o) => o.actor === 'party-member-1')
        assert(owner && active.tile === 7 && adjacent.tile === 29)
        for (const [name, target, owners] of [
          ['unarmed wall became transparent', adjacent, [owner]],
          ['lost direct reveal', active, active.owners.filter((o) => o.actor !== 'party-member-2')],
        ])
          reject(
            name,
            world,
            'cover',
            world.cover.map((t) =>
              t === target ? { ...t, owners, revealedParty: owners.length } : t,
            ),
            target === active && latched ? /premature end of D27 reveal/ : /wrong cover ownership/,
          )
      }
      reject(
        'resident in wrong slot',
        at(0).slots[0],
        'slot',
        'bottom',
        /slot|dialogue|wrong-drawn/,
      )
    }
  } else if (child) {
    const childActor = actor(frame, 'e810')
    reject(
      'child did not turn',
      childActor,
      'frame',
      3,
      /child-painted-route|child-dialogue-facing/,
    )
    const step = story.events.filter(
      (e) =>
        e.id === 'e810' &&
        e.source === (engine === 'game' ? 'commit:npcWalkTo' : 'commit:meta.entity.pos'),
    )[8]
    reject('extra tick after first turn', step, 'tick', step.tick + 1, /child-extra-idle-ticks/)
    reject(
      'child route diverged',
      step.state,
      'position',
      engine === 'game' ? [816, 1464] : [117, 66, 0],
      /child committed path|wrong submitted foot/,
    )
    reject(
      'child reappeared after readback',
      fresh.final.actors.e810,
      'visible',
      true,
      /child must remain absent/,
    )
    reject(
      'child still visible after leaving',
      rows.at(-1),
      'cast',
      [...rows.at(-1).cast, childActor],
      /hidden actor/,
    )
  } else {
    reject('guard did not turn', actor(frame, 'e934'), 'frame', 3, /e934 beat|guard-turn-sequence/)
    reject(
      'missing other guard',
      frame,
      'cast',
      frame.cast.filter((a) => a.id !== 'e935'),
      /viewport clipping|missing/,
    )
    reject(
      'wrong guard direction after readback',
      fresh.final.actors.e934,
      'facing',
      'right',
      /guard-facing-not-persisted/,
    )
    const cursor =
      engine === 'game'
        ? ctx.save.gs.npcs.find((a) => a.id === 934).triggerResume
        : ctx.save.world.script.behaviors.entities.s055.e934.trigger.cursor.at
    reject(
      'first warning replayed',
      cursor,
      engine === 'game' ? 'ip' : 'stage',
      engine === 'game' ? 10750 : 'initial',
      /10757|legacy-002/,
    )
    const held = rows.find((q) => q.lit && q.world?.scene === 's055')
    reject('first light shifted', held.world, 'camera', [1, 1], /camera|cave transfer/)
  }
  assert.deepEqual(clean(), base)
  return {
    engine,
    fragment: source.spec.fragment,
    source: base.side.originals[0],
    restored: true,
    results,
  }
}

if (directStoryCommand(import.meta.url)) {
  const [which, game, reforge] = process.argv.slice(2)
  const results = []
  for (const [engine, path] of [
    ['game', game],
    ['reforge', reforge],
  ])
    results.push(await verifySideControls(which, engine, path))
  console.log(JSON.stringify(results, null, 2))
}
