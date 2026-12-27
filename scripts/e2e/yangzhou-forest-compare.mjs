import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { compareSide } from './baihe-side-evidence.mjs'
import { inspectStoneEvidence, readStoneSources } from './forest-inn-evidence.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { result } from './mountain-dialogue.mjs'
import {
  asset,
  cameraAt,
  caption,
  compact,
  crew,
  foot,
  hasInk,
  sprite,
  witness,
} from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { forest } from './yangzhou-forest.mjs'

// L16634 pans away from the one-pixel placeholder. The raw foot
// bitmap ends at y=932 in Game and y=935 in Reforge. Do not infer
// the visible edge from the normalized formation rectangle.
function cameraOk(row) {
  const player = sprite(row)
  const [cx, cy] = row.world.camera
  const game = row.effects.paletteNumber !== undefined
  if (row.world.scene === 's110' && equal(player?.position, [0, 0])) {
    // s110 displays an opaque palette matte. Reforge clamps to the
    // map bounds. The reveal below must immediately center on (67,15).
    return (
      player.asset === 232 &&
      row.cast.length === 1 &&
      equal(row.world.camera, game ? cameraAt([0, 0]) : [-32, -40])
    )
  }
  if (player && equal(row.world.camera, cameraAt(player.position))) return true
  if (row.world.scene !== 's106' || cx !== 768 || cy <= 816 || cy > 976 || (cy - 816) % 4 !== 0)
    return false
  return cy < (game ? 932 : 935)
    ? player?.asset === 232 && equal(player.position, [928, 928])
    : !player
}

function actors(row, cast) {
  for (const [id, expected] of Object.entries(cast)) {
    const actor = sprite(row, id)
    assert(actor, `missing ${id} at ${row.id}`)
    const { asset, position, frame, facing } = actor
    assert.deepEqual({ asset, position, frame, facing }, expected)
  }
}
export function forestStage(rows, events, facts) {
  const shown = rows.filter((q) => q.lit)
  const arrivals = shown.filter((q, i) => q.world.scene !== shown[i - 1]?.world.scene)
  assert.deepEqual(
    arrivals.map((q) => q.world.scene),
    facts.firstEntries.map((q) => q.scene),
  )
  for (const [i, row] of arrivals.entries()) {
    const expected = facts.firstEntries[i]
    const player = sprite(row)
    assert.deepEqual(player.position, foot(expected.position))
    assert(!hasInk(row) && !row.dialogueWait)
    if (expected.sprite !== undefined) {
      assert.deepEqual(
        row.cast.filter((a) => crew(a.id)).map((a) => a.asset),
        [expected.sprite],
      )
    }
    if (expected.cast) actors(row, expected.cast)
    if (expected.matte) assert(row.cast.every((a) => crew(a.id)))
    else assert.deepEqual(row.world.camera, cameraAt(player.position))
  }
  const [, , ambush, matte] = arrivals
  assert.deepEqual(
    events.filter((e) => e.kind === 'forest-matte').map((e) => [e.frame, e.flatColor]),
    [[matte.id, facts.matteColor]],
  )
  const returnRoom = shown.find((q) => q.id > matte.id && sprite(q)?.position.some(Boolean))
  assert(returnRoom && !hasInk(returnRoom) && !returnRoom.dialogueWait)
  const face = foot([67, 15])
  assert.deepEqual([sprite(returnRoom).position, returnRoom.world.camera], [face, cameraAt(face)])
  actors(returnRoom, facts.fieldCast)
  const outdoor = shown.filter((q) => q.id >= ambush.id && q.id < matte.id)
  const last = outdoor.findIndex((q) => q.world.camera[1] === 976)
  assert(last >= 0)
  const pan = compact(outdoor.slice(0, last + 1).map((q) => q.world.camera))
  assert.deepEqual(
    pan,
    Array.from({ length: 41 }, (_, i) => [768, 816 + 4 * i]),
  )
  return { arrivals, returnRoom, pan }
}

export function innWalk(rows, pages, facts) {
  const [start, seated] = pages
  assert.deepEqual([start.ids[0], seated.ids[0]], ['dlg.5863', 'dlg.5865'])
  // The final steps at L16779 may be submitted under the blackout.
  const draw = rows.filter(
    (q) =>
      q.painted &&
      !q.effects.battle &&
      q.world.scene === 's110' &&
      q.id >= start.frame &&
      q.id <= seated.frame,
  )
  const seating = facts.seating.map(({ actor, origin, marks }) => {
    const positions = compact(
      draw.flatMap((q) => (sprite(q, actor) ? [sprite(q, actor).position] : [])),
    )
    assert.deepEqual(positions, [origin, ...marks], `${actor} seating route`)
    return { actor, positions }
  })
  const inside = rows.filter(
    (q) => q.lit && q.world.scene === 's110' && q.id < pages[facts.inn.length].frame,
  )
  for (const id of facts.innActors)
    assert(
      inside.some((q) => sprite(q, id)),
      `${id} absent from inn`,
    )
  return seating
}

function worldPages({ r, rows }, { facts, q2 }) {
  const groups = [...facts.inn, ...facts.ambush, ...facts.aftermath, ...facts.return]
  let next = 0
  const pages = groups.map((group) => {
    const timed = group.rows[0].ip === 16766
    const frame = timed ? null : r.pages[next++].sampledFrame
    const row = timed
      ? rows.find(
          (q) =>
            q.lit &&
            q.slots.some((s) =>
              s.lines.some((t) => t.trim() === q2.automatic.presentation.burst.caption),
            ),
        )
      : rows.find((q) => q.id === frame)
    assert(row?.lit && row.world.scene === group.scene)
    assert.equal(row.dialogueWait, timed ? null : group.slot)
    return { ...witness(row), ids: group.rows.map((x) => x.id) }
  })
  assert.equal(next, r.pages.length)
  return pages
}

export function forestAudio(ctx) {
  const {
    recording: { events },
    r,
    rows,
  } = ctx
  const before = events.find((e) => e.kind === 'prepared')
  const after = events.find((e) => e.kind === 'battle-finished')
  const audio = bindBattleSounds(events)
  const live = (e) => e.order > before.order && e.order < after.order
  const cues = audio.requests.filter(live)
  const starts = audio.sounds.filter(live)
  assert(cues.length > 0)
  assert.deepEqual(
    starts.map((a) => a.cue).toSorted((a, b) => a - b),
    cues.map((a) => a.cue),
  )
  for (const request of cues) {
    const audible = starts.find((a) => a.cue === request.cue)
    const next = events.find((e) => e.kind === 'action' && e.order > request.order) ?? after
    assert(audible.order < next.order && audible.atMs <= next.atMs)
  }
  for (const layer of [audio.requests, audio.sounds]) {
    assert.deepEqual(
      layer.filter((e) => !live(e)).map((e) => e.asset),
      [144, 93, 123, 190, 175, 26],
    )
  }
  const score = events.filter((e) => e.kind.startsWith('music-'))
  assert(score.every((e) => e.context === 'running'))
  const music = score.map((e) => [e.kind, e.track])
  const opening = [
    ...restoreMusicEvents(r, 12),
    ['music-stop', 12],
    ['music-start', 26],
    ['music-stop', 26],
    ['music-start', 18],
  ]
  assert.deepEqual(music.slice(0, opening.length), opening)
  assert.deepEqual(music.at(-1), ['music-stop', 18])
  assert.equal(asset(rows.at(-1).effects.music) ?? 0, 0)
  return { music, cues: cues.map((c) => c.asset) }
}

// Capture full visible sequences between pages as well as each final
// text pose. Only repeat submissions of an unchanged pose collapse.
// Keep absences, including a single missing draw during a fade.
export function forestCast(rows, arrivals, pages) {
  const live = rows.filter((q) => q.lit)
  const pose = ({ asset, position, frame, facing }) => [asset, position, frame, facing]
  const pageCast = pages.map(({ frame }) => {
    const q = live.find((v) => v.id === frame)
    return Object.fromEntries(q.cast.map((a) => [a.id, pose(a)]))
  })
  // The approach is a single manual step, verified with the input and
  // gait clocks. Start the performance with the first lit inn receipt.
  const stageCast = arrivals.slice(1).flatMap((entry, index) => {
    const last = arrivals[index + 2]?.id ?? Infinity
    const window = live.filter((q) => q.id >= entry.id && q.id < last)
    const ids = new Set(window.flatMap((q) => q.cast.map((a) => a.id)))
    return [...ids].sort().map((id) => ({
      visit: index + 1,
      id,
      poses: compact(
        window.map((q) => {
          const actor = sprite(q, id)
          return actor ? pose(actor) : null
        }),
      ),
    }))
  })
  return { stageCast, pageCast }
}

// Sampling the completed page and delivering its key are distinct events.
// During that interval the renderer may submit the same waiting page again.
function heldCaption(rows, sample) {
  const index = rows.findIndex((q) => q.id === sample)
  assert(index >= 0)
  const page = rows[index]
  assert.equal(page.dialogueWait, 'center')
  let last = page
  for (let i = index + 1; i < rows.length; i++) {
    const q = rows[i]
    if (q.dialogueWait !== 'center' || q.fading || q.dialogue !== page.dialogue) break
    assert(q.id === last.id + 1 && q.painted && !q.effects.battle && q.world?.scene === 's110')
    assert.deepEqual(q.slots, page.slots)
    assert.deepEqual(q.marks, page.marks)
    last = q
  }
  return last
}

export function verifyWakeKeys({ r, rows, steps }) {
  const pages = r.pages.filter((p) => p.id === 'forest-wake')
  const keys = [...steps.delivered].filter(([action]) => action.phase === 'forest-wake')
  assert.equal(keys.length, pages.length)
  for (const [i, page] of pages.slice(0, 2).entries()) {
    const [, key] = keys[i]
    const last = heldCaption(rows, page.sampledFrame)
    assert(last.atMs < key.atMs, 'offscreen speech persisted after the confirmation')
    assert.equal(rows.findLast((q) => q.atMs < key.atMs)?.id, last.id)
  }
}

// L16976 moves a one-pixel placeholder to (0,0). The two offscreen
// voices have a pure black backdrop until L16986 restores the room.
export function verifyBlackCaptions(r, rows, source) {
  const groups = source.facts.return.slice(0, 2)
  assert.deepEqual(
    groups.map((g) => g.rows.map((v) => v.ip)),
    [[16980, 16981], [16984]],
  )
  const wake = r.pages.filter((p) => p.id === 'forest-wake')
  assert.equal(wake.length, 5)
  const verified = new Set()
  let previous = r.pages.at(-6).sampledFrame
  for (const [i, group] of groups.entries()) {
    const sample = wake[i].sampledFrame
    const last = heldCaption(rows, sample).id
    const expected = group.rows.map((v) => v.text).join('')
    const frames = rows.filter(
      (q) =>
        q.id > previous &&
        q.id <= last &&
        q.painted &&
        !q.fading &&
        !q.effects.battle &&
        q.slots.some(caption),
    )
    for (const q of frames) {
      if (q.world?.scene !== 's110') continue
      assert.deepEqual(
        q.cast.map(({ id, asset, position, facing, frame }) => [
          id,
          asset,
          position,
          facing,
          frame,
        ]),
        [['party', 232, [0, 0], 'down', 0]],
      )
      assert(q.backdropImage?.luma.every((v) => v === 0))
      assert.equal(q.slots.length, 1)
      const [slot] = q.slots
      assert.deepEqual([slot.slot, slot.portrait, slot.speaker], ['center', null, null])
      const text = slot.lines.join('')
      assert(text && expected.startsWith(text))
      if (q.id >= sample) assert.equal(text, expected)
      verified.add(q.id)
    }
    assert(verified.has(sample) && verified.has(last))
    previous = last
  }
  return verified
}

function inspect(ctx, source) {
  const base = inspectStoneEvidence(ctx, source)
  verifyWakeKeys(ctx)
  const { rows, recording } = ctx
  const pages = worldPages(ctx, source)
  const { arrivals, returnRoom, pan } = forestStage(
    rows,
    recording.events,
    source.q2.automatic.presentation,
  )
  const seating = innWalk(rows, pages, source.facts)
  const cast = forestCast(rows, arrivals, pages)
  const audio = forestAudio(ctx)
  const state = base.shared.state
  const party = forestHealing(state.party, ctx.r.engine)
  const battle = { ...base.side.battle, pages: base.side.pages }
  const shots = [
    ...arrivals.slice(1).map((q, i) => ({ id: `arrival-${i + 1}`, frame: q.id })),
    ...battle.pages.map((q, i) => ({ id: `stone-page-${i + 1}`, frame: q.frame })),
    { id: 'wake-room', frame: returnRoom.id },
  ]
  return result(
    ctx,
    source.spec,
    pages,
    {
      ...base.shared,
      state: { ...state, party },
      ...cast,
      seating,
      pan,
      cues: audio.cues,
      music: audio.music.slice(restoreMusicEvents(ctx.r, 12).length),
    },
    {
      battle,
      cast,
      healed: state.party,
      arrivals: [...arrivals, returnRoom].map(witness),
      audio,
      seating,
    },
    shots,
  )
}
export async function compareForest(g, r) {
  const source = await readStoneSources({ ...forest, cameraOk, verifyBlackCaptions })
  return compareSide(g, r, source, inspect)
}
