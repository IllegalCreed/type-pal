import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { NIGHT_CASES } from './night-exit-route.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'

const maps = { s001: 'map-012', s003: 'map-010', s004: 'map-001', s006: 'map-004' }
const actorIds = ['e59', 'e60', 'e61']
const distinct = (rows) => rows.filter((row, index) => !index || !equal(row, rows[index - 1]))
const fold = (text) => text.replace(/\s/gu, '').replace(/[∶：:]/gu, '：')
const pos = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const assetNumber = (value) => (typeof value === 'string' ? Number(value.split('.').at(-1)) : value)
const hasInk = (slots) =>
  slots.some(({ speaker, portrait, lines }) => speaker || portrait || lines.some(Boolean))
const steps = {
  downstairs: { delta: [10, 6], count: 12, prefix: [1168, 1368], facing: 'right' },
  upstairs: { delta: [-10, -6], count: 12, prefix: [1248, 1456], facing: 'left' },
  lowerStair: { delta: [10, 6], count: 8, prefix: [672, 624], facing: 'right' },
}
const transitions = [
  { id: 'bedroomDoor', scene: 's003', from: [60, -13], to: [143, 45] },
  { id: 'lowerRoomDoor', scene: 's003', from: [66, 33], to: [141, 51] },
  { id: 'leaveInn', scene: 's004', from: [136, 74], to: [95, 17] },
  { id: 'hillside', scene: 's006', from: [90, 79], to: [175, 63] },
]

export function nightExitDialogueGroups(commands, mode) {
  return sourceDialogueGroups(commands, [
    mode === 'stairs'
      ? { scene: 's003', first: 1810, last: 1828 }
      : { scene: 's003', first: 1838, last: 1890 },
  ])
}

function actorView(cast, engine) {
  return cast.map(({ id, asset, position, facing, frame, rect }) => ({
    id,
    sprite: assetNumber(asset),
    position,
    facing,
    frame,
    rect: rect.map((value, axis) =>
      axis === 1 && engine === 'reforge' && id === 'party' ? value - 3 : value,
    ),
  }))
}

function layoutForCue(ink, group) {
  const text = new Set(group.rows.map(({ text }) => fold(text)))
  return ink
    .flatMap(([kind, value, x, y, ...size]) => {
      if (kind === 'text' && !text.has(fold(value))) return []
      if (kind === 'title' && fold(value).replace(/：$/u, '') !== group.speaker) return []
      if (kind === 'portrait' && assetNumber(value) !== group.portrait) return []
      if (kind === 'cursor') return []
      return [
        [
          kind,
          kind === 'portrait' ? assetNumber(value) : fold(value),
          Math.round(x),
          Math.round(y),
          ...size,
        ],
      ]
    })
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
}

export function inspectNightExitPresentation(
  presentation,
  groups,
  locale,
  anchors,
  mode,
  nightTint,
  stairContacts,
) {
  const { engine, frames, worlds, dialogues, ink, pixels, errors, overflow } = presentation
  assertDialogueCursors(presentation)
  const game = engine === 'game'
  const branch = mode === 'stairs'
  const journey = NIGHT_CASES[mode]
  assert(engine === 'game' || engine === 'reforge')
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length > 0)
  assert.equal(presentation.width, 64)
  assert.equal(presentation.height, 40)
  const luminance = pixels.map((value) => {
    const rgba = Buffer.from(value, 'base64')
    assert.equal(rgba.length, 2560)
    return { mean: rgba.reduce((sum, x) => sum + x, 0) / 2560, black: rgba.every((x) => x <= 7) }
  })
  const rows = frames.map((frame, index) => {
    assert.equal(frame.id, index)
    assert(!index || frame.atMs > frames[index - 1].atMs)
    const world = worlds[frame.world]
    const slots = dialogues[frame.dialogue] ?? []
    const image = luminance[frame.pixels]
    assert(image)
    return {
      ...frame,
      world,
      slots,
      image,
      party: world?.cast.find(({ id }) => id === 'party'),
      effect:
        frame.effects.held ||
        frame.effects.blackHold ||
        (game ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0),
    }
  })
  const issues = new Map()
  const issue = (kind, row, detail = {}) => {
    const key = JSON.stringify([kind, row?.world?.scene, detail.cue, detail.id, detail.actor])
    if (!issues.has(key))
      issues.set(key, { issue: kind, frame: row?.id, atMs: row?.atMs, ...detail })
  }
  const coverage = requireSceneTransferCoverage(rows, journey.sceneVisits)
  if (coverage) issue(coverage.issue, rows[0], coverage)
  for (const row of rows) {
    const { world, party, slots, image, effect, painted } = row
    if (row.effects.battle || row.cinematic) issue('unexpected-battle-or-video', row)
    if (image.black) {
      if (!effect && hasInk(slots)) issue('black-scene-with-dialogue', row)
      continue
    }
    if (!world || !party) {
      issue('visible-output-without-world-or-party', row)
      continue
    }
    if (
      world.map !== maps[world.scene] ||
      world.ambience !== 'night' ||
      !equal(
        world.camera,
        party.position.map((coordinate, i) => coordinate - [160, 112][i]),
      )
    )
      issue('wrong-night-map-or-camera', row, { map: world.map, camera: world.camera, party })
    if (painted && (row.dialogue == null || row.backdrop == null))
      issue('missing-actual-overlay-or-backdrop', row)
    if (painted && !effect) {
      if (game) {
        if (row.effects.paletteNumber !== 0 || row.effects.nightPalette !== true)
          issue('wrong-night-palette', row, { effects: row.effects })
      } else {
        const audit = row.tintAudit
        if (
          !equal(row.effects.tint, nightTint) ||
          !audit?.before.some((channel) => channel > 7) ||
          !audit.before.every(
            (value, channel) =>
              Math.abs(audit.after[channel] - (value * nightTint[channel]) / 255) <= 2,
          )
        )
          issue('wrong-rendered-night-filter', row, { audit, tint: row.effects.tint })
      }
    }
    for (const { id, frame, facing, asset, frameResourceId, rect } of world.cast) {
      if (
        !facing ||
        !Number.isInteger(frame) ||
        frameResourceId == null ||
        !Number.isFinite(assetNumber(asset)) ||
        !rect.every(Number.isFinite)
      )
        issue('incomplete-actual-sprite-pose', row, { actor: id })
    }
  }
  const painted = rows.filter((row) => row.painted && !row.image.black && row.world && row.party)
  const stable = painted.filter((row) => !row.effect)
  const range = (begin, end) => stable.filter((row) => row.atMs >= begin && row.atMs < end)
  for (const { to, start, end, independent } of stairContacts) {
    const last = range(start, end).at(-1)
    const [foot, facing, frame] =
      to === 'aunt' ? [[1264, 1464], 'right', 9] : [[1248, 1456], 'left', 3]
    if (!independent)
      issue('next-stair-trigger-before-field-control-returned', last, { id: to, start, end })
    if (
      last?.world.scene !== 's003' ||
      !equal(last.party.position, foot) ||
      last.party.facing !== facing ||
      last.party.frame !== frame
    )
      issue('missing-standing-field-paint-before-next-stair-trigger', last, {
        id: to,
        start,
        end,
        actual: last?.party,
      })
  }
  const blackoutWindows = []

  const cuts = transitions
    .filter(({ id }) => !!anchors[id])
    .map(({ id, scene, from, to }) => {
      const start = rows.findIndex((row) => row.atMs >= anchors[id].atMs)
      const firstBlack = rows.findIndex((row, index) => index >= start && row.image.black)
      const arrival = rows.findIndex(
        (row, index) => index > start && row.painted && row.world?.scene === scene,
      )
      const firstVisible = rows.findIndex((row, index) => index >= firstBlack && !row.image.black)
      if (start === -1 || firstBlack < start || arrival < start || firstVisible < arrival) {
        issue('missing-blackout-or-first-visible-landing', rows[start], {
          id,
          start,
          firstBlack,
          arrival,
          firstVisible,
        })
        return { id }
      }
      blackoutWindows.push([firstBlack, firstVisible])
      const reveal = rows.slice(firstVisible).find((row) => row.painted && !row.effect)
      const wrongFrom = rows
        .slice(start, firstBlack)
        .find((row) => !equal(row.party?.position, pos(from)) || hasInk(row.slots))
      const wrongTo = rows
        .slice(firstVisible, (reveal?.id ?? firstVisible) + 1)
        .find(
          (row) =>
            row.world?.scene !== scene ||
            !equal(row.party?.position, pos(to)) ||
            hasInk(row.slots) ||
            assetNumber(row.party?.asset) !== 2,
        )
      if (!reveal || wrongFrom || wrongTo)
        issue('wrong-visible-scene-handoff', wrongFrom ?? wrongTo ?? rows[firstVisible], {
          id,
          from,
          to,
        })
      const visible = rows[firstVisible]
      return {
        id,
        scene,
        source: { atMs: rows[Math.max(0, start - 1)].atMs },
        firstTargetDialogue: { atMs: reveal?.atMs },
        firstVisible: {
          frame: visible.id,
          atMs: visible.atMs,
          camera: visible.world?.camera,
          party: visible.party?.position,
        },
        cast: visible.world && actorView(visible.world.cast, engine),
      }
    })

  let passage = null
  if (!branch) {
    const passageStart = rows.findIndex((row) => row.atMs >= anchors.passageDown.atMs)
    const passageBlack = rows.findIndex((row, index) => index >= passageStart && row.image.black)
    const beforeCut = rows.slice(passageStart, passageBlack)
    const firstLower =
      passageBlack < 0 ? undefined : rows.slice(passageBlack).find((row) => !row.image.black)
    if (passageStart >= 0 && passageBlack >= passageStart && firstLower)
      blackoutWindows.push([passageBlack, firstLower.id])
    const lowerReady = firstLower && stable.find((row) => row.id >= firstLower.id)
    const wrongShaft =
      !firstLower ||
      !lowerReady ||
      rows
        .slice(firstLower.id, Math.max(firstLower.id + 1, lowerReady.id))
        .some(
          (row) =>
            row.world?.scene !== 's001' ||
            !equal(row.party?.position, [656, 584]) ||
            assetNumber(row.party?.asset) !== 193 ||
            row.party?.frame !== 1 ||
            row.party?.facing !== 'down' ||
            hasInk(row.slots),
        )
    if (
      passageStart < 0 ||
      passageBlack < passageStart ||
      wrongShaft ||
      beforeCut.some((row) => !equal(row.party?.position, [1376, 272]) || hasInk(row.slots))
    )
      issue('wrong-secret-passage-first-visible-frame', firstLower, {
        id: 'shaft',
        firstLower: firstLower?.party,
      })

    const cupboard = distinct(
      range(anchors.cover.atMs - 130, anchors.passageDown.atMs).flatMap(({ world }) =>
        world.cast
          .filter(({ id }) => id === 'e8')
          .map(({ position, frame, facing }) => [position, frame, facing]),
      ),
    )
    const coverExpected = Array.from({ length: 5 }, (_, i) => [
      [1376 + i * 4, 288 + i * 2],
      0,
      'down',
    ])
    if (!equal(cupboard, coverExpected))
      issue('missing-cover-push-poses', null, { cupboard, expected: coverExpected })
    const crawl = distinct(
      [
        ...(firstLower ? [firstLower] : []),
        ...range(firstLower?.atMs ?? Infinity, anchors.lowerStairInput.atMs),
      ]
        .filter((row) => row.world.scene === 's001' && row.party.position[0] === 656)
        .map(({ party }) => [
          party.position[1],
          assetNumber(party.asset),
          party.frame,
          party.facing,
        ]),
    )
    const expectedCrawl = [
      [584, 193, 1],
      [589, 193, 1],
      [596, 193, 1],
      [605, 193, 1],
      [616, 193, 1],
      [616, 193, 2],
      [616, 2, 0],
    ].map((pose) => [...pose, 'down'])
    if (!equal(crawl, expectedCrawl))
      issue('wrong-crawl-emergence-sequence', firstLower, { crawl, expected: expectedCrawl })

    passage = { cupboard, crawl, firstVisible: firstLower?.id }
    cuts.push({
      id: 'shaft',
      scene: 's001',
      source: { atMs: rows[Math.max(0, passageStart - 1)].atMs },
      firstTargetDialogue: { atMs: lowerReady?.atMs },
      firstVisible: firstLower && {
        frame: firstLower.id,
        atMs: firstLower.atMs,
        camera: firstLower.world?.camera,
        party: firstLower.party?.position,
      },
      cast: firstLower?.world && actorView(firstLower.world.cast, engine),
    })
  }

  for (const row of rows)
    if (row.image.black && !blackoutWindows.some(([start, end]) => row.id >= start && row.id < end))
      issue('unexpected-black-world-frame', row)

  const motion = []
  for (const [name, { delta, prefix, count, facing }] of Object.entries(steps)) {
    if (!anchors[name]) continue
    const until = { downstairs: 'aunt', lowerStair: 'lowerRoomDoor' }[name]
    const segment = range(anchors[name].atMs, anchors[until]?.atMs ?? Infinity)
    let step = prefix
    const expected = Array.from({ length: count }, (_, index) => {
      step = step.map((axis) => axis + delta[index % delta.length])
      return step
    })
    const nudges = expected.map((foot) => segment.find(({ party }) => equal(party.position, foot)))
    const signature = nudges.map(
      (row) => row && [row.party.position, row.party.facing, row.party.frame],
    )
    const firstNudge = nudges[0]
    const landing = stable.findLast(
      ({ party, atMs, world }) =>
        firstNudge &&
        world.scene === firstNudge.world.scene &&
        atMs >= anchors[name].atMs - 300 &&
        atMs < firstNudge.atMs &&
        equal(party.position, prefix),
    )
    const last = signature.filter(Boolean).map(([, , frame]) => frame)
    const base = facing === 'left' ? 3 : 9
    // The lower stair starts one rightward move from standing phase zero.
    // The eight scripted nudges continue that same cycle after the touch.
    if (name === 'lowerStair') {
      const actual = [landing?.party.frame, ...last]
      const expectedFrames = [10, 9, 11, 9, 10, 9, 11, 9, 10]
      if (!equal(actual, expectedFrames))
        issue('wrong-stair-walk-cycle', landing, { id: name, actual, expectedFrames })
    }
    if (
      !landing ||
      landing.party.facing !== facing ||
      ![base, base + 1, base + 2].includes(landing.party.frame)
    )
      issue('stair-started-before-landing-was-drawn', landing ?? firstNudge, {
        id: name,
        prefix,
        before: landing?.party,
      })
    if (
      signature.some((pose) => !pose || pose[1] !== facing) ||
      ![base, base + 1, base + 2].every((frame) => last.includes(frame))
    )
      issue('wrong-stair-path-or-walk-frames', segment[0], { id: name, signature, expected })
    motion.push({
      id: name,
      landing: landing && [
        landing.id,
        landing.atMs,
        prefix,
        landing.party.facing,
        landing.party.frame,
      ],
      steps: signature,
      beatOffsets: nudges.map((row) => (row && firstNudge ? row.atMs - firstNudge.atMs : null)),
    })
  }

  const dialogue = compareRenderedDialogue(
    rows.map(({ world, slots, atMs, id }) => ({ scene: world?.scene, slots, atMs, id })),
    groups,
    game ? {} : locale,
  )
  const cues = groups.map((group, index) => {
    const { rows: text, scene, slot } = group
    const id = text[0].id
    const full = stable.filter(
      (row) =>
        row.world.scene === scene &&
        row.slots.some(
          (s) =>
            s.slot === slot &&
            fold(s.lines.join('')) === fold(text.map(({ text }) => text).join('')),
        ),
    )
    const first = full[0]
    if (!first) {
      issue('missing-complete-paint', null, { cue: id })
      return { id, complete: 0 }
    }
    const layout = layoutForCue(ink[first.ink] ?? [], group)
    const cast = actorView(first.world.cast, engine)
    const inkRows = layout.filter(([kind]) => kind === 'text').map((entry) => entry[1])
    if (
      text.some((x) => !inkRows.includes(fold(x.text))) ||
      (group.speaker && !layout.some(([kind]) => kind === 'title')) ||
      (group.portrait !== null && !layout.some(([kind]) => kind === 'portrait'))
    )
      issue('missing-real-dialogue-ink', first, { cue: id, layout })
    const changedLayout = full.find(
      (row) => !equal(layoutForCue(ink[row.ink] ?? [], group), layout),
    )
    if (changedLayout) issue('changed-dialogue-layout', changedLayout, { cue: id, layout })
    const changedCast = full.find((row) => !equal(actorView(row.world.cast, engine), cast))
    if (changedCast) issue('changed-dialogue-cast', changedCast, { cue: id, cast })
    if (full.some((row) => (luminance[row.backdrop]?.mean ?? 0) <= 7))
      issue('dialogue-over-invisible-background', first, { cue: id })
    const expectedPaired = ['dlg.659', 'dlg.664', 'dlg.674'].includes(id) ? groups[index - 1] : null
    const other = first.slots.find((s) => s.slot !== slot && hasInk([s]))
    if (
      expectedPaired
        ? fold(other?.lines.join('') ?? '') !==
          fold(expectedPaired.rows.map(({ text }) => text).join(''))
        : other
    )
      issue('wrong-retained-dialogue-at-cue', first, { cue: id, other })
    return {
      id,
      frame: first.id,
      firstAtMs: first.atMs,
      lastAtMs: full.at(-1).atMs,
      complete: full.length,
      layout,
      backdrop: luminance[first.backdrop]?.mean,
      camera: first.world.camera,
      cast,
    }
  })

  const pacing = []
  if (!branch) {
    const cast = (row) =>
      actorView(
        row.world.cast.filter(({ id }) => actorIds.includes(id)),
        engine,
      )
    const sets = Object.fromEntries(cues.map((cue) => [cue.id, cue]))
    for (const [id, from, to] of [
      ['miao-start-walking', 'dlg.668', 'dlg.672'],
      ['miao-walk-out', 'dlg.677', 'dlg.681'],
    ]) {
      const segment = range(sets[from].firstAtMs, sets[to].firstAtMs + 1)
      const advances = segment
        .map((row) => ({ row, pose: cast(row) }))
        .filter(({ pose }, i, samples) => i === 0 || !equal(pose, samples[i - 1].pose))
      const movements = advances.map(({ pose }) => pose)
      const changed = advances[1]?.row
      const previousPage = groups.find(({ rows }) => rows[0].id === from).rows[0].text
      const oldInk =
        changed &&
        segment
          .slice(segment.indexOf(changed))
          .find((row) =>
            row.slots.some(({ lines }) =>
              lines.some((line) => line && fold(previousPage).startsWith(fold(line))),
            ),
          )
      if (!changed || oldInk)
        issue('missing-miao-motion-or-old-dialogue', oldInk ?? changed, { id })
      pacing.push({
        id,
        movements,
        beatOffsets: advances.slice(1).map(({ row }) => row.atMs - changed.atMs),
      })
    }
    const finalMiao = stable.find((row) => row.id === sets['dlg.681'].frame)
    if (!finalMiao || cast(finalMiao).length || finalMiao.world.cast.some(({ id }) => id === 'e62'))
      issue('leftover-npc-by-the-inn-door', finalMiao)
    const staticWait = range(sets['dlg.672'].firstAtMs, sets['dlg.677'].lastAtMs)
    if (distinct(staticWait.map(cast)).length !== 1) issue('miao-moved-during-reply', staticWait[0])
  }
  const music = distinct(
    rows.filter(({ world }) => world).map(({ effects }) => assetNumber(effects.music)),
  )
  if (!equal(music, [36])) issue('wrong-night-music', rows.at(-1), { music })
  const scenery = {}
  for (const scene of journey.sceneVisits) {
    const positions = new Map()
    for (const row of painted.filter(({ world }) => world.scene === scene)) {
      const key = JSON.stringify(row.party.position)
      const cast = actorView(
        row.world.cast.filter(({ id }) => id !== 'party' && id !== 'e8' && !actorIds.includes(id)),
        engine,
      )
      const appearances = positions.get(key) ?? []
      if (!appearances.some((pose) => equal(pose, cast))) appearances.push(cast)
      positions.set(key, appearances)
    }
    scenery[scene] = [...positions.entries()]
      .filter(([, appearances]) => appearances.some((cast) => cast.length))
      .sort(([a], [b]) => a.localeCompare(b))
  }
  const idleMiao = branch
    ? []
    : distinct(
        range(anchors.lowerRoomDoor.atMs, anchors.miaoLanding.atMs)
          .filter(({ world }) => world.scene === 's003')
          .map(({ world }) =>
            actorView(
              world.cast.filter(({ id }) => actorIds.includes(id)),
              engine,
            ),
          ),
      )
  const terminal = rows.at(-1)
  if (
    terminal.world?.scene !== journey.end.scene ||
    hasInk(terminal.slots) ||
    !equal(terminal.party?.position, pos(journey.end.position)) ||
    terminal.image.black ||
    terminal.effect
  )
    issue('wrong-first-free-end-frame', terminal)
  return {
    findings: [...issues.values(), ...dialogue.findings],
    castFrames: painted.length,
    scenery,
    idleMiao,
    passage,
    cuts,
    cues,
    motion,
    pacing,
    music,
    terminal: {
      cast: terminal.world && actorView(terminal.world.cast, engine),
      atMs: terminal.atMs,
    },
  }
}
