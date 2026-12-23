import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { auditAutomaticSteps } from './automatic-step-projection.mjs'
import { repoRoot } from './browser-journey.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { foot, hasInk } from './story-world-frames.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { gardenVisit } from './suzhou-garden.mjs'
import { inspectPatrol } from './suzhou-garden-patrol.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { pixel } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export async function gardenSource() {
  const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
  const [events, garden, locale] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('data/extracted/data/scene/35.json'),
    read('projects/pal/content/locale.json'),
  ])
  return {
    commands: events.segments.find((s) => s.name === 'all').commands,
    garden,
    locale,
    atlas: new Map(),
  }
}
const tracks = [597, 598, 599]
const actorState = (tr, id, game) => pixel(tr.final.actors[`e${id}`].position, game)
function contacts(id, steps, r, story, recording, entry) {
  const { n, end, windows } = entry
  const game = r.engine === 'game'
  const starts = interactiveRuns(story, game).filter((c) =>
    game ? c.actor != null : c.author.entity,
  )
  const wanted =
    n === 591
      ? [
          [621, 7665, 'default'],
          ...(id === 'flowers'
            ? [
                [589, 7673, 'default'],
                [601, 8489, 'default'],
                [601, 8534, 'default'],
                [600, 7657, 'default'],
                [591, 9124, 'legacy-001'],
                [591, 9128, 'legacy-001'],
              ]
            : [
                [591, 9111, 'default'],
                [591, 9111, 'default'],
              ]),
        ]
      : [
          [571, 7637, 'default'],
          [n, 8762, 'default'],
        ]
  assert.deepEqual(
    starts.map((c) => (game ? [c.actor, c.ip] : [c.author.entity, c.author.behavior])),
    wanted.map(([m, ip, b]) => (game ? [m, ip] : [`e${m}`, b])),
  )
  const calls = recording.events
    .filter((e) => e.kind === 'scene-route-trigger' || e.kind === 'trigger')
    .map((e) => [e.scene, e.owner, ...e.position])
  const base =
    n === 591
      ? [
          ['s038', 'e621', 117, 29, 0],
          ...(id === 'flowers'
            ? [
                ['s035', 'e589', 68, 38, 0],
                ['s036', 'e601', 73, 7, 0],
                ['s036', 'e601', 73, 7, 0],
              ]
            : []),
        ]
      : [['s034', 'e571', 93, 49, 0]]
  assert.deepEqual(calls, [
    ...base,
    ...Array(n === 591 ? 2 : 1).fill(['s035', `e${n}`, ...end.position, 0]),
  ])
  const activations = starts.filter((c) => (game ? c.actor === n : c.author.entity === `e${n}`))
  const edges = [...steps.delivered.keys()]
  const requested = edges.filter(
    (a) =>
      !['confirm the fully drawn story page'].includes(a.reason) && a.phase !== 'terminal-save',
  )
  assert.deepEqual(
    requested.map((v) => v.reason),
    windows.map((a) => a[3]).filter(Boolean),
  )
  assert.equal(edges.length, requested.length + r.pages.length + Number(game))
  const last = steps.walks.at(-2).at(-1)
  const onset = activations[0]
  assert(last.order < onset.order)
  let contact
  const pulses = activations.map((c) => ({ run: c.order }))
  if ([597, 598].includes(n)) {
    const order = onset.order
    const approach = story.events.filter(
      (e) =>
        e.kind === 'actor' &&
        e.scene === 's035' &&
        e.id === `e${n}` &&
        e.order < order &&
        e.state.visible,
    )
    const [px, py] = foot(end.position)
    const dist = ([x, y]) => Math.abs(x - px) + 2 * Math.abs(y - py)
    const path = approach.map((e) => [e.order, ...pixel(e.state.position, game)])
    const before = path.findLast((v) => dist(v.slice(1)) >= 48)
    const crossed = path.find((v) => v[0] > before[0] && dist(v.slice(1)) < 48)
    assert(crossed && dist(crossed.slice(1)) < 48)
    assert(n === 597 ? crossed[0] > last.order : crossed[0] <= onset.order)
    const nextKey = story.inputs.find((e) => e.order > last.order && e.type === 'keydown')
    assert(nextKey && nextKey.order > onset.order)
    contact = {
      before: before.slice(1),
      distance: dist(before.slice(1)),
      within: crossed.slice(1),
      after: dist(crossed.slice(1)),
      stationary: n === 597,
    }
  } else {
    const explicit = requested.filter((e) => id !== 'flowers' || !e.reason.includes('linger'))
    assert.equal(activations.length, explicit.length)
    for (const [i, edge] of explicit.entries()) {
      const order = steps.delivered.get(edge).order
      assert(last.order < order && order < activations[i].order)
      pulses[i].keyDown = order
    }
  }
  if (!game)
    for (const c of activations) {
      const commands = story.causes
        .filter((x) => x.runId === c.runId && x.phase === 'leaf-completed')
        .map((x) => x.occurrence.command.command)
      const held = n === 591 ? [591] : [...tracks.filter((k) => k !== n), n]
      assert.deepEqual(
        commands.slice(0, held.length).map((x) => [x.kind, x.target.entity]),
        held.map((k) => ['takeEntity', `e${k}`]),
      )
      assert.deepEqual(
        commands.slice(held.length, held.length + 2).map((x) => [x.kind, x.target.entity, x.frame]),
        [
          ['faceEntityToParty', `e${n}`, undefined],
          ['setEntityFrame', `e${n}`, 0],
        ],
      )
      if (n !== 591)
        assert(
          commands.some(
            (q) =>
              q.kind === 'setEntityTriggerActivation' &&
              q.target.entity === `e${n}` &&
              q.selection.kind === 'disabled',
          ),
        )
    }
  return { calls, contact, pulses }
}
function pagesFor(entry, r, rows, steps, issue, { commands: cmds, locale }) {
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  const all = []
  let previous = -Infinity,
    count = 0,
    talk = 0
  for (const [actor, first, last] of entry.windows) {
    const scene = actor === 601 ? 's036' : 's035'
    const groups = sourceDialogueGroups(cmds, [{ scene, first, last, initialSlot: 'top' }])
    const pages = r.pages.slice(count, count + groups.length),
      inputs = keys.slice(count, count + groups.length)
    assert.equal(inputs.length, groups.length)
    const clear = rows.find((row) => row.atMs >= inputs.at(-1).atMs && !hasInk(row) && row.lit)
    assert(clear, 'unreleased final page')
    const subset = rows.filter((v) => v.atMs > previous && v.atMs <= clear.atMs)
    const checked = inspectStoryDialogue(
      subset,
      pages,
      groups,
      cmds,
      inputs,
      r.engine,
      locale,
      issue,
    )
    const firsts = checkTyping(subset, groups, inputs, cmds, r.engine === 'game', [])
    assert.equal(firsts.length, groups.length)
    for (const [i, v] of checked.entries()) {
      const frame = rows.find((x) => x.id === v.frame)
      assert(frame, 'missing bound dialogue')
      const owners = actor === 591 ? [591] : actor === 601 ? [601] : tracks
      const cast = frame.cast.filter(
        (y) => owners.includes(Number(y.id.slice(1))) || y.id === 'party',
      )
      const target = cast.find((y) => y.id === `e${actor}`)
      assert(target, 'invisible speaker')
      if (actor !== 601) {
        assert.deepEqual(frame.world.camera, [
          foot(entry.end.position)[0] - 160,
          foot(entry.end.position)[1] - 112,
        ])
        const [px, py] = foot(entry.end.position),
          [x, y] = target.position
        const direction = px > x ? (py > y ? 'right' : 'up') : py > y ? 'down' : 'left'
        assert.equal(target.facing, direction, 'speaker faces party')
        assert.equal(
          target.frame,
          3 * ['down', 'left', 'up', 'right'].indexOf(direction),
          'speaking stride',
        )
        for (const composing of rows.filter(
          (t) => t.id >= firsts[i].id && t.atMs < inputs[i].atMs,
        )) {
          assert.deepEqual(
            composing.cast
              .filter((y) => owners.includes(Number(y.id.slice(1))) || y.id === 'party')
              .map(pose),
            cast.map(pose),
            'motion during speech',
          )
        }
      }
      all.push({
        scene,
        actor,
        talk,
        frame: v.frame,
        camera: v.camera,
        ids: v.ids,
        slot: v.slot,
        cast: cast.map(pose),
      })
    }
    if (actor !== 601) talk++
    previous = clear.atMs
    count += groups.length
  }
  assert.equal(count, r.pages.length)
  assert.equal(count, keys.length)
  assert(rows.filter((x) => x.atMs > previous).every((x) => !hasInk(x)))
  return all
}
function pose(actor) {
  return [actor.id, ...actor.position, actor.facing, actor.frame, actor.asset]
}

export function inspectGardenEvidence(ctx, source, id) {
  const { r, story, fresh, steps, save, rows, recording, issue, side } = ctx
  const game = r.engine === 'game'
  if (!game) {
    verifyWorldCadence(story)
    auditAutomaticSteps(story)
  }
  const { owner: n, recording: spec, windows } = gardenVisit(id)
  const entry = { n, end: spec.end(), windows }
  const origin = contacts(id, steps, r, story, recording, entry)
  const pages = pagesFor(entry, r, rows, steps, issue, source)
  assert.deepEqual(interactiveRuns(fresh, game), [])
  const held = n === 591 ? [n] : tracks
  const continuation = []
  for (const k of held) {
    const trigger = game
      ? save.gs.allEventObjects[k]
      : save.world.script.behaviors.entities.s035[`e${k}`]
    if (k !== 591) {
      const mode = game ? trigger.triggerMode : trigger?.triggerActivation?.kind
      assert.equal(mode, k === n ? (game ? 0 : 'disabled') : game ? (k === 599 ? 2 : 5) : undefined)
    }
    if (k === 591 && id === 'flowers')
      assert.equal(
        game ? trigger.triggerResume?.ip : trigger.trigger?.cursor?.at?.stage,
        game ? 9128 : 'polite-greeting',
      )
    const at = actorState(story, k, game),
      next = actorState(fresh, k, game)
    const frozen = pages.at(-1).cast.find((p) => p[0] === `e${k}`)
    if (frozen) assert.notDeepEqual(next, frozen.slice(1, 3), 'auto motion never resumed')
    continuation.push([k, at, next])
  }

  const patrols = held.map((k) => inspectPatrol(ctx, source, k, origin.pulses, pages))
  return {
    side: { ...side, ...origin, pages, patrols, continuation },
    shared: {
      calls: origin.calls,
      pages: pages.map(({ scene, actor, camera, ids, slot, cast }) => [
        scene,
        actor,
        camera,
        ids,
        slot,
        cast.map(([key, x, y, facing, frame, sprite]) =>
          key === 'party' || key === 'e601'
            ? [key, x, y, facing, frame, sprite]
            : [key, facing, sprite],
        ),
      ]),
      positionsAtInput: patrols.map((p) => [p.key, p.speeches.map((t) => t.down ?? t.position)]),
    },
  }
}

export async function compareGarden(id, game, reforge) {
  const { recording: spec, route } = gardenVisit(id)
  const maps = Object.fromEntries(
    spec.scenes.map((s, i) => [s, `map-${String(spec.maps[i]).padStart(3, '0')}`]),
  )
  const check = async (path, engine, source, findings) => {
    const ctx = await readSuzhouRecording(path, engine, source, findings, {
      ...spec,
      entry: 'suzhou-garden',
      end: spec.end(),
      freshStep: spec.fresh,
      maps,
      verifyWalk: (r, story, fresh) =>
        verifySuzhouWalk(
          r,
          story,
          fresh,
          route,
          spec.fresh,
          fieldBoundary(spec.fresh, spec.freshFacing),
        ),
    })
    return inspectGardenEvidence(ctx, source, id)
  }
  return compareSuzhouPair(spec.name, game, reforge, await gardenSource(), check)
}
if (directStoryCommand(import.meta.url)) {
  const [id, game, reforge, path] = process.argv.slice(2)
  const verdict = await compareGarden(id, game, reforge)
  await writeFile(path, `${JSON.stringify(verdict, null, 2)}\n`, { flag: 'wx' })
  assert.equal(verdict.status, 'passed')
}
