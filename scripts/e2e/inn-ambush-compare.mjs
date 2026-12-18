import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { parseIndexedRleChunk } from '../../packages/shared/src/rle.ts'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { readSources, scenarios } from './boss-entrances/scenarios.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  INN_AMBUSH_CONTACT,
  INN_AMBUSH_END,
  INN_AMBUSH_FRESH,
  INN_AMBUSH_ROUTES,
  INN_AMBUSH_SCENES,
  INN_AMBUSH_START,
} from './inn-ambush-route.mjs'
import { assertInputLedger, bindStoryPresses } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const fragment = '022'
const names = ['li-xiaoyao', 'zhao-linger']
const maps = { s004: 'map-001', s003: 'map-010', s001: 'map-012' }
const asset = (value) => (typeof value === 'string' ? Number(value.split(/[.-]/u).at(-1)) : value)
const normalized = (value) =>
  String(value ?? '')
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
const sorted = (values) =>
  values.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
const compact = (values) => values.filter((value, i) => !equal(value, values[i - 1]))
const vector = (value, length) =>
  Array.isArray(value) && value.length === length && value.every(Number.isFinite)
const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const cameraAt = ([x, y]) => [x - 160, y - 112]
const sceneIndex = (scene) => Number(scene.slice(1)) + 1
const sprite = (row, id = 'party') => row?.cast.find((pose) => pose.id === id)
const leaf = (event) => event.occurrence?.command?.command
const ambushPath = (...indices) => ['initial', 0, 'call:yuhang-inn-miao-ambush', ...indices]
const pin = ({ path, sha256, byteLength }) => ({ path, sha256, byteLength })
const caption = (slot) =>
  slot.lines.some(Boolean) || slot.speaker !== null || slot.portrait !== null
const hasInk = (row) => row.marks.length > 0 || row.slots.some(caption)
const crew = (id) => id === 'party' || /^(party-member|follower)-\d+$/u.test(id)
const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))

function collect(engine) {
  const findings = new Map()
  return {
    findings,
    issue(issue, row, details = {}) {
      const key = JSON.stringify([issue, row?.world?.scene, details.id])
      if (!findings.has(key))
        findings.set(key, { engine, issue, frame: row?.id, atMs: row?.atMs, ...details })
    },
  }
}

export function displayRows(presentation, bounds) {
  const { engine, width, height, frames, worlds, dialogues, ink, pixels } = presentation
  assertDialogueCursors(presentation)
  assert.deepEqual([width, height, presentation.overflow, presentation.errors], [64, 40, false, []])
  const images = pixels.map((sample) => {
    const luma = Buffer.from(sample, 'base64')
    assert.equal(luma.length, width * height)
    return { luma, black: luma.every((value) => value <= 7) }
  })
  const rows = frames.map((frame, index) => {
    assert.equal(frame.id, index, 'missing native submission')
    assert(Number.isFinite(frame.atMs) && (index === 0 || frame.atMs > frames[index - 1].atMs))
    assert(images[frame.pixels] && frame.effects, 'missing final composite submission')
    const world = worlds[frame.world]
    assert(frame.world === null || world, 'unbound world composition')
    assert(frame.dialogue === null || dialogues[frame.dialogue], 'unbound painted dialogue')
    assert(frame.ink === null || ink[frame.ink], 'unbound painted ink')
    assert(frame.backdrop === null || images[frame.backdrop], 'unbound native backdrop')
    const cast = (world?.cast ?? []).map(({ asset: source, rect, ...pose }) => ({
      ...pose,
      asset: asset(source),
      rect:
        engine === 'reforge' && crew(pose.id) && vector(rect, 4)
          ? [rect[0], rect[1] - 3, rect[2], rect[3]]
          : rect,
    }))
    const black = images[frame.pixels].black
    const fading =
      frame.effects.held ||
      frame.effects.blackHold ||
      (engine === 'game' ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0)
    return {
      ...frame,
      world,
      cast,
      black,
      fading,
      image: images[frame.pixels],
      backdropImage: images[frame.backdrop],
      slots: dialogues[frame.dialogue] ?? [],
      marks: ink[frame.ink] ?? [],
      backdropBlack: images[frame.backdrop]?.black,
      lit: Boolean(frame.painted && world && !black && !frame.effects.battle),
    }
  })
  assert(rows.length > 0, 'missing captured presentations')
  if (!bounds) return rows
  const first = rows.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs)
  assert(first >= 0 && bounds.startAtMs < bounds.endAtMs)
  return rows.slice(first).filter(({ atMs }) => atMs <= bounds.endAtMs)
}

export function witness(row) {
  if (!row) return null
  const [cx, cy] = row.world?.camera ?? []
  const overlaps = ([x, y, w, h], [left, top, width, height]) =>
    x < left + width && x + w > left && y < top + height && y + h > top
  const covers = (row.world?.cover ?? []).filter(({ rect: [x, y, w, h] }) =>
    row.cast.some((pose) => overlaps([cx + x, cy + y, w, h], pose.rect)),
  )
  const layers = row.cast.flatMap((pose) =>
    row.cast
      .filter((other) => pose.drawOrder < other.drawOrder && overlaps(pose.rect, other.rect))
      .map(({ id }) => `${pose.id}/${id}`),
  )
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    map: row.world?.map,
    camera: row.world?.camera,
    music: asset(row.effects.music),
    cast: row.cast,
    slots: row.slots,
    occlusion: {
      tiles: [
        ...new Set(covers.map(({ tile, rect, depth }) => JSON.stringify([tile, rect, depth]))),
      ].sort(),
      actors: layers.sort(),
    },
  }
}

function actorPose({ id, asset, position, facing, frame, rect }) {
  return { id, asset, position, facing, frame, rect }
}

function poseWithoutRect({ id: _id, rect: _rect, ...pose }) {
  return pose
}

export async function inspectDraws(rows, story, atlas, issue, sceneMaps = maps) {
  const resources = new Map(story.resources.map((entry) => [entry.order, entry]))
  const checked = new Set()
  for (const row of rows) {
    if (row.cinematic) issue('unexpected-cinematic-layer', row)
    if (!row.painted || !row.world || row.effects.battle) continue
    const { world, cast } = row
    const lead = sprite(row)
    if (
      world.map !== sceneMaps[world.scene] ||
      !vector(world.camera, 2) ||
      (row.lit && (!lead || !equal(cameraAt(lead.position), world.camera)))
    )
      issue('wrong-drawn-world-or-camera', row, { actual: witness(row) })
    if (row.backdropBlack && row.slots.some(caption) && !row.fading)
      issue('black-world-under-visible-dialogue', row)
    assert(
      Array.isArray(world.cover) &&
        world.cover.every(({ rect, depth }) => vector(rect, 4) && Number.isFinite(depth)),
      'missing actual foreground tile submissions',
    )
    if (new Set(cast.map(({ id }) => id)).size !== cast.length)
      issue('duplicate-visible-actor', row)
    for (const pose of cast) {
      const { id, position, rect, facing, asset, frame, drawOrder, frameResourceId } = pose
      const actual = resources.get(frameResourceId)
      if (
        !vector(position, 2) ||
        !vector(rect, 4) ||
        !['left', 'right', 'up', 'down'].includes(facing) ||
        !Number.isInteger(asset) ||
        !Number.isInteger(frame) ||
        !Number.isInteger(drawOrder) ||
        !actual ||
        !equal(rect.slice(2), [actual.width, actual.height])
      ) {
        issue('unbound-visible-actor-draw', row, { id, actual: pose })
        continue
      }
      const lookup = `${asset}/${frame}`
      const pair = `${lookup}/${frameResourceId}`
      if (checked.has(pair)) continue
      checked.add(pair)
      if (!atlas.has(lookup))
        atlas.set(
          lookup,
          readWorldSpritePose(asset, frame).catch(() => null),
        )
      const original = await atlas.get(lookup)
      if (
        !original ||
        !equal(actual.pixels, [...original.pixels]) ||
        !equal(actual.opaque, [...original.opaque])
      )
        issue('wrong-original-sprite-resource', row, { id, asset, frame, frameResourceId })
    }
  }
}

export function standing(rows, marker, expected, issue, id) {
  const row = rows.find(({ id }) => id === marker?.frameId)
  const pose = sprite(row)
  if (
    !row?.lit ||
    row.fading ||
    hasInk(row) ||
    row.world.scene !== expected.scene ||
    row.atMs !== marker.atMs ||
    !equal(pose?.position, foot(expected.position)) ||
    !equal(pose?.position, marker.position) ||
    pose?.facing !== expected.facing ||
    marker.facing !== expected.facing ||
    !equal(row.world.camera, cameraAt(foot(expected.position)))
  )
    issue('wrong-native-standing-frame', row, { id, marker, expected, actual: witness(row) })
  return witness(row)
}

function verifyRoute(report, story, fresh) {
  const { engine, route, contact, actions } = report
  const game = engine === 'game'
  assertInputLedger(actions, { requireReceipts: true })
  assertInputLedger(route.inputs, { requireReceipts: true })
  const legs = fresh ? [...INN_AMBUSH_ROUTES, INN_AMBUSH_FRESH] : INN_AMBUSH_ROUTES
  assert.equal(route.legs.length, legs.length)
  const out = legs.map((spec, index) => {
    const leg = route.legs[index]
    const trace = index < INN_AMBUSH_ROUTES.length ? story : fresh
    const plan = fixedRoutePlan(engine, spec)
    assert.deepEqual(leg.inputPlan, plan)
    const receipt = committedRouteReceipt({
      ...leg,
      id: spec.id,
      engine,
      trace,
      scene: spec.scene,
      ready: true,
      inputCount: plan.steps.length,
      end: {
        scene: game ? sceneIndex(plan.completion.scene) : plan.completion.scene,
        position: plan.completion.position,
      },
    })
    assert.deepEqual(receipt, leg.replay)
    assert.deepEqual(
      receipt.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    return receipt
  })
  const plan = fixedRoutePlan(engine, INN_AMBUSH_CONTACT)
  assert.deepEqual(contact.inputPlan, plan)
  // The native hostile caller is proved separately from the movement commits.
  const approach = committedRouteReceipt({
    ...contact,
    id: plan.id,
    engine,
    trace: story,
    scene: INN_AMBUSH_CONTACT.scene,
    ready: true,
    inputCount: plan.steps.length,
    end: { scene: game ? 4 : 's003', position: plan.completion.position },
  })
  assert.deepEqual(
    approach.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  const keydown = story.inputs.filter(
    ({ atMs, type, repeat, key }) =>
      type === 'keydown' && !repeat && key === 'ArrowUp' && atMs <= contact.contacts[0].atMs,
  )
  assert(keydown.length >= 2, 'missing native approach keys')
  return fresh ? [...out.slice(0, -1), approach, out.at(-1)] : [...out, approach]
}

function inspectCalls(trace, engine, commands, issue) {
  const game = engine === 'game'
  const { causes } = trace
  function once(id, find) {
    const hits = causes.filter(find)
    assert.equal(hits.length, 1, `native ${id} occurrence`)
    return hits[0]
  }
  function pc(ip, scene, actor, continues = false) {
    const matches = (event) =>
      event.phase === 'command' &&
      event.ip === ip &&
      event.scene === scene &&
      (actor === undefined || event.actor === actor) &&
      equal(event.command, commands[ip])
    if (!continues) return once(`original script ${ip}`, matches)
    const events = causes.filter(matches)
    assert.equal(new Set(events.map(({ runId }) => runId)).size, 1, `original ${ip} continuation`)
    return ip === 2882 ? events.at(-1) : events[0]
  }
  const run = (scene, kind, behavior, entity) =>
    once(
      `${scene}/${entity ?? 'onEnter'}/${behavior}`,
      ({ phase, author }) =>
        phase === 'run-started' &&
        author?.kind === kind &&
        author.scene === scene &&
        (author.behavior ?? author.hook) === behavior &&
        (entity === undefined || (author.entity === entity && author.channel === 'trigger')),
    )
  const command = (root, description, predicate) =>
    once(
      description,
      (event) =>
        event.runId === root.runId &&
        event.phase === 'command' &&
        predicate(leaf(event) ?? event.occurrence?.command?.request),
    )
  const door = game ? pc(43, 's004', 94) : run('s004', 'entity-behavior', 'default', 'e94')
  const e59 = game ? pc(2719, 's003', 59) : run('s003', 'entity-behavior', 'legacy-002', 'e59')
  const entry = game
    ? pc(44, 's004', 94)
    : command(door, 'hall load', (op) => op?.kind === 'loadScene' && op.scene === 's003')
  const caller = game
    ? pc(2721, 's003', 59)
    : once(
        'actual e59 battle request',
        (event) =>
          event.runId === e59.runId &&
          event.phase === 'command' &&
          event.occurrence?.command?.kind === 'startBattle' &&
          equal(
            [
              event.occurrence.command.request.enemyTeamId,
              event.occurrence.command.request.fieldId,
              event.occurrence.command.request.boss,
            ],
            ['team-19', 24, true],
          ),
      )
  if (!game) {
    const choreography = caller.occurrence.command.request.choreography
    if (
      !Array.isArray(choreography) ||
      choreography.length !== 1 ||
      !equal(
        [choreography[0].at, choreography[0].once, choreography[0].when],
        ['battleStart', true, { kind: 'playerInParty', role: 'zhao-linger' }],
      )
    )
      issue('ambush-dialogue-not-bound-to-the-native-encounter-start', null, { choreography })
  }
  const aftermath = game ? pc(2722, 's003', 59) : e59
  const fade = game
    ? pc(2856, 's003', 59, true)
    : command(e59, 'aftermath fade', (op) => op?.kind === 'fade' && op.dir === 'out')
  const upstairs = game
    ? pc(2870, 's003', 59)
    : command(e59, 'upstairs load', (op) => op?.kind === 'loadScene' && op.scene === 's001')
  const bedroom = game ? pc(2876, 's001') : run('s001', 'scene-hook', 'legacy-001')
  const revealStarts = game
    ? [pc(2878, 's001')]
    : causes.filter(
        (event) =>
          event.phase === 'leaf-completed' &&
          event.runId === bedroom.runId &&
          event.sceneVisit === bedroom.sceneVisit &&
          equal(event.occurrence?.path, ['initial', 'entry', 'prepare', 2]) &&
          equal(leaf(event), { kind: 'playMusic', asset: 'music.pal.024' }),
      )
  const terminal = game
    ? pc(2882, 's001', undefined, true)
    : once(
        'upstairs hook completion',
        (event) => event.phase === 'run-ended' && event.runId === bedroom.runId,
      )
  const bedroomReveal = revealStarts.length === 1 ? revealStarts[0] : null
  const ordered = [
    door,
    entry,
    e59,
    caller,
    game ? aftermath : null,
    fade,
    upstairs,
    bedroom,
    bedroomReveal,
    terminal,
  ].filter(Boolean)
  assert(
    ordered.every((event, i) => i === 0 || ordered[i - 1].order <= event.order),
    'wrong native story caller order',
  )
  return { door, e59, caller, aftermath, fade, upstairs, bedroom, bedroomReveal, terminal }
}

function groupText(group) {
  return normalized(group.rows.map(({ text }) => text).join(''))
}

function sameSlot(slot, group, locale) {
  return (
    slot.slot === group.slot &&
    slot.portrait === group.portrait &&
    slot.portraitLayout === group.portraitLayout &&
    normalized(locale[slot.speaker] ?? slot.speaker).replace(/：$/u, '') ===
      normalized(group.speaker) &&
    normalized(slot.lines.join('')) === groupText(group)
  )
}

function expectedRetained(groups, commands) {
  let visible = []
  return groups.map((group, i) => {
    const previous = groups[i - 1]
    const resets =
      !previous ||
      previous.scene !== group.scene ||
      commands
        .slice(previous.rows.at(-1).ip + 1, group.rows[0].ip)
        // Setting an automatic script (0x24) also runs the pre-command clear.
        .some(({ opcode }) => [0x05, 0x09, 0x24, 0x50].includes(opcode))
    if (resets) visible = []
    visible = visible.filter(({ slot }) => slot !== group.slot)
    const retained = visible
    visible = [...visible, group]
    return retained
  })
}

function inspectInk(row, active, groups, engine, locale, issue) {
  const expected = groups.flatMap(({ slot, portraitLayout, speaker, rows }) => {
    const top = slot === 'top'
    const x = portraitLayout ? (top ? 96 : 20) : 44
    const y = top ? 26 : 126
    return [
      ...(speaker ? [['title', `${speaker}：`, portraitLayout ? (top ? 80 : 4) : 12, y - 18]] : []),
      ...rows.map(({ text }, index) => ['text', normalized(text), x, y + 18 * index]),
    ]
  })
  const actual = row.marks
    .filter(([kind]) => kind === 'title' || kind === 'text')
    .map(([kind, value, x, y]) => [kind, normalized(locale[value] ?? value), x, y])
  const portraits = row.marks.filter(([kind]) => kind === 'portrait')
  const selected = groups.filter(({ portrait }) => portrait !== null)
  const positioned = selected.every(({ slot, portrait }) =>
    portraits.some(([, value, x, y, w, h]) => {
      const [cx, cy] = slot === 'top' ? [48, 55] : [270, 144]
      const half = engine === 'game' ? (size) => Math.floor(size / 2) : (size) => size / 2
      return asset(value) === portrait && x === cx - half(w) && y === cy - half(h)
    }),
  )
  const cursorY = (active.slot === 'top' ? 26 : 126) + 18 * (active.rows.length - 1)
  const cursors = row.marks.filter(([kind]) => kind === 'cursor')
  if (
    !equal(sorted(actual), sorted(expected)) ||
    !positioned ||
    portraits.length !== selected.length ||
    cursors.length !== 1 ||
    cursors[0][3] !== cursorY ||
    row.dialogueWait !== active.slot
  )
    issue('wrong-painted-dialogue-layout', row, {
      id: active.rows[0].id,
      expected,
      actual: row.marks,
    })
}

function retainedInk(row, group) {
  const top = group.slot === 'top'
  const y = top ? 26 : 126
  return (
    group.rows.every(({ text }, i) =>
      row.marks.some(
        ([kind, value, , rowY]) =>
          kind === 'text' && rowY === y + 18 * i && normalized(value) === normalized(text),
      ),
    ) &&
    (group.portrait === null ||
      row.marks.some(
        ([kind, value, , rowY]) =>
          kind === 'portrait' && asset(value) === group.portrait && (top ? rowY < 80 : rowY >= 80),
      ))
  )
}

export function inspectInnAmbushDialogue(
  rows,
  pages,
  groups,
  commands,
  confirmations,
  engine,
  locale,
  issue,
) {
  const authoritative = compareRenderedDialogue(
    rows.map((row) => ({
      scene: row.world?.scene ?? groups[0].scene,
      atMs: row.atMs,
      slots: row.slots,
    })),
    groups,
    locale,
  )
  for (const finding of authoritative.findings)
    issue(
      finding.issue,
      rows.find(({ atMs }) => atMs === finding.atMs),
      { id: finding.rows?.[0]?.id, finding },
    )
  if (pages.length !== groups.length)
    issue('wrong-native-dialogue-page-count', null, {
      id: groups[0].rows[0].id,
      expected: groups.length,
      actual: pages.length,
    })
  const retained = expectedRetained(groups, commands)
  return groups.map((group, i) => {
    const ids = group.rows.map(({ id }) => id)
    const page = pages[i]
    const window = rows.filter(
      ({ atMs, world }) =>
        atMs > (pages[i - 1]?.atMs ?? -1) &&
        atMs <= page?.atMs &&
        (world?.scene ?? groups[0].scene) === group.scene,
    )
    const row = window.findLast(
      (candidate) =>
        !candidate.black && candidate.slots.some((slot) => sameSlot(slot, group, locale)),
    )
    const keydown = confirmations[i]
    if (
      !row ||
      normalized(page?.text) !== groupText(group) ||
      (page.scene !== undefined && page.scene !== group.scene) ||
      (engine === 'reforge' && !equal(page.ids, ids))
    ) {
      issue('dialogue-page-not-bound-to-real-draw', row, { id: ids[0], expected: group, page })
      return { ids }
    }
    // The page sample, physical edge and composites share the same browser clock.
    const ready = window.find((candidate) => candidate.id === page.readyFrame)
    const confirmed = rows.filter(
      (candidate) => candidate.atMs >= ready?.atMs && candidate.atMs < keydown?.atMs,
    )
    const changed = confirmed.find(
      (candidate) =>
        candidate.black || !candidate.slots.some((slot) => sameSlot(slot, group, locale)),
    )
    if (
      !keydown ||
      !ready ||
      page.atMs - ready.atMs < 5 ||
      (engine === 'reforge' && !row.effects.battle && ready.id === row.id) ||
      page.sampledFrame !== row.id ||
      page.sampledFrame !== window.at(-1)?.id ||
      page.atMs - row.atMs < 3 ||
      changed ||
      keydown.atMs < page.atMs ||
      keydown.atMs >= (pages[i + 1]?.atMs ?? Infinity)
    )
      issue('dialogue-page-not-confirmed-once', changed ?? row, {
        id: ids[0],
        keydown,
        sampledFrame: page.sampledFrame,
      })
    const visible = [...retained[i], group]
    const active = window.findIndex((entry) =>
      entry.slots.some((slot) => slot.slot === group.slot && caption(slot)),
    )
    const gap =
      active >= 0 &&
      window
        .slice(active)
        .find((entry) =>
          retained[i].some(
            (expected) =>
              !entry.slots.some((slot) => sameSlot(slot, expected, locale)) ||
              !retainedInk(entry, expected),
          ),
        )
    if (gap)
      issue('wrong-retained-dialogue-slots', gap, {
        id: ids[0],
        expected: visible,
        actual: gap.slots,
      })
    for (const draw of confirmed) {
      if (
        !gap &&
        (draw.slots.filter(caption).length !== visible.length ||
          visible.some((expected) => !draw.slots.some((slot) => sameSlot(slot, expected, locale))))
      )
        issue('wrong-retained-dialogue-slots', draw, {
          id: ids[0],
          expected: visible,
          actual: draw.slots,
        })
      if (draw.world && draw.backdropBlack !== false)
        issue('missing-live-background-under-dialogue', draw, { id: ids[0] })
      inspectInk(draw, group, visible, engine, locale, issue)
    }
    return { ...witness(row), ids, slot: group.slot, confirmedAtMs: keydown?.atMs, ink: row.marks }
  })
}

export function presses(report, delivered, reason) {
  const confirm = report.engine === 'game' ? 'Space' : 'Enter'
  return report.actions
    .filter((action) => action.reason === reason)
    .map((action) => {
      assert.equal(action.key, confirm)
      const edge = delivered.get(action)
      assert(edge, 'confirmation lacks an observed press')
      return { key: confirm, atMs: edge.atMs }
    })
}

export function unitCommand(turn, slot, action, game) {
  const kind = game
    ? ({ magic: 'cast', 'throw-item': 'throw' }[action.type] ?? action.type)
    : action.kind
  return {
    turn,
    actorId: names[slot],
    kind,
    itemId: kind === 'throw' ? String(game ? action.actionId : action.itemId) : null,
    skillId: kind === 'cast' ? String(game ? action.actionId : action.skillId) : null,
    target: game
      ? action.target === -1
        ? null
        : action.target
      : (action.targetEnemyIdx ?? action.targetAllyIdx ?? action.targetPlayerIdx ?? null),
  }
}

function savedEscortTarget(prior, engine, itemDefense) {
  const parts = ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory']
  const game = engine === 'game'
  const saved = game ? prior.gs.PlayerRolesRuntime : prior.world.party[0]
  assert.equal(game ? names[prior.gs.partyMembers[0]] : saved.id, 'li-xiaoyao')
  const level = game ? saved.rgwLevel[0] : saved.level
  const hp = game ? saved.rgwHP[0] : saved.hp
  const base = game ? saved.rgwDefense[0] : saved.defense
  const speed = game ? saved.rgwDexterity[0] : saved.speed
  assert([level, hp, base, speed].every((n) => Number.isSafeInteger(n) && n > 0))
  const gear = parts.map((part, index) => {
    const id = String(game ? saved.rgwEquipment[index][0] : saved.equipment[part])
    const defense = itemDefense.get(id)
    assert(Number.isSafeInteger(defense), `unverified defensive equipment ${part}/${id}`)
    return { part, id, defense }
  })
  if (game) {
    assert.deepEqual(
      prior.gs.rgPlayerStatus[0],
      Array(9).fill(0),
      'escort target entered with a status',
    )
    assert.deepEqual(
      prior.gs.rgEquipmentEffect.map(({ rgwDefense }) => rgwDefense[0]),
      [...gear.map(({ defense }) => defense), 0],
      'disk equipment effects disagree with catalog',
    )
  }
  const equipped = base + gear.reduce((sum, item) => sum + item.defense, 0)
  return { level, hp, base, speed, equipped, gear }
}

export function proveInnAmbushEscortHit({ prior, engine, events, enemy, itemDefense }) {
  const target = savedEscortTarget(prior, engine, itemDefense)
  const game = engine === 'game'
  const actions = events.filter(({ kind }) => kind === 'action')
  const describe = (event) => {
    const { action } = event
    const side = game ? (event.actor.isEnemy ? 'enemy' : 'player') : action.side
    const slot = game ? event.actor.idx : action.idx
    const command = unitCommand(event.turn, slot, action, game)
    return [event.turn, side, slot, command.kind, command.target, command.itemId]
  }
  const scope = [1, 'enemy', 0, 'attack', 0, null]
  const matching = actions.filter((event) => equal(describe(event), scope))
  assert.equal(matching.length, 1, 'one first-round enemy-495 slot-zero hit on Xiaoyao required')
  const [hit] = matching
  const index = actions.indexOf(hit)
  assert.deepEqual(
    actions.slice(0, index).map(describe),
    [
      [1, 'player', 1, 'throw', null, '71'],
      [1, 'player', 0, 'throw', null, '70'],
      [1, 'enemy', 1, 'attack', 1, null],
      [1, 'enemy', 1, 'attack', 1, null],
    ],
    'the documented hit requires the original four preceding actions',
  )
  const previous = actions[index - 1]
  assert.equal(enemy.id, 'enemy-495')
  assert.equal(enemy.equivalentItemRate, 0)
  assert.equal(previous.slots[0].id, enemy.id)
  assert.equal(hit.slots[0].id, enemy.id)
  const ready = events.find(({ kind }) => kind === 'prepared')?.players[0]
  const before = previous.party[0]
  const after = hit.party[0]
  assert.deepEqual([ready?.id ?? ready?.roleId, ready?.hp], ['li-xiaoyao', target.hp])
  assert.deepEqual(
    [before.id, before.hp, after.id, after.mp],
    ['li-xiaoyao', target.hp, 'li-xiaoyao', before.mp],
  )
  if (game) assert.deepEqual([hit.before[0].hp, hit.before[0].defending], [before.hp, false])
  else assert.deepEqual([ready.defense, hit.action.blocked], [target.equipped, false])
  const rng = events.filter(
    ({ kind, order }) => kind === 'rng' && order > previous.order && order < hit.order,
  )
  assert.equal(rng.length, 5, 'enemy decision, guard, two damage rolls and equivalent-item roll')
  assert(rng.every(({ value }) => Number.isFinite(value) && value >= 0 && value < 1))
  const [decision, guardRoll, attackRoll, damageRoll, equivRoll] = rng.map(({ value }) => value)
  assert(Math.floor(17 * guardRoll) < 10, 'this proof only covers the unguarded original hit')
  const strength = Math.max(0, enemy.attackStrength + (enemy.level + 6) * 6)
  const attackBonus = Math.floor(3 * attackRoll)
  const attack = strength + attackBonus
  const flatBonus = Math.floor(2 * damageRoll)
  // The disk truncates to SHORT after the base formula and again after applying physical resistance.
  const defense = target.equipped
  const unresisted =
    attack > defense
      ? Math.trunc(attack * 2 - defense * 1.6 + 0.5)
      : Math.max(0, Math.trunc(attack - defense * 0.6 + 0.5))
  const resistance = 2
  const expected = Math.min(before.hp, Math.max(1, Math.trunc(unresisted / resistance) + flatBonus))
  const observed = before.hp - after.hp
  assert.equal(
    observed,
    expected,
    `escort HP ${before.hp} to ${after.hp} must lose ${expected} at defense ${defense}`,
  )
  if (!game) assert.equal(hit.action.damage, expected)
  return {
    engine,
    index,
    turn: hit.turn,
    actionOrder: hit.order,
    atMs: hit.atMs,
    target,
    enemy,
    beforeHp: before.hp,
    afterHp: after.hp,
    expected,
    observed,
    attack: { strength, attackBonus, flatBonus, unresisted, resistance },
    rng: {
      orders: rng.map(({ order }) => order),
      decision,
      guardRoll,
      attackRoll,
      damageRoll,
      equivRoll,
    },
  }
}

export function proveInnAmbushCountercastSteps(track, cast, idleFrames) {
  const { from, cueRequest } = cast
  if (!cueRequest || !Number.isInteger(idleFrames)) return null
  const draws = track.flatMap((event, index) =>
    event.order > from && event.order < cueRequest.order ? [{ event, index }] : [],
  )
  if (
    !equal(
      draws.map(({ event }) => [event.x, event.y, event.fading]),
      [
        [112, 132, false],
        [116, 134, false],
      ],
    )
  )
    return null
  const [first, second] = draws.map(({ event }) => event)
  if (
    first.frame !== second.frame ||
    !Number.isInteger(first.frame) ||
    first.frame < 0 ||
    first.frame >= idleFrames ||
    Math.abs(second.atMs - first.atMs - 40) > 22 ||
    Math.abs(cueRequest.atMs - second.atMs - 40) > 22
  )
    return null
  return {
    actionOrder: cast.actionOrder,
    frame: first.frame,
    indices: draws.map(({ index }) => index),
    draws: [first, second].map(({ order, atMs, x, y }) => ({ order, atMs, x, y })),
  }
}

export function bindInnAmbushBattleMenu(menu, composites) {
  const draw = (atMs) => composites.find((row) => row.atMs >= atMs)
  const frame = draw(menu.atMs)
  assert(frame, 'native battle menu was never composited')
  // A fighter and the menu can be drawn separately into the same submitted canvas.
  const beforeMenu = ({ atMs }) => draw(atMs)?.id < frame.id
  return { frame, draw, beforeMenu }
}

function inspectBattleDraws(engine, events, source, menu, reward, rows, menuPaint, issue) {
  const poses = events.filter(({ kind }) => kind === 'fighter-drawn')
  const { frame: menuFrame, draw: clockRow, beforeMenu } = menuPaint
  const roster = [
    ['enemy', 0, 70, 140],
    ['enemy', 1, 100, 126],
    ['enemy', 2, 160, 100],
    ['player', 0, 200, 176],
    ['player', 1, 256, 152],
  ]
  const opened = [],
    trajectories = [],
    idle = []
  const effectsDrawn = inspectInnAmbushEffects(
    { engine, events, source, menu, reward, rows },
    issue,
  )
  const countercast = effectsDrawn.find(({ side, slot }) => side === 'enemy' && slot === 1)
  let countercastSteps
  for (const [side, slot, x, y] of roster) {
    const id = `${side}:${slot}`
    const sheet = source.fighterSheets[side][slot]
    const track = poses.filter((pose) => pose.side === side && pose.slot === slot)
    const first = track[0]
    const append = (event) => [event.x, event.y, event.frame, event.size, event.fading]
    if (
      !first ||
      !beforeMenu(first) ||
      !equal([first.x, first.y, first.frame, first.fading], [x, y, 0, false]) ||
      (side === 'player' && asset(first.asset) !== slot)
    )
      issue('missing-or-wrong-first-battle-fighter-draw', clockRow(first?.atMs), {
        id,
        actual: first,
      })
    const bad = track.find(
      (event) =>
        !vector([event.x, event.y], 2) ||
        !sheet[event.frame] ||
        !equal(sheet[event.frame], event.size),
    )
    if (bad) issue('wrong-drawn-battle-fighter-frame-size', clockRow(bad.atMs), { id, actual: bad })
    const intro = track.filter(beforeMenu)
    idle.push({
      id,
      frames: intro.map(({ atMs, frame, x, y }) => ({
        atMs,
        frame,
        x,
        y,
        submission: clockRow(atMs).id,
      })),
    })
    const active = track.filter(
      ({ atMs }) => atMs < reward.atMs && clockRow(atMs)?.id >= menuFrame.id,
    )
    if (!active.length || (side === 'enemy' && !active.some(({ fading }) => fading)))
      issue('missing-fighter-during-real-actions-or-defeat', menuFrame, { id })
    // Idle loops use different drawing clocks. Moving, defending, hurt and fade poses remain observable.
    const notable = (event) =>
      side === 'player' ||
      event.fading ||
      event.x !== x ||
      event.y !== y ||
      event.frame >= source.enemyIdleCounts[slot]
    const moving = active.filter(notable)
    const states = moving.map(append)
    trajectories.push({ id, poses: compact(states) })
    if (id === 'enemy:1' && countercast) {
      const distinct = moving.filter((_, index) => !equal(states[index], states[index - 1]))
      countercastSteps = proveInnAmbushCountercastSteps(
        distinct,
        countercast,
        source.enemyIdleCounts[slot],
      )
      if (!countercastSteps)
        issue('wrong-enemy-countercast-approach-steps', clockRow(countercast.start), {
          id: countercast.id,
          actionOrder: countercast.actionOrder,
        })
    }
    opened.push({ id, pose: first ? append(first) : null })
  }
  return { opened, idle, menuFrame: menuFrame.id, trajectories, effectsDrawn, countercastSteps }
}

export function inspectInnAmbushEffects({ engine, events, source, menu, reward, rows }, issue) {
  const game = engine === 'game'
  const clockRow = (atMs) => rows.find((row) => row.atMs >= atMs && row.effects.battle)
  const actions = events.filter(({ kind }) => kind === 'action')
  const effects = events.filter(({ kind }) => kind === 'effect-drawn')
  const effectsDrawn = []
  const consumed = new Set()
  for (const [i, event] of actions.entries()) {
    const { action, turn, order } = event
    const enemy = game ? event.actor.isEnemy : action.side === 'enemy'
    const slot = game ? event.actor.idx : action.idx
    const command = unitCommand(turn, slot, action, game)
    const cast = enemy && command.kind === 'cast' && command.skillId === source.leaderCast?.spell
    if (!cast && (enemy || command.kind !== 'throw')) continue
    const id = cast ? `enemy-${slot}-cast-${command.skillId}` : command.itemId
    const spec = cast ? source.leaderCast : source.throws.get(id)
    if (!spec) {
      issue('missing-source-for-native-battle-effect', clockRow(event.atMs), {
        id,
        turn,
        slot,
        order,
      })
      continue
    }
    const { chunk, sound } = spec
    const previous = actions[i - 1],
      next = actions[i + 1]
    // Game records completion after the animation. Reforge records the action before its animation.
    const from = game ? (previous ?? menu).order : order
    const to = game ? order : (next ?? reward).order
    const within = (receipt) => receipt.order > from && receipt.order < to
    const audible = events.filter(
      (receipt) => receipt.kind === 'sfx-start' && receipt.asset === sound && within(receipt),
    )
    const cue = audible[0]
    const requested =
      cue &&
      events.find(
        (receipt) =>
          receipt.kind === 'sfx-request' &&
          receipt.cue === cue.cue &&
          receipt.asset === sound &&
          within(receipt) &&
          receipt.order < cue.order,
      )
    const painted = effects.filter(within)
    const first = painted[0]
    const sheet = source.effectSheets.get(chunk)
    const bad = painted.find(
      (event) =>
        !vector([event.x, event.y], 2) ||
        !sheet?.[event.frame] ||
        (event.source == null ? !equal(event.size, sheet[event.frame]) : event.source !== chunk),
    )
    const windup = first && cue ? first.atMs - cue.atMs : null
    const duration = first && painted.at(-1).atMs - first.atMs
    if (
      !cue ||
      audible.length !== 1 ||
      !requested ||
      cue.context !== 'running' ||
      !first ||
      first.frame !== 0 ||
      windup === null ||
      Math.abs(windup - (cast ? spec.windupMs : 0)) > (cast ? 28 : 80) ||
      bad
    )
      issue('missing-or-wrong-drawn-native-battle-effect', clockRow(bad?.atMs ?? cue?.atMs), {
        id,
        chunk,
        sound,
        order,
        windup,
        bad,
        first,
        audio: audible.length,
      })
    if (cast) {
      const before = previous?.party ?? []
      const after = event.party
      const targetAlive = command.target === 1 && before[command.target]?.id === 'zhao-linger'
      const groupHit =
        before.length === 2 &&
        after.length === before.length &&
        after.every(({ id, hp }, i) => before[i].id === id && before[i].hp > hp)
      const priorAttack = game
        ? previous?.actor?.isEnemy &&
          previous.actor.idx === slot &&
          previous.action.type === 'attack'
        : previous?.action?.side === 'enemy' &&
          previous.action.idx === slot &&
          previous.action.kind === 'attack'
      if (
        !targetAlive ||
        !groupHit ||
        !priorAttack ||
        turn !== 2 ||
        slot !== 1 ||
        previous.turn !== turn ||
        event.slots[slot]?.id !== spec.enemy ||
        (game && !event.actor.fIsSecond)
      )
        issue(
          'enemy-countercast-not-bound-to-acting-fighter-and-real-targets',
          clockRow(event.atMs),
          {
            id,
            turn,
            slot,
            order,
            target: command.target,
            before,
            after,
          },
        )
      const effectFrameTime = spec.frameMs
      const frames = painted.map(({ frame, x, y }) => [frame, x, y])
      const expected = (sheet ?? []).map((_, frame) => [frame, ...spec.anchor])
      const cadence = painted.slice(1).map(({ atMs }, index) => atMs - painted[index].atMs)
      const suppressed = events.some(
        (receipt) =>
          within(receipt) && receipt.kind === 'sfx-start' && receipt.asset === spec.suppressedSound,
      )
      if (
        !equal(frames, expected) ||
        cadence.some((elapsed) => Math.abs(elapsed - effectFrameTime) > 21) ||
        Math.abs(duration - (expected.length - 1) * effectFrameTime) > 35 ||
        suppressed
      )
        issue('wrong-enemy-countercast-frames-or-cadence', clockRow(first?.atMs), {
          id,
          frames,
          expected,
          cadence,
          suppressed,
        })
    }
    for (const event of painted) consumed.add(event.order)
    effectsDrawn.push({
      id,
      chunk,
      sound,
      turn,
      slot,
      side: enemy ? 'enemy' : 'player',
      actionOrder: order,
      target: command.target,
      from,
      to,
      cue: cue?.order,
      cueRequest: requested && { order: requested.order, atMs: requested.atMs },
      windup,
      start: first?.atMs,
      duration,
      frames: painted.map(({ frame, x, y }) => [frame, x, y]),
      witnesses: compact(painted.map(({ atMs }) => clockRow(atMs)?.id)).filter(Number.isInteger),
    })
  }
  const extra = effects.find(({ order }) => !consumed.has(order))
  if (extra) issue('unattributed-drawn-battle-effect', clockRow(extra.atMs), { actual: extra })
  return effectsDrawn
}

function nativeBattle(
  report,
  delivered,
  recording,
  prior,
  predecessorRecord,
  source,
  rows,
  calls,
  issue,
) {
  const { engine, events, timeOrigin } = recording
  const game = engine === 'game'
  assert.deepEqual(
    [engine, recording.seed, recording.overflow, recording.errors],
    [report.engine, 4, false, []],
  )
  assert(
    events.every(
      (event, i) =>
        Number.isFinite(event.atMs) &&
        (i === 0 || (event.order > events[i - 1].order && event.atMs >= events[i - 1].atMs)),
    ),
  )
  const kind = (name) => events.filter((event) => event.kind === name)
  function once(name) {
    const actual = kind(name)
    assert.equal(actual.length, 1, `expected one native ${name}`)
    return actual[0]
  }
  const trigger = once('trigger')
  const prepare = once('prepared')
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], ['s003', 'e59', [137, 68, 0]])
  assert.deepEqual([report.contact.contacts, report.contact.launch], [[trigger], prepare])
  if (game) assert.equal(trigger.ip, 2719)
  const caller = game ? once('battle-caller') : once('field')
  assert.deepEqual(
    [
      game ? caller.enemyTeamId : asset(prepare.team),
      game ? caller.battleFieldId : caller.fieldId,
      prepare.boss,
      prepare.auto,
      asset(prepare.music),
    ],
    [19, 24, true, false, 38],
  )
  const incomingParty = game
    ? prior.gs.partyMembers.map((role) => [
        names[role],
        prior.gs.PlayerRolesRuntime.rgwHP[role],
        prior.gs.PlayerRolesRuntime.rgwMP[role],
      ])
    : prior.world.party.map(({ id, hp, mp }) => [id, hp, mp])
  assert.deepEqual(
    prepare.players.map(({ id, roleId, hp, mp }) => [id ?? roleId, hp, mp]),
    incomingParty,
  )
  const openingSlots = game
    ? prepare.slots
    : kind('paint').find((event) => event.surface === 'battle')?.battle?.slots
  const actions = kind('action')
  const slots = openingSlots ?? actions[0]?.slots
  assert.deepEqual(
    source.slots.slice(0, 3),
    slots?.filter(Boolean).map(({ id }) => id),
  )
  if (game)
    assert.deepEqual(
      slots.filter(Boolean).map(({ hp }) => hp),
      [350, 800, 350],
    )
  const start = once('entry-source'),
    entry = once('entry-complete'),
    menu = once('command-menu-drawn')
  const bands = kind('entry-band')
  assert.deepEqual(
    bands.map(({ band }) => band),
    [0, 1, 2, 3, 4, 5, 6],
  )
  assert(bands.every(({ pixels }) => pixels.length === 6))
  assert.deepEqual(start.pixels, bands[0].pixels)
  assert.deepEqual(entry.pixels, bands.at(-1).pixels)
  assert(
    start.pixels.every((lane, i) => lane !== entry.pixels[i]),
    'battle must reveal every lane',
  )
  const skirmish = rows.filter((row) => row.effects.battle)
  const menuPaint = bindInnAmbushBattleMenu(menu, skirmish)
  const firstFight = skirmish.find((row) => row.atMs >= entry.atMs && !row.black)
  assert(firstFight, 'no real battle canvas after completed reveal')
  const latestWorld = rows.findLast((row) => row.id < skirmish[0].id && row.painted)
  if (!latestWorld || hasInk(latestWorld)) issue('world-dialogue-carried-into-battle', latestWorld)
  const introRows = skirmish.filter(({ id, atMs }) => atMs >= entry.atMs && id < menuPaint.frame.id)
  const confirm = presses(report, delivered, 'confirm a fully presented battle page')
  assert.equal(confirm.length, source.battlePages.length)
  const pages = inspectInnAmbushDialogue(
    introRows,
    report.battlePages,
    source.battlePages,
    source.commands,
    confirm,
    engine,
    source.locale,
    issue,
  )
  const afterIntro = skirmish.filter(({ id }) => id >= menuPaint.frame.id)
  const overlap = afterIntro.find((row) => row.slots.some(caption))
  // The old world dialogue and the entire battle opener must be cleared before selecting commands.
  if (overlap) issue('battle-opener-still-visible-at-combat-menu', overlap)
  assert.equal(menu.turn, 1)
  const reward = once('victory-summary-drawn'),
    won = once('battle-finished')
  assert.deepEqual([reward.exp, reward.cash], source.reward)
  assert.equal(won.result, game ? 'won' : 'victory')
  assert.equal(won.result, report.outcome)
  if (game) assert.equal(won.continuation, 2722)
  assert(
    !events.some(({ kind }) =>
      [
        'story-victory-requested',
        'story-victory-applied',
        'ordinary-game-over-drawn',
        'load-last-save',
      ].includes(kind),
    ),
  )
  const commands = kind('command').map(({ turn, slot, action, atMs }) => ({
    ...unitCommand(turn, slot, action, game),
    atMs,
  }))
  assert(
    commands.length > 0 && actions.length > 0 && kind('rng').length > 0,
    'real combat activity missing',
  )
  const scriptPlan = report.battlePlan.map(
    ({ turn, actorId, kind, itemId, skillId, targetId, targetSide }) => ({
      turn,
      actorId,
      kind,
      itemId: itemId ?? null,
      skillId: skillId ?? null,
      target:
        targetId === null
          ? null
          : targetSide === 'enemy'
            ? Number(targetId.split('@').at(-1))
            : names.indexOf(targetId),
    }),
  )
  assert.deepEqual(
    commands.map(({ atMs: _, ...command }) => command),
    scriptPlan,
  )
  const inputs = report.actions.filter(
    ({ reason }) => reason === 'select the planned action through the native menu',
  )
  assert(inputs.length >= commands.length, 'native orders without keyboard actions')
  for (const [i, command] of commands.entries()) {
    const before = commands[i - 1]?.atMs ?? menu.atMs
    assert(
      inputs.some((action) => {
        const edge = delivered.get(action)
        return edge && edge.atMs >= before - 3 && edge.atMs <= command.atMs + 3
      }),
      'native order has no real menu key',
    )
  }
  const actual = actions
    .filter((event) => (game ? !event.actor.isEnemy : event.action.side === 'player'))
    .map((event) =>
      unitCommand(event.turn, game ? event.actor.idx : event.action.idx, event.action, game),
    )
  assert(
    actual.length > 0 && actions.length > actual.length,
    'missing actual player or enemy actions',
  )
  assert(
    actual.every((action) => scriptPlan.some((planned) => equal(action, planned))),
    'native execution did not match a UI commitment',
  )
  assert(
    actions
      .at(-1)
      .slots.filter(Boolean)
      .every(({ hp }) => hp === 0),
    'opponents did not fall to real actions',
  )
  assert(
    [trigger, prepare, entry, menu, kind('command')[0], actions[0], reward, won].every(
      (event, i, sequence) => i === 0 || event.order > sequence[i - 1].order,
    ),
  )

  const incoming = game ? prior.gs : prior.world
  assert.equal(won.cash, (game ? incoming.dwCash : incoming.money) + reward.cash)
  const inventory = new Map(incoming.inventory.map(({ itemId, count }) => [String(itemId), count]))
  for (const { kind, itemId } of actual)
    if (kind === 'throw') {
      assert(inventory.get(itemId) > 0, 'used an unavailable genuine item')
      inventory.set(itemId, inventory.get(itemId) - 1)
    }
  const expectedBag = [...inventory].filter(([, count]) => count > 0)
  assert.deepEqual(
    sorted(won.inventory.map(({ itemId, count }) => [String(itemId), count])),
    sorted(expectedBag),
  )
  const settlement = presses(report, delivered, 'confirm an actually drawn settlement page')
  assert.equal(settlement.length, report.settlement.length)
  assert(report.settlement.length > 0 && report.settlement[0].kind === 'exp-cash')
  const settlementFrames = report.settlement.map(({ index, kind }, i) => {
    assert.equal(index, i)
    const press = settlement[i].atMs
    assert(press >= reward.atMs && press < won.atMs)
    const frame = skirmish.findLast(
      ({ atMs, black }) => !black && atMs >= reward.atMs && atMs <= press,
    )
    assert(frame, 'settlement confirmation lacks the native canvas')
    return { index, kind, frame: frame.id, pixels: frame.pixels }
  })
  assert.equal(new Set(settlementFrames.map(({ pixels }) => pixels)).size, settlementFrames.length)
  const music = kind('music-start').filter(
    ({ track, context }) => track === 38 && context === 'running',
  )
  assert(music.length === 1 && music[0].atMs >= entry.atMs && music[0].atMs < pages[0].atMs)
  const audio = kind('sfx-start').filter(({ atMs }) => atMs >= menu.atMs && atMs <= won.atMs)
  assert(audio.length > 0, 'missing actually audible battle actions')
  let previousParty = incomingParty.map(([, hp, mp]) => [hp, mp])
  const actionsMade = actions.map((event) => {
    const party = event.party.map(({ hp, mp }) => [hp, mp])
    const deltas = party.map(([hp, mp], i) => [hp - previousParty[i][0], mp - previousParty[i][1]])
    previousParty = party
    const { action } = event
    const enemy = game ? event.actor.isEnemy : action.side === 'enemy'
    const slot = game ? event.actor.idx : action.idx
    return {
      turn: event.turn,
      slot,
      side: enemy ? 'enemy' : 'player',
      command: unitCommand(event.turn, slot, action, game).kind,
      target: unitCommand(event.turn, slot, action, game).target,
      enemies: event.slots.filter(Boolean).map(({ hp }) => hp),
      deltas,
    }
  })
  let escortHit
  try {
    escortHit = {
      ...proveInnAmbushEscortHit({
        prior,
        engine,
        events,
        enemy: source.escort,
        itemDefense: source.itemDefense,
      }),
      ...predecessorRecord,
    }
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error
    issue('escort-hit-does-not-match-the-native-save-and-physical-damage-formula', null, {
      id: 'enemy-495-slot-zero',
      message: error.message,
    })
  }
  const drawn = kind('boss-frame').filter(menuPaint.beforeMenu)
  assert.equal(new Set(drawn.map(({ slot }) => slot)).size, 3, 'opening enemy poses not painted')
  const firstReturn = rows.find((row) => row.id > skirmish.at(-1).id && row.lit)
  assert(firstReturn, 'no native hall return after victory')
  if (
    !equal(firstReturn.world?.camera, source.inn.returned.camera) ||
    !equal(sprite(firstReturn)?.position, source.inn.returned.leader) ||
    asset(firstReturn.effects.music) !== 30 ||
    hasInk(firstReturn) ||
    sprite(firstReturn, 'party-member-1')
  )
    issue('wrong-first-drawn-victory-return', firstReturn, { actual: witness(firstReturn) })
  for (const [id, pose] of Object.entries(source.inn.returned.actors))
    if (
      !equal(sprite(firstReturn, id) && poseWithoutRect(actorPose(sprite(firstReturn, id))), pose)
    )
      issue('wrong-first-return-actor', firstReturn, {
        id,
        expected: pose,
        actual: sprite(firstReturn, id),
      })
  const visuals = inspectBattleDraws(engine, events, source, menu, reward, rows, menuPaint, issue)
  return {
    firstFight: firstFight.id,
    firstReturn: witness(firstReturn),
    pages,
    commands,
    actual,
    actionsMade,
    escortHit,
    settlement: settlementFrames,
    music: music[0],
    reward,
    won,
    timeOrigin,
    aftermathCue: calls.fade,
    enemyFrames: drawn.length,
    audio: audio.map(({ asset }) => asset),
    rng: kind('rng').map(({ value }) => value),
    visuals,
  }
}

export function inspectInnAmbushReveal(rows, start, end, expected, issue) {
  const candidates = rows.filter(
    ({ atMs, effects }) => atMs >= start && atMs < end && !effects.battle,
  )
  const firstTarget = candidates.findIndex(({ world }) => world?.scene === expected.scene)
  const hidden = candidates.slice(0, firstTarget + 1).findIndex(({ black }) => black)
  const visible = candidates.slice(hidden + 1).findIndex(({ black }) => !black)
  if (firstTarget < 0 || hidden < 0 || visible < 0) {
    issue('missing-native-blackout-or-reveal', candidates[firstTarget], { id: expected.scene })
    return {}
  }
  const index = hidden + visible + 1
  const first = candidates[index]
  const settled = candidates.findIndex((row, i) => i >= index && row.lit && !row.fading)
  if (settled < index) issue('reveal-never-settled', first, { id: expected.scene })
  const reveal = candidates.slice(index, Math.max(index + 1, settled + 1))
  const wrong = reveal.find(
    (row) =>
      row.black ||
      row.world?.scene !== expected.scene ||
      row.world.map !== maps[expected.scene] ||
      !equal(row.world.camera, cameraAt(expected.position)) ||
      !equal(sprite(row)?.position, expected.position) ||
      sprite(row)?.facing !== expected.facing ||
      asset(row.effects.music) !== expected.music ||
      (row.fading && row.slots.some(caption)),
  )
  if (wrong)
    issue('wrong-first-visible-world-after-blackout', wrong, {
      id: expected.scene,
      expected,
      actual: witness(wrong),
    })
  return {
    id: expected.scene,
    black: witness(candidates[hidden]),
    reveal: witness(first),
    settled: witness(candidates[settled]),
  }
}

function inspectDepartureFade(rows, lastHallPage, firstRoom, issue) {
  const reference = rows.find(({ id }) => id === lastHallPage?.frame)
  if (!reference?.image || !reference.backdropImage || !firstRoom) {
    issue('missing-outgoing-dialogue-and-backdrop-fade-evidence', reference)
    return null
  }
  const black = rows.findIndex((row) => row.id > reference.id && row.id < firstRoom.id && row.black)
  const fading = rows.filter((row, i) => row.id > reference.id && i < black && row.fading)
  const original = reference.image.luma
  const bare = reference.backdropImage.luma
  const text = [],
    background = []
  for (const [index, value] of original.entries()) {
    const ink = Math.abs(value - bare[index])
    if (ink >= 24 && value > 42) text.push(index)
    if (ink <= 2 && value > 30) background.push(index)
  }
  if (text.length < 4 || background.length < 20) {
    issue('unmeasurable-outgoing-dialogue-fade', reference, {
      text: text.length,
      background: background.length,
    })
    return null
  }
  const sum = (indices, image) => indices.reduce((value, index) => value + image[index], 0)
  const foregroundStart = sum(text, original),
    backgroundStart = sum(background, original)
  const samples = fading
    .map((row) => ({
      row,
      text: sum(text, row.image.luma) / foregroundStart,
      backdrop: sum(background, row.image.luma) / backgroundStart,
    }))
    .filter(({ backdrop }) => backdrop >= 0.12 && backdrop <= 0.9)
  if (!samples.length) issue('missing-intermediate-outgoing-fade', reference)
  const wrong = samples.find(({ text, backdrop }) => Math.abs(text - backdrop) > 0.16)
  if (wrong)
    issue('outgoing-dialogue-and-world-fade-disagree', wrong.row, {
      text: wrong.text,
      backdrop: wrong.backdrop,
    })
  return samples.map(({ row, text, backdrop }) => ({
    frame: row.id,
    atMs: row.atMs,
    text,
    backdrop,
  }))
}

export function inspectInnAmbushBedroomFadeClock(rows, bedroom, { engine, start, draws }, issue) {
  const settled = rows.find(({ id }) => id === bedroom.settled?.frame)
  const fading = rows.filter(
    (row) =>
      row.world?.scene === 's001' &&
      row.id > bedroom.black?.frame &&
      row.id < settled?.id &&
      row.painted &&
      row.fading,
  )
  // The disk starts at opcode 2878. The curtain starts on the engine frame
  // that completes scene preparation, before the first composited room paint.
  const game = engine === 'game'
  const beganAt = game ? start?.atMs : start?.clock?.now
  if (!settled || !fading.length || !Number.isFinite(beganAt)) {
    issue('missing-upstairs-native-fade-clock', settled)
    return null
  }
  const sum = (row) =>
    (row.backdropImage ?? row.image).luma.reduce((total, level) => total + level, 0)
  const white = sum(settled),
    first = fading[0],
    last = fading.at(-1)
  const samples = fading.map((row) => ({
    atMs: row.atMs,
    frame: row.id,
    level: sum(row) / white,
    palette: row.effects.paletteFade,
  }))
  const lastRamp = samples.find((sample) => sample.level >= 0.9)
  const monotonic = samples.every(
    (sample, i) => i === 0 || sample.level >= samples[i - 1].level - 0.01,
  )
  const curtainFrames = game
    ? []
    : [
        ...samples,
        { frame: settled.id, atMs: settled.atMs, level: 1, palette: settled.effects.paletteFade },
      ].map((sample) => {
        // The draw tap runs before the canvas submission in the same animation frame.
        const draw = draws.findLast(({ atMs }) => atMs <= sample.atMs)
        return { ...sample, draw: draw?.renderId, clockAt: draw?.clock?.now }
      })
  const fullAt = (game ? settled.atMs : curtainFrames.at(-1)?.clockAt) - beganAt
  const nativeRampAt = game
    ? lastRamp?.atMs
    : curtainFrames.find(({ frame }) => frame === lastRamp?.frame)?.clockAt
  const rampAt = nativeRampAt - beganAt
  const badCurtain = curtainFrames.find((sample, i) => {
    const nativeElapsed = sample.clockAt - beganAt
    const previous = curtainFrames[i - 1]
    const gap = nativeElapsed - (previous ? previous.clockAt - beganAt : 0)
    const expected = Math.max(0, 1 - nativeElapsed / 600)
    return (
      !Number.isFinite(sample.clockAt) ||
      !Number.isInteger(sample.draw) ||
      gap <= 0 ||
      gap > 100 ||
      (previous && sample.draw <= previous.draw) ||
      !Number.isFinite(sample.palette) ||
      Math.abs(sample.palette - expected) > 0.002 ||
      Math.abs(sample.level - (1 - sample.palette)) > 0.02
    )
  })
  if (
    !monotonic ||
    !Number.isFinite(rampAt) ||
    rampAt < 510 ||
    rampAt > 640 ||
    (game
      ? fullAt < 585 || fullAt > 735 || sum(last) / white > 0.96
      : fullAt < 550 || fullAt > 645 || Boolean(badCurtain))
  )
    issue('wrong-upstairs-composite-fade-cadence', last, {
      fullAt,
      rampAt,
      monotonic,
      startOrder: start.order,
      badCurtain,
      samples,
    })
  return {
    beganAt,
    startOrder: start.order,
    source: game ? 'original redraw 2878' : 'scene-entry prepare completion',
    fullAt,
    rampAt,
    first: first.id,
    last: last.id,
    settled: settled.id,
    finalPartialLevel: sum(last) / white,
    curtain: curtainFrames.length
      ? { firstDraw: curtainFrames[0].draw, settledDraw: curtainFrames.at(-1).draw }
      : undefined,
  }
}

function actorTrack(rows, id, from, to) {
  const draws = rows.filter(
    (row) => row.lit && row.world.scene === 's003' && row.atMs >= from && row.atMs < to,
  )
  const poses = draws.map((row) => sprite(row, id))
  return draws.flatMap((row, i) => {
    const current = poses[i],
      previous = poses[i - 1]
    if (!current || (previous && equal(actorPose(previous), actorPose(current)))) return []
    return [{ row, pose: current, step: [...current.position, current.facing, current.frame] }]
  })
}

function expectMotion(track, expected, id, issue) {
  const actual = track.map(({ step }) => step)
  if (!equal(actual, expected)) {
    const first = expected.findIndex((step, i) => !equal(step, actual[i]))
    issue('wrong-foreground-motion', track[first]?.row ?? track.at(-1)?.row, {
      id,
      expected,
      actual,
    })
  }
  return track.map(({ row, step }) => ({
    frame: row.id,
    atMs: row.atMs,
    step,
    occlusion: witness(row).occlusion,
  }))
}

function ambushCauses(causes, owner) {
  return causes.filter(
    ({ runId, scene, sceneVisit }) =>
      scene === 's003' && runId === owner.runId && sceneVisit === owner.sceneVisit,
  )
}

function findDeadlineWait(causes, matches) {
  const starts = causes.filter((event) => event.phase === 'wait-start' && matches(event))
  const start = starts[0]
  if (
    starts.length !== 1 ||
    !Number.isInteger(start.waitId) ||
    !Number.isInteger(start.occurrence?.id)
  )
    return null
  const ends = causes.filter((event) => event.phase === 'wait-end' && event.waitId === start.waitId)
  const end = ends[0]
  if (
    ends.length !== 1 ||
    end.reason !== 'deadline' ||
    end.occurrence?.id !== start.occurrence.id ||
    end.order <= start.order
  )
    return null
  const nativeMs = end.clock?.now - start.clock?.now
  return Number.isFinite(nativeMs) ? { start, end, nativeMs } : null
}

export function proveInnAmbushAuntFirstBeat(rows, story, owner, first, second) {
  if (!first || !second) return null
  // The first postbattle placement must actually reach the canvas before its hold is armed.
  const events = ambushCauses(story.causes, owner)
  const aunt = { scene: 's003', entity: 'e56' }
  const placement = events.find(
    (event) =>
      event.phase === 'leaf-completed' &&
      equal(event.occurrence?.path, ambushPath(20)) &&
      equal(leaf(event), { kind: 'setEntityFrame', target: aunt, frame: 0 }),
  )
  const wait = findDeadlineWait(
    events,
    (event) =>
      event.order > placement?.order &&
      event.atMs < second.atMs &&
      equal(event.occurrence?.path, ambushPath(21, 'body', 0)) &&
      equal(leaf(event), { kind: 'wait', ms: 100 }) &&
      event.ms === 100,
  )
  if (!wait) return null
  const moved = events.find(
    (event) =>
      event.order > wait.end.order &&
      event.phase === 'leaf-completed' &&
      equal(event.occurrence?.path, ambushPath(21, 'body', 2)) &&
      equal(leaf(event), { kind: 'nudgeEntity', target: aunt, dx: 6, dy: -3 }),
  )
  if (!moved) return null
  const twoRefreshes = 2 * (1000 / 60)
  const submission = (event) =>
    rows.find(
      (row) =>
        row.atMs >= event.atMs &&
        row.world?.scene === owner.scene &&
        row.lit &&
        !row.fading &&
        !row.cinematic &&
        !row.effects?.dither,
    )
  const drawAt = (row) => story.worldRenders.findLast(({ atMs }) => atMs <= row.atMs)
  const draws = [drawAt(first), drawAt(second)]
  if (
    draws.some(
      (draw) => !draw || draw.scene !== owner.scene || draw.sceneVisit !== owner.sceneVisit,
    ) ||
    !(placement.order < draws[0].order && draws[0].order < wait.start.order) ||
    !(moved.order < draws[1].order && first.atMs <= wait.start.atMs) ||
    wait.nativeMs < 99.5 ||
    wait.nativeMs > 128 ||
    second.atMs - first.atMs < 100 - twoRefreshes ||
    // Check the native draw's delivery separately from the composite sampling and visible hold.
    draws[0].atMs - placement.atMs > twoRefreshes ||
    draws[1].atMs - moved.atMs > twoRefreshes ||
    submission(placement)?.id !== first.id ||
    submission(moved)?.id !== second.id
  )
    return null
  return {
    placements: [placement.order, moved.order],
    submissions: [first.id, second.id],
    draws: draws.map(({ order }) => order),
    visibleStartAtMs: first.atMs,
    timerStartAtMs: wait.start.atMs,
    waitId: wait.start.waitId,
    start: wait.start.order,
    end: wait.end.order,
    nativeMs: wait.nativeMs,
  }
}

function motionRhythm(track, id, issue, firstBeat) {
  for (const [i, { row, step }] of track.entries()) {
    const previous = track[i - 1]
    if (!previous) continue
    const elapsed = row.atMs - previous.row.atMs
    if (equal(previous.step.slice(0, 2), step.slice(0, 2))) continue
    if ((elapsed < 72 && !(i === 1 && firstBeat)) || elapsed > 128)
      issue('wrong-inn-foreground-step-cadence', row, { id, elapsed, previous: previous.row.id })
    if (hasInk(row)) issue('stale-dialogue-during-foreground-motion', row, { id })
  }
}

function inspectHandedOffPose(rows, pages, issue) {
  const find = (id) => pages.find(({ ids }) => ids[0] === `dlg.${id}`)
  const cases = [
    {
      id: 'hostage-double',
      from: 974,
      to: 976,
      ip: 2749,
      actors: [
        ['e57', 215, [1072, 1672], 'down', 0],
        ['e58', 214, [1088, 1664], 'down', 0],
      ],
      hidden: ['e56', 'e59'],
    },
    {
      id: 'xiaoyao-stops-before-answering',
      from: 976,
      to: 979,
      ip: 2756,
      actors: [['party', 2, [1120, 1680], 'left', 3]],
      hidden: [],
    },
    {
      id: 'aunt-finishes-cloud-palm',
      from: 979,
      to: 982,
      ip: 2791,
      actors: [['e57', 215, [1072, 1672], 'down', 2]],
      hidden: [],
    },
    {
      id: 'xiaoyao-stops-before-praising-aunt',
      from: 990,
      to: 993,
      ip: 2814,
      actors: [['party', 2, [1088, 1664], 'left', 3]],
      hidden: [],
    },
    {
      id: 'aunt-turns-to-xiaoyao',
      from: 993,
      to: 995,
      ip: 2819,
      actors: [['e56', 21, [1056, 1648], 'right', 9]],
      hidden: [],
    },
    { id: 'clear-before-xiaoyao-replies', from: 998, to: 1001, ip: 2828, actors: [], hidden: [] },
    {
      id: 'clear-before-asking-about-linger',
      from: 1004,
      to: 1007,
      ip: 2837,
      actors: [],
      hidden: [],
    },
    {
      id: 'clear-before-offering-linger-a-room',
      from: 1007,
      to: 1011,
      ip: 2843,
      actors: [],
      hidden: [],
    },
  ]
  return cases.map(({ id, from, to, ip, actors, hidden }) => {
    const before = find(from)?.confirmedAtMs,
      after = find(to)?.atMs
    if (!Number.isFinite(before) || !Number.isFinite(after)) return { id }
    const window = rows.filter(
      (row) => row.lit && row.world.scene === 's003' && row.atMs >= before - 3 && row.atMs <= after,
    )
    const matches = (row) =>
      hidden.every((name) => !sprite(row, name)) &&
      actors.every(([name, asset, position, facing, frame]) => {
        const pose = sprite(row, name)
        return (
          pose &&
          equal(
            [pose.asset, pose.position, pose.facing, pose.frame],
            [asset, position, facing, frame],
          )
        )
      })
    const painted = window.find(actors.length ? matches : (row) => !hasInk(row))
    const dialogue = painted && window.find((row) => row.id >= painted.id && hasInk(row))
    const dwell = painted && dialogue ? dialogue.atMs - painted.atMs : null
    if (
      !painted ||
      hasInk(painted) ||
      dwell === null ||
      dwell < 50 ||
      dwell > 135 ||
      window.some((row) => row.id >= painted.id && !matches(row))
    )
      issue('story-pose-must-be-painted-before-next-dialogue', painted, {
        id,
        to,
        ip,
        expected: actors,
        dwell,
        actual: witness(painted),
      })
    return { id, ip, painted: witness(painted), dialogue: witness(dialogue), dwell }
  })
}

function proveInnAmbushFirstWalkClock(
  rows,
  pressed,
  firstClear,
  firstStep,
  { causes, inputs, owner },
) {
  if (!firstClear || !firstStep) return null
  const keys = inputs.filter(
    ({ type, repeat, key, atMs }) =>
      type === 'keydown' && !repeat && key === 'Enter' && Math.abs(atMs - pressed) <= 50,
  )
  const key = keys[0]
  if (keys.length !== 1) return null
  const events = ambushCauses(causes, owner)
  const advance = events.find(
    (event) =>
      event.phase === 'dialogue' &&
      event.source === 'advance' &&
      equal(event.occurrence?.path, ambushPath(43)) &&
      leaf(event)?.cue?.rows?.[0]?.text === 'dlg.976' &&
      event.atMs >= key.atMs &&
      event.atMs - key.atMs <= 32,
  )
  if (!advance) return null
  const waits = [44, 46].map((index) =>
    findDeadlineWait(
      events,
      (event) =>
        equal(event.occurrence?.path, ambushPath(index)) &&
        event.ms === 100 &&
        equal(leaf(event), { kind: 'wait', ms: 100 }),
    ),
  )
  const [beforeClear, beforeStep] = waits
  const completed = (index, command) =>
    events.find(
      (event) =>
        event.phase === 'leaf-completed' &&
        equal(event.occurrence?.path, ambushPath(index)) &&
        equal(leaf(event), command),
    )
  const clear = completed(45, { kind: 'clearDialog' })
  const step = completed(47, { kind: 'nudgeParty', dx: -8, dy: -4, layer: 0 })
  if (
    !beforeClear ||
    !beforeStep ||
    !clear ||
    !step ||
    beforeClear.start.order <= advance.order ||
    beforeClear.end.order >= clear.order ||
    beforeStep.start.order <= clear.order ||
    beforeStep.end.order >= step.order ||
    waits.some(({ nativeMs }) => nativeMs < 99.5 || nativeMs > 128) ||
    rows.find(({ atMs }) => atMs >= clear.atMs)?.id !== firstClear.id ||
    rows.find(({ atMs }) => atMs >= step.atMs)?.id !== firstStep.id
  )
    return null
  return {
    key: key.order,
    advance: advance.order,
    clear: clear.order,
    step: step.order,
    waits: waits.map(({ start, end, nativeMs }) => ({
      start: start.order,
      end: end.order,
      nativeMs,
    })),
  }
}

export function inspectInnAmbushPartyWalks(rows, pages, issue, native) {
  const cases = [
    { ip: 2755, from: 976, to: 979, origin: [1152, 1696], firstAt: 200 },
    { ip: 2813, from: 990, to: 993, origin: [1120, 1680], firstAt: 100 },
  ]
  // The native three-frame left-facing sprite maps walk-clock phases to [3, 4, 3, 5].
  const phases = [
    [4, 3, 5, 3],
    [5, 3, 4, 3],
  ]
  const page = (id) => pages.find(({ ids }) => ids[0] === `dlg.${id}`)
  const walks = cases.map(({ ip, from, to, origin, firstAt }) => {
    const pressed = page(from)?.confirmedAtMs,
      next = page(to)?.atMs
    if (!Number.isFinite(pressed) || !Number.isFinite(next)) {
      issue('missing-xiaoyao-walk-dialogue-boundary', null, { id: ip, from, to })
      return { id: ip, steps: [] }
    }
    const window = rows.filter(
      (row) => row.lit && row.world.scene === 's003' && row.atMs >= pressed - 3 && row.atMs <= next,
    )
    const positions = Array.from({ length: 4 }, (_, i) => [
      origin[0] - (i + 1) * 8,
      origin[1] - (i + 1) * 4,
    ])
    const footfalls = positions.map((position) =>
      window.filter((row) => equal(sprite(row)?.position, position)),
    )
    const frameSequence = footfalls.map(([draw]) => sprite(draw)?.frame ?? null)
    if (!phases.some((phase) => equal(phase, frameSequence)))
      issue('wrong-xiaoyao-scripted-gait-phase', footfalls.flat()[0], {
        id: ip,
        expected: phases,
        actual: frameSequence,
        footfalls: footfalls.map(([draw]) => draw?.id ?? null),
      })
    const firstClear = window.find((row) => !hasInk(row))
    const expectedClear = ip === 2755 ? origin : positions[0]
    const clearFrames = ip === 2755 ? [3] : [4, 5]
    const clearPose = sprite(firstClear)
    const clearAt = firstClear?.atMs - pressed
    const firstStep = footfalls[0][0]
    const firstWalkClock =
      ip === 2755 && native
        ? proveInnAmbushFirstWalkClock(rows, pressed, firstClear, firstStep, native)
        : null
    if (
      !firstClear ||
      !equal(clearPose?.position, expectedClear) ||
      !clearFrames.includes(clearPose?.frame) ||
      clearPose?.asset !== 2 ||
      clearPose?.facing !== 'left' ||
      Math.abs(clearAt - 100) > 32
    )
      issue('wrong-first-xiaoyao-clearance-pose-or-clock', firstClear, {
        id: ip,
        from,
        to,
        expectedClear,
        clearAt,
        actual: witness(firstClear),
      })
    const steps = positions.map((position, index) => {
      const sameFoot = footfalls[index]
      const draw = sameFoot[0]
      const poseFrame = frameSequence[index]
      const elapsed = draw?.atMs - pressed
      const fromFirstStep = draw?.atMs - firstStep?.atMs
      const fromClearance = draw?.atMs - firstClear?.atMs
      const wrongOpeningTiming =
        index === 0 &&
        ((Math.abs(elapsed - firstAt) > 34 && !firstWalkClock) ||
          (ip === 2755 ? Math.abs(fromClearance - 100) > 28 : draw?.id !== firstClear?.id))
      const wrong = sameFoot.find((row) => {
        const actor = sprite(row)
        return actor.frame !== poseFrame || actor.asset !== 2 || actor.facing !== 'left'
      })
      if (!draw || wrong || hasInk(draw) || wrongOpeningTiming)
        issue('wrong-xiaoyao-scripted-footfall-or-gait', wrong ?? draw, {
          id: `${ip}-${index + 1}`,
          ip,
          position,
          poseFrame,
          elapsed,
          fromFirstStep,
          fromClearance,
          actual: witness(wrong ?? draw),
        })
      return { ...witness(draw), position, poseFrame, elapsed, fromFirstStep }
    })
    const sequence = compact(window.map((row) => sprite(row)?.position))
    if (!equal(sequence, [origin, ...positions]) && !equal(sequence, positions))
      issue('extra-or-reordered-xiaoyao-scripted-motion', window[0], {
        id: ip,
        sequence,
        expected: positions,
      })
    const irregular = steps.findIndex(
      ({ atMs }, i) =>
        i > 0 &&
        Number.isFinite(atMs) &&
        Number.isFinite(steps[i - 1].atMs) &&
        Math.abs(atMs - steps[i - 1].atMs - 100) > 28,
    )
    if (irregular >= 0)
      issue(
        'wrong-xiaoyao-neighboring-footfall-cadence',
        window.find(({ id }) => id === steps[irregular].frame),
        { id: ip, interval: steps[irregular].atMs - steps[irregular - 1].atMs },
      )
    const first = steps[0],
      last = steps.at(-1)
    const leaked = window.find(
      (row) => row.atMs >= first?.atMs && row.atMs < last?.atMs && hasInk(row),
    )
    if (leaked) issue('dialogue-over-xiaoyao-scripted-motion', leaked, { id: ip })
    return {
      id: ip,
      firstClear: witness(firstClear),
      clearAt,
      firstWalkClock,
      frameSequence,
      steps,
    }
  })
  const [first, second] = walks
  // Each four-step walk completes a cycle; its native stop flips the stored phase by two.
  if (
    phases.some((phase) => equal(phase, first.frameSequence)) &&
    equal(first.frameSequence, second.frameSequence)
  )
    issue('xiaoyao-walks-did-not-alternate-native-starting-foot', null, {
      id: second.id,
      original: first.frameSequence,
      actual: second.frameSequence,
      footfalls: second.steps.map(({ frame }) => frame),
    })
  return walks
}

export function inspectInnAmbushPalmWindup(
  rows,
  { pressed, stance, launched, engine, causes, owner },
  issue,
) {
  const game = engine === 'game'
  const window = rows.filter(({ atMs }) => atMs >= pressed && atMs <= launched?.atMs)
  const cleared = window.find((row) => !hasInk(row))
  const painted = [cleared, stance, launched]
  const owned = ambushCauses(causes, owner)
  // Game's 0x0005 requests 60 ms and advances on its 100 ms script clock.
  const waits = [2761, 2763].map((ip, index) => {
    const path = ambushPath([62, 66][index])
    const wait = findDeadlineWait(owned, (event) =>
      game
        ? event.ip === ip &&
          event.type === 'redraw' &&
          event.ms === 60 &&
          equal(event.occurrence?.command, { op: 'raw', opcode: 5, operands: [0, 0, 0] })
        : equal(event.occurrence?.path, path) &&
          event.ms === 100 &&
          equal(leaf(event), { kind: 'wait', ms: 100 }),
    )
    if (!wait) return null
    const { start, end, nativeMs } = wait
    const before = window.find(({ atMs }) => atMs >= start.atMs)
    const after = window.find(({ atMs }) => atMs >= end.atMs)
    if (
      start.atMs < pressed - 3 ||
      !before ||
      !after ||
      before.id !== painted[index]?.id ||
      after.id !== painted[index + 1]?.id ||
      nativeMs < 99.5 ||
      nativeMs > 130
    )
      return null
    return { waitId: start.waitId, start: start.order, end: end.order, nativeMs }
  })
  const durations = painted.slice(1).map((row, index) => row?.atMs - painted[index]?.atMs)
  const unexpected = window.find((row) => {
    const auntFrame = Number(row.id >= stance?.id)
    const leaderFrame = Number(row.id >= launched?.id)
    return (
      !row.lit ||
      row.world.scene !== 's003' ||
      (row.id >= cleared?.id && hasInk(row)) ||
      sprite(row, 'e57')?.frame !== auntFrame ||
      sprite(row, 'e58')?.frame !== leaderFrame
    )
  })
  if (
    painted.some((row) => !row) ||
    waits.some((wait) => !wait) ||
    durations.some((duration) => !Number.isFinite(duration) || Math.abs(duration - 100) > 30) ||
    unexpected
  )
    issue('wrong-cloud-palm-clearance-or-windup', unexpected ?? cleared, {
      id: 'e58',
      frames: painted.map((row) => row?.id),
      durations,
      waits,
    })
  return { cleared: cleared?.id, stance: stance?.id, launched: launched?.id, durations, waits }
}

function inspectAftermath(rows, pages, battle, recording, story, calls, issue) {
  const byId = (id) => pages.find(({ ids }) => ids[0] === `dlg.${id}`)
  const door = byId(974),
    villain = byId(979),
    scold = byId(982),
    pause = byId(988),
    result = byId(990)
  if (
    ![door, villain, scold, pause, result].every(({ confirmedAtMs } = {}) =>
      Number.isFinite(confirmedAtMs),
    )
  )
    return {}
  const entrance = actorTrack(rows, 'e56', battle.won.atMs, door.confirmedAtMs)
  const auntApproach = [
    ...Array.from({ length: 13 }, (_, i) => [992 + i * 6, 1712 - i * 3, 'up', [6, 7, 6, 8][i % 4]]),
    [1072, 1672, 'up', 6],
    [1072, 1672, 'right', 9],
    [1072, 1672, 'up', 6],
    [1072, 1672, 'right', 9],
  ]
  const auntBack = actorTrack(rows, 'e56', pause.confirmedAtMs, result.confirmedAtMs)
  const returning = [
    [1072, 1672, 'left', 3],
    [1078, 1669, 'up', 7],
    [1088, 1664, 'up', 6],
    [1082, 1661, 'left', 4],
    [1076, 1658, 'left', 3],
    [1070, 1655, 'left', 5],
    [1064, 1652, 'left', 3],
    [1056, 1648, 'left', 3],
  ]
  const stunt = actorTrack(rows, 'e58', villain.confirmedAtMs, scold.atMs ?? scold.confirmedAtMs)
  const thrown = [
    [1088, 1664, 'down', 0],
    [1088, 1664, 'down', 1],
    [1072, 1648, 'down', 2],
    [1056, 1632, 'down', 2],
    [1040, 1624, 'down', 2],
    [1024, 1616, 'down', 2],
    [1024, 1618, 'down', 2],
    [1024, 1622, 'down', 2],
    [1024, 1630, 'down', 2],
  ]
  const auntStunt = actorTrack(
    rows,
    'e57',
    villain.confirmedAtMs,
    scold.atMs ?? scold.confirmedAtMs,
  )
  const stances = [0, 1, 2].map((frame) => [1072, 1672, 'down', frame])
  const motion = {
    auntApproach: expectMotion(entrance, auntApproach, 'e56-arrive', issue),
    auntReturn: expectMotion(auntBack, returning, 'e56-return', issue),
    throw: expectMotion(stunt, thrown, 'e58-throw', issue),
    auntStances: expectMotion(auntStunt, stances, 'e57-poses', issue),
  }
  const windup = inspectInnAmbushPalmWindup(
    rows,
    {
      pressed: villain.confirmedAtMs,
      stance: auntStunt[1]?.row,
      launched: stunt[1]?.row,
      engine: recording.engine,
      causes: story.causes,
      owner: calls.aftermath,
    },
    issue,
  )
  const firstAuntBeat =
    recording.engine === 'reforge'
      ? proveInnAmbushAuntFirstBeat(
          rows,
          story,
          calls.aftermath,
          entrance[0]?.row,
          entrance[1]?.row,
        )
      : null
  if (recording.engine === 'reforge' && !firstAuntBeat)
    issue('unproved-inn-aunt-first-visible-wait', entrance[0]?.row, { id: 'e56-arrive' })
  motionRhythm(entrance, 'e56-arrive', issue, firstAuntBeat)
  motionRhythm(auntBack, 'e56-return', issue)
  const lastAuntStep = auntBack.at(-1)?.row
  const nextCaption =
    lastAuntStep &&
    rows.find(
      (row) =>
        row.lit && row.id >= lastAuntStep.id && row.atMs <= result.confirmedAtMs && hasInk(row),
    )
  const quietAfterReturn = nextCaption && nextCaption.atMs - lastAuntStep.atMs
  if (!nextCaption || quietAfterReturn < 850 || quietAfterReturn > 950)
    issue('wrong-after-cloud-palm-reflection-pause', nextCaption, { ip: 2807, quietAfterReturn })
  for (const [i, step] of stunt.entries()) {
    if (i < 2) continue
    const previous = stunt[i - 1]
    if (!equal(step.step, thrown[i]) || !equal(previous.step, thrown[i - 1])) continue
    const elapsed = step.row.atMs - previous.row.atMs
    const target = i === 6 ? 300 : 100
    if (Math.abs(elapsed - target) > 30 || hasInk(step.row))
      issue('wrong-throw-step-or-clearance-time', step.row, {
        id: 'e58',
        index: i,
        elapsed,
        target,
      })
  }
  const sound = recording.events.filter(
    ({ kind, atMs }) =>
      kind === 'sfx-start' && atMs >= villain.confirmedAtMs && atMs < scold.confirmedAtMs,
  )
  if (
    !equal(
      sound.map(({ asset }) => asset),
      [92, 90, 93],
    ) ||
    sound.some(
      ({ context, atMs }, i) =>
        context !== 'running' || (i > 0 && Math.abs(atMs - sound[i - 1].atMs - 500) > 45),
    )
  )
    issue('wrong-audible-cloud-palm-cadence', stunt[0]?.row, { sound })
  const nativeWalk =
    recording.engine === 'reforge'
      ? { causes: story.causes, inputs: story.inputs, owner: calls.aftermath }
      : undefined
  const partyWalks = inspectInnAmbushPartyWalks(rows, pages, issue, nativeWalk)
  return {
    motion,
    windup,
    firstAuntBeat,
    sound,
    quietAfterReturn,
    partyWalks,
    turnCues: inspectHandedOffPose(rows, pages, issue),
  }
}

function inspectHallApproach(rows, source, battle, calls, issue) {
  const hall = inspectInnAmbushReveal(
    rows,
    calls.door.atMs,
    calls.e59.atMs,
    {
      scene: 's003',
      position: source.inn.start.leader,
      facing: 'up',
      music: 49,
    },
    issue,
  )
  for (const [id, expected] of Object.entries(source.inn.start.actors)) {
    const row = rows.find(({ id }) => id === hall.reveal?.frame)
    const actual = sprite(row, id)
    if (!actual || !equal(poseWithoutRect(actorPose(actual)), expected))
      issue('wrong-ambush-actor-on-first-hall-frame', row, { id, expected, actual })
  }
  const hallway = rows.filter(
    (row) => row.lit && row.world.scene === 's003' && row.atMs < battle.won.atMs,
  )
  const lastStep = INN_AMBUSH_CONTACT.completion.position
  const footfall = (step) => foot([lastStep[0], lastStep[1] + 3 - step])
  const escorts = Object.entries(source.inn.chase)
  const firstStep = hallway.find((row) => equal(sprite(row)?.position, footfall(1)))
  for (const [id] of escorts) {
    const expected = source.inn.start.actors[id]
    const early = hallway.find((row) => {
      if (!(row.id > hall.reveal?.frame && row.id < firstStep?.id)) return false
      const pose = sprite(row, id)
      return !pose || !equal(poseWithoutRect(actorPose(pose)), expected)
    })
    if (early)
      issue('wrong-individual-escort-chase-frame', early, {
        id,
        step: 0,
        expected,
        actual: sprite(early, id),
      })
  }
  hall.approach = Array.from({ length: 3 }, (_, i) => {
    const step = i + 1
    const position = footfall(step)
    const draws = hallway.filter((row) => equal(sprite(row)?.position, position))
    const row = draws[0]
    if (
      !row ||
      hasInk(row) ||
      !equal(sprite(row)?.facing, 'up') ||
      !equal(sprite(row, 'party-member-1')?.position, step === 3 ? [1056, 1664] : [1040, 1672])
    )
      issue('wrong-visible-ambush-approach-footfall', row, {
        id: step,
        position,
        actual: witness(row),
      })
    const leader = source.inn.start.actors.e59
    const movedLeader = draws.find((draw) => {
      const pose = sprite(draw, 'e59')
      return !pose || !equal(poseWithoutRect(actorPose(pose)), leader)
    })
    if (!row || movedLeader)
      issue('ambush-leader-did-not-hold-his-authored-stance', movedLeader, {
        id: 'e59',
        actual: sprite(movedLeader, 'e59'),
      })
    for (const [id, { step: delta }] of escorts) {
      const original = source.inn.start.actors[id]
      const expected = {
        ...original,
        position: original.position.map((coord, axis) => coord + step * delta[axis]),
        frame: original.frame + [1, 0, 2][i],
      }
      const displaced = draws.find((draw) => {
        const pose = sprite(draw, id)
        return !pose || !equal(poseWithoutRect(actorPose(pose)), expected)
      })
      if (!row || displaced)
        issue('wrong-individual-escort-chase-frame', displaced, {
          id,
          step,
          expected,
          actual: sprite(displaced, id),
        })
    }
    return { step, first: witness(row), final: witness(draws.at(-1)) }
  })
  const contact = hall.approach.at(-1)?.final
  if (
    !contact ||
    contact.cast
      .filter(({ id }) => crew(id))
      .some(({ facing, frame }) => facing !== 'up' || frame !== 6)
  )
    issue('ambush-contact-did-not-settle-into-standing-pose', hallway.at(-1), { actual: contact })
  return hall
}

function verifyInnAmbushApproachInputs(report, story, battle) {
  assertInputLedger(report.actions, { requireReceipts: true })
  const { engine, contact } = report
  const enter = report.route.legs.find(({ inputPlan }) => inputPlan.id === INN_AMBUSH_ROUTES[1].id)
  assert(enter, 'missing inn-door movement receipt')
  const specs = [INN_AMBUSH_ROUTES[1], INN_AMBUSH_CONTACT]
  const plans = specs.map((spec) => fixedRoutePlan(engine, spec))
  assert.deepEqual([enter.inputPlan, contact.inputPlan], plans)
  const launches = battle.events.filter(({ kind }) => kind === 'prepared')
  assert.deepEqual(launches, [contact.launch], 'missing unique native inn encounter')
  const launch = launches[0]
  const triggers = battle.events.filter(
    ({ kind, order }) => kind === 'trigger' && order < launch.order,
  )
  assert.deepEqual(triggers, contact.contacts, 'inn contact does not match the native encounter')
  assert.deepEqual(
    triggers.map(({ owner, position }) => [owner, position]),
    [['e59', [137, 68, 0]]],
  )
  const movementSource = plans[0].steps[0].source
  const moves = story.events.filter(
    ({ kind, id, source, before, state, order, atMs }) =>
      kind === 'actor' &&
      id === 'party' &&
      source === movementSource &&
      order > enter.startOrder &&
      atMs < launch.atMs &&
      before &&
      !equal(before.position, state.position),
  )
  assert.deepEqual(
    moves.map(({ scene, before, state }) => [scene, before.position, state.position]),
    plans.flatMap(({ steps }) => steps.map(({ scene, from, to }) => [scene, from, to])),
    'native door and approach must commit exactly one old-scene step and three new-scene steps',
  )
  const doorDown = story.inputs.findLast(
    ({ order, key, type }) => order < moves[0].order && key === 'ArrowUp' && type === 'keydown',
  )
  assert(doorDown && doorDown.order > enter.startOrder, 'missing native inn-door keydown')
  const keys = story.inputs.filter(
    ({ order, atMs }) => order >= doorDown.order && atMs < launch.atMs,
  )
  assert.deepEqual(
    keys.map(({ type, key, repeat }) => [type, key, repeat]),
    [
      ['keydown', 'ArrowUp', false],
      ['keyup', 'ArrowUp', false],
      ['keydown', 'ArrowUp', false],
      ['keyup', 'ArrowUp', false],
    ],
    'the door and encounter must have distinct real ArrowUp holds',
  )
  for (const [index, move] of moves.entries()) {
    const [down, up] = index === 0 ? keys.slice(0, 2) : keys.slice(2, 4)
    assert(
      down.order < move.order && move.order < up.order,
      'direction committed outside its native hold',
    )
  }
}

export async function inspectInnAmbushApproachRecording({ report, story, presentation, battle }) {
  assertActorRecording(story, report.engine)
  assert.equal(presentation.engine, report.engine)
  verifyInnAmbushApproachInputs(report, story, battle)
  const { findings, issue } = collect(report.engine)
  const [source, disk] = await Promise.all([
    readSources(scenarios['inn-leader']),
    read('data/extracted/events/all.json'),
  ])
  const { commands } = disk.segments.find(({ name }) => name === 'all')
  const calls = inspectCalls(story, report.engine, commands, issue)
  const rows = displayRows(presentation, report.storyBounds)
  const victories = battle.events.filter(({ kind }) => kind === 'battle-finished')
  assert.equal(victories.length, 1, '022 requires one native battle conclusion')
  const hall = inspectHallApproach(rows, source, { won: victories[0] }, calls, issue)
  return {
    status: findings.size ? 'needs-review' : 'passed',
    findings: [...findings.values()],
    hall,
  }
}

function inspectHall(rows, report, source, battle, calls, pages, story, issue) {
  const transfer = requireSceneTransferCoverage(rows, INN_AMBUSH_SCENES)
  if (transfer) issue(transfer.issue, null, transfer)
  const hall = inspectHallApproach(rows, source, battle, calls, issue)
  const oldTaoist = rows.find((row) => row.lit && row.world.scene === 's003' && sprite(row, 'e62'))
  if (oldTaoist) issue('departed-taoist-still-visible', oldTaoist)
  const lastPage = pages.at(-1)
  const bedroom = inspectInnAmbushReveal(
    rows,
    calls.fade.atMs,
    lastPage?.atMs ?? Infinity,
    {
      scene: 's001',
      position: foot(INN_AMBUSH_END.position),
      facing: 'up',
      music: 24,
    },
    issue,
  )
  const firstRoom = rows.find(({ id }) => id === bedroom.reveal?.frame)
  const bedroomDraws = story.causes.filter(
    (event) =>
      event.phase === 'dialogue-presentation' &&
      event.source === 'draw' &&
      event.sceneVisit === calls.bedroom.sceneVisit &&
      event.scene === 's001',
  )
  bedroom.fadeClock = inspectInnAmbushBedroomFadeClock(
    rows,
    bedroom,
    { engine: report.engine, start: calls.bedroomReveal, draws: bedroomDraws },
    issue,
  )
  bedroom.outgoingFade = inspectDepartureFade(
    rows,
    pages.find(({ ids }) => ids[0] === 'dlg.1019'),
    firstRoom,
    issue,
  )
  const resting = sprite(firstRoom, 'e30')
  if (
    !resting ||
    resting.asset !== 239 ||
    resting.facing !== 'down' ||
    resting.frame !== 0 ||
    sprite(firstRoom, 'party-member-1') ||
    sprite(firstRoom, 'e29')
  )
    issue('wrong-first-visible-bedroom-cast', firstRoom, { id: 'e30', actual: witness(firstRoom) })
  const final = rows.find(({ id }) => id === report.markers.end.frameId)
  if (!final || calls.terminal.atMs > final.atMs || !lastPage?.confirmedAtMs || hasInk(final))
    issue('dialogue-or-script-still-active-at-bedroom-control', final, {
      terminal: calls.terminal.atMs,
      lastPage,
    })
  const blankInHall = rows.find(
    (row) =>
      row.painted &&
      row.black &&
      !row.fading &&
      row.world?.scene === 's003' &&
      row.atMs >= battle.won.atMs &&
      row.atMs < calls.fade.atMs,
  )
  if (blankInHall) issue('unexpected-black-frame-in-post-battle-hall', blankInHall)
  return [hall, bedroom]
}

async function sourceFacts() {
  const [source, disk, locale, { assets }, items, enemies, magicObjects, magicTable, { skills }] =
    await Promise.all([
      readSources(scenarios['inn-leader']),
      read('data/extracted/events/all.json'),
      read('projects/pal/content/locale.json'),
      read('projects/pal/assets/index.json'),
      read('projects/pal/content/items.json'),
      read('projects/pal/content/enemies.json'),
      read('data/extracted/data/object-magics.json'),
      read('data/extracted/data/magic.json'),
      read('projects/pal/content/skills.json'),
    ])
  const { commands } = disk.segments.find(({ name }) => name === 'all')
  assert.deepEqual(commands[2721].operands, [19, 41075, 0])
  assert.deepEqual([commands[41282].opcode, commands[41282].operands], [0x79, [37, 41284, 0]])
  assert.deepEqual(
    [2755, 2813].map((ip) => [commands[ip].opcode, commands[ip].operands]),
    [
      [0x7a, [35, 105, 0]],
      [0x7a, [34, 104, 0]],
    ],
  )
  assert(
    commands.slice(2756, 2813).every(({ op, opcode, operands }) => {
      if (op === 'setDialogStyleBottom' || op === 'showDialog') return true
      if (op !== 'raw') return false
      if (opcode === 0x05 || opcode === 0x09) return operands[2] === 0
      return [0x16, 0x24, 0x47, 0x49, 0x7d, 0x7e, 0x8e].includes(opcode)
    }),
    'the original intervening script must preserve the stored walking phase',
  )
  const battlePages = sourceDialogueGroups(commands, [{ scene: 's003', first: 41284, last: 41365 }])
  const pages = sourceDialogueGroups(commands, [
    { scene: 's003', first: 2742, last: 2856 },
    { scene: 's001', first: 2879, last: 2882 },
  ])
  assert.deepEqual(
    [battlePages.length, pages.filter(({ scene }) => scene === 's003').length, pages.length],
    [20, 16, 17],
  )
  const reward = ['exp', 'cash'].map((field) =>
    source.nativeEnemies.reduce((sum, actor) => sum + actor[field], 0),
  )
  const first = source.nativeEnemies[0]
  const escort = {
    id: source.slots[0],
    level: first.level,
    attackStrength: first.attackStrength,
    equivalentItemRate: first.attackEquivItemRate,
  }
  const authoredEscort = enemies.find(({ id }) => id === escort.id)
  assert.deepEqual(
    [escort.level, escort.attackStrength, escort.equivalentItemRate],
    [
      authoredEscort.stats.level,
      authoredEscort.stats.attackStrength,
      authoredEscort.attackEquivItem?.rate ?? 0,
    ],
  )
  const itemDefense = new Map(
    items
      .filter(({ equip }) => equip)
      .map(({ id, equip }) => [
        id,
        equip.effects
          .filter(({ kind, stat }) => kind === 'statBonus' && stat === 'defense')
          .reduce((sum, { delta }) => sum + delta, 0),
      ]),
  )
  const throws = new Map(
    items
      .filter(({ throw: spec }) => spec?.presentation?.kind === 'magic')
      .map(
        ({
          id,
          throw: {
            presentation: { animation },
          },
        }) => [
          id,
          {
            chunk: animation.effectSprite,
            sound: asset(animation.sound),
          },
        ],
      ),
  )
  const leader = source.nativeEnemies[1]
  const leaderId = source.slots[1]
  const leaderAuthor = enemies.find(({ id }) => id === leaderId)
  const magicObject = magicObjects.find(({ id }) => id === leader.magic)
  const magic = magicTable.find(({ id }) => id === magicObject.magicNumber)
  const spell = String(magicObject.id)
  const authored = skills.find(({ id }) => id === spell)
  const { animation } = authored
  const signed = (value) => (value << 16) >> 16
  assert.deepEqual(
    [
      leaderId,
      spell,
      magicObject.flags.applyToAll,
      magic.type,
      magic.fireDelay,
      magic.effectTimes,
      magic.shake,
    ],
    ['enemy-485', '338', true, 'attackWhole', 0, 0, 0],
  )
  assert.deepEqual([leader.dualMove, leader.magicSound, authored.target], [1, -483, 'allEnemies'])
  assert.deepEqual(
    [
      leaderAuthor.ai.fallback.action,
      leaderAuthor.sounds.magic,
      leaderAuthor.sounds.suppressMagicEffectSound,
    ],
    [{ kind: 'cast', skillId: spell }, 'sound.pal.483', true],
  )
  assert.deepEqual(
    [
      animation.effectSprite,
      animation.placement,
      animation.xOffset,
      animation.yOffset,
      animation.speed,
    ],
    [magic.effect, magic.type, signed(magic.xOffset), signed(magic.yOffset), magic.speed],
  )
  const leaderCast = {
    enemy: leaderId,
    spell,
    chunk: magic.effect,
    sound: Math.abs(leader.magicSound),
    suppressedSound: magic.sound,
    // Enemy AttackWhole anchors at (240,150) per PAL_BattleShowEnemyMagicAnim.
    anchor: [240 + signed(magic.xOffset), 150 + signed(magic.yOffset)],
    frameMs: (magic.speed + 5) * 10,
    windupMs: (leader.magicFrames + leader.attackFrames + 1) * leader.actWaitFrames * 40,
  }
  const legacy = (kind, id) => `${kind}.${String(id).padStart(3, '0')}`
  async function frameSizes(id) {
    const descriptor = assets[id]
    assert(descriptor && descriptor.origin.kind === 'legacy-migrated')
    const bytes = await readFile(resolve(repoRoot, 'projects/pal', descriptor.path))
    assert.equal(sha256(bytes), descriptor.sha256)
    return parseIndexedRleChunk(gunzipSync(bytes), 'legacy-migrated').frames.map(
      ({ width, height }) => [width, height],
    )
  }
  const [enemy, player, effectSheets] = await Promise.all([
    Promise.all(
      source.nativeEnemies.map(({ id }) => frameSizes(legacy('battle-sprite.pal.enemy', id))),
    ),
    Promise.all([0, 1].map((i) => frameSizes(legacy('battle-sprite.pal.player', i)))),
    Promise.all(
      [
        ...new Set([
          leaderCast.chunk,
          ...['67', '68', '69', '70', '71', '115', '179'].map((id) => throws.get(id).chunk),
        ]),
      ].map(async (chunk) => [chunk, await frameSizes(legacy('effect-sprite.pal.magic', chunk))]),
    ),
  ])
  return {
    ...source,
    commands,
    locale,
    reward,
    escort,
    itemDefense,
    pages,
    battlePages,
    throws,
    leaderCast,
    atlas: new Map(),
    fighterSheets: { enemy, player },
    effectSheets: new Map(effectSheets),
    enemyIdleCounts: source.nativeEnemies.map(({ idleFrames }) => idleFrames),
  }
}

async function inspectRecording(path, engine, source) {
  const reportFile = await readEvidenceArtifact(dirname(path), { path: basename(path) })
  const report = reportFile.value
  const { checks, markers, storyBounds, contextTraces } = report
  assert.deepEqual(
    [report.fragment, report.engine, report.case, report.status, report.route?.status],
    [fragment, engine, 'story', 'passed', 'passed'],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.kind, report.profile)
  assert.deepEqual(
    [checks.terminalSave, checks.terminalRestore, report.persistence.freshContext],
    ['passed', 'passed', true],
  )
  assert.equal(contextTraces.length, 2)
  assert.deepEqual(report.checkpointWorld, { ...INN_AMBUSH_END, controlReturned: true })
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  const { findings, issue } = collect(engine)
  const { dependencies } = report
  assert.deepEqual(
    [dependencies.definition.entry, dependencies.definition.packageName],
    ['scripts/e2e/inn-ambush.mjs', engine],
  )
  assert.deepEqual(report.hashes, dependencies.hashes)
  const current = await recordingDependencies(repoRoot, dependencies.definition)
  try {
    assertDependencyClosure(dependencies, current)
  } catch (error) {
    issue('inn-ambush-capture-dependency-closure', null, { message: error.message })
  }
  const sourceChanges = Object.entries(report.hashes).flatMap(([file, recorded]) =>
    current.hashes[file] === recorded
      ? []
      : [{ engine, file, recorded, current: current.hashes[file] }],
  )
  const bound = async (descriptor, loader = readEvidenceArtifact, directory = dirname(path)) => {
    const artifact = await loader(directory, descriptor)
    assert.equal(artifact.binding.status, 'verified', `unbound ${artifact.path}`)
    return artifact
  }
  const [prior, presentation, recording, story, save, fresh, freshPresentation] = await Promise.all(
    [
      readCheckpointInput(report.predecessor, engine, '021'),
      bound(report.presentation),
      bound(report.battleTrace),
      bound(contextTraces[0], readLongEvidenceArtifact),
      bound(report.checkpoint),
      bound(contextTraces[1], readLongEvidenceArtifact),
      bound(report.freshPresentation),
    ],
  )
  const [boot, bootSave] = prior.artifacts
  assert.equal(boot.sha256, report.predecessor.reportSha256)
  assert.deepEqual(
    [boot.value.profile, boot.value.checks.terminalRestore, boot.value.case],
    ['verify', 'passed', 'story'],
  )
  assert.deepEqual(boot.value.checkpointWorld, { ...INN_AMBUSH_START, controlReturned: true })
  assert.deepEqual([presentation.value.engine, freshPresentation.value.engine], [engine, engine])
  assertActorRecording(story.value, engine)
  assertActorRecording(fresh.value, engine)
  assert.deepEqual(
    verifyTempleRestore(engine, story.value, prior.payload),
    checks.predecessorRestore,
  )
  assert.deepEqual(
    verifyTempleRestore(engine, fresh.value, save.value),
    Object.fromEntries(
      Object.entries(report.persistence).filter(([name]) => name !== 'freshContext'),
    ),
  )
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1),
      completed = story.value.saveCompletions.at(-1)
    assert(capture && completed && capture.order < completed.order)
    assert.equal(completed.captureSeq, capture.seq)
    assertBoatGameSaveCapture(save.value, capture.payload)
  }
  const priorDraw = await bound(
    boot.value.freshPresentation,
    readEvidenceArtifact,
    dirname(boot.path),
  )
  const pose = { presentation: priorDraw.value, frame: boot.value.markers.freshStart.frameId }
  return inspectInnAmbushJourney({
    engine,
    file: reportFile,
    presentation,
    battle: recording,
    story,
    predecessor: prior.payload,
    predecessorRecord: { checkpoint: report.predecessor.sha256 },
    origin: pose,
    fresh: { trace: fresh, presentation: freshPresentation },
    source,
    sourceChanges,
    findings,
    issue,
    originals: [
      reportFile,
      presentation,
      recording,
      story,
      save,
      fresh,
      freshPresentation,
      boot,
      bootSave,
    ],
  })
}

async function inspectInnAmbushJourney({
  engine,
  file,
  presentation,
  battle: battleArtifact,
  story,
  predecessor,
  predecessorRecord,
  origin,
  fresh,
  source,
  sourceChanges,
  findings,
  issue,
  originals,
}) {
  const report = file.value
  const { markers, storyBounds } = report
  assert.deepEqual(
    [report.fragment, report.engine, report.case, report.status, report.route?.status],
    [fragment, engine, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  assert.equal(presentation.value.engine, engine)
  assertActorRecording(story.value, engine)
  const route = verifyRoute(report, story.value, fresh?.trace.value)
  const rows = displayRows(presentation.value, storyBounds)
  const starting = standing(rows, markers.start, INN_AMBUSH_START, issue, 'start')
  const terminal = standing(rows, markers.end, INN_AMBUSH_END, issue, 'end')
  const original = displayRows(origin.presentation).find(({ id }) => id === origin.frame)
  assert(original?.lit, 'missing preceding native standing draw')
  const startingCrew = starting?.cast.filter(({ id }) => crew(id)).map(actorPose)
  if (!equal(startingCrew, original.cast.filter(({ id }) => crew(id)).map(actorPose)))
    issue('departure-does-not-use-the-021-native-readback-pose', rows[0], {
      expected: witness(original),
      actual: starting,
    })
  await inspectDraws(rows, story.value, source.atlas, issue)
  const freshFrames = {}
  if (fresh) {
    const restored = displayRows(fresh.presentation.value)
    freshFrames.freshStart = standing(
      restored,
      markers.freshStart,
      INN_AMBUSH_END,
      issue,
      'fresh-start',
    )
    freshFrames.freshStep = standing(
      restored,
      markers.freshStep,
      { ...INN_AMBUSH_FRESH.completion, facing: 'down' },
      issue,
      'fresh-step',
    )
    await inspectDraws(restored, fresh.trace.value, source.atlas, issue)
  }
  const calls = inspectCalls(story.value, engine, source.commands, issue)
  assert(Number.isFinite(battleArtifact.value.timeOrigin), 'missing original browser clock origin')
  if (report.first) assert.equal(battleArtifact.value.timeOrigin, report.first.document)
  const delivered = bindStoryPresses(report.actions, story.value.inputs)
  const battle = nativeBattle(
    report,
    delivered,
    battleArtifact.value,
    predecessor,
    predecessorRecord,
    source,
    rows,
    calls,
    issue,
  )
  const colors = rows.filter((row) => row.lit && row.atMs >= battle.won.atMs)
  const confirms = presses(report, delivered, 'confirm a fully presented post-battle page')
  assert.equal(confirms.length, source.pages.length)
  const pages = inspectInnAmbushDialogue(
    colors,
    report.pages,
    source.pages,
    source.commands,
    confirms,
    engine,
    source.locale,
    issue,
  )
  const handoffs = inspectHall(rows, report, source, battle, calls, pages, story.value, issue)
  const aftermath = inspectAftermath(
    rows,
    pages,
    battle,
    battleArtifact.value,
    story.value,
    calls,
    issue,
  )
  const witnesses = [
    { id: 'inn-door-control', frame: starting?.frame },
    ...handoffs.flatMap(({ id, black, reveal }) => [
      { id: `${id}-black`, frame: black?.frame },
      { id: `${id}-reveal`, frame: reveal?.frame },
    ]),
    { id: 'first-battle', frame: battle.firstFight },
    ...[...battle.pages, ...pages].map(({ ids, frame }) => ({ id: ids[0], frame })),
    ...battle.settlement.map(({ index, frame }) => ({ id: `settlement-${index}`, frame })),
    ...battle.visuals.effectsDrawn.flatMap(({ id, side, witnesses }) =>
      witnesses.map((frame, index) => ({
        id: `${side === 'enemy' ? id : `item-${id}`}-draw-${index}`,
        frame,
      })),
    ),
    { id: 'battle-first-return', frame: battle.firstReturn.frame },
    { id: 'cloud-palm-first-clear', frame: aftermath.windup?.cleared },
    ...Object.entries(aftermath.motion ?? {}).flatMap(([id, poses]) =>
      poses.map(({ frame }, index) => ({ id: `${id}-${index}`, frame })),
    ),
    ...(aftermath.turnCues ?? []).map(({ id, painted }) => ({ id, frame: painted?.frame })),
    ...(aftermath.partyWalks ?? []).flatMap(({ id, firstClear, steps }) => [
      { id: `xiaoyao-${id}-clear`, frame: firstClear?.frame },
      ...steps.map(({ frame }, i) => ({ id: `xiaoyao-${id}-step-${i + 1}`, frame })),
    ]),
    { id: 'upstairs-control', frame: terminal?.frame },
  ].filter(({ frame }) => Number.isInteger(frame))
  return {
    engine,
    profile: report.profile,
    revision: report.revision,
    report: file.path,
    predecessor: report.predecessor,
    sourceChanges,
    findings: [...findings.values()],
    originals: originals.map(pin),
    route,
    battle,
    pages,
    handoffs,
    aftermath,
    witnesses,
    starting,
    terminal,
    ...freshFrames,
  }
}

function matchProvenEscortDifference(game, reforge) {
  const a = game.escortHit,
    b = reforge.escortHit
  if (
    !a ||
    !b ||
    a.index !== b.index ||
    a.observed === b.observed ||
    a.target.base === b.target.base ||
    !equal(a.target.gear, b.target.gear) ||
    !equal(a.enemy, b.enemy) ||
    !equal(game.rng, reforge.rng)
  )
    return null
  const { orders: _gameOrders, ...gameRolls } = a.rng
  const { orders: _reforgeOrders, ...reforgeRolls } = b.rng
  if (!equal(gameRolls, reforgeRolls)) return null
  const left = game.actionsMade[a.index],
    right = reforge.actionsMade[b.index]
  if (left.deltas[0][0] !== -a.observed || right.deltas[0][0] !== -b.observed) return null
  // Substitute only the first fighter's HP change. Every other part of this action still compares.
  const compare = ({ deltas, ...action }) => ({
    ...action,
    xiaoyaoMpDelta: deltas[0][1],
    otherDeltas: deltas.slice(1),
  })
  if (!equal(compare(left), compare(right))) return null
  return {
    id: 'escort-slot-zero-damage-from-native-021-defense',
    index: a.index,
    reason:
      'The same enemy, equipment and random rolls produced different HP loss from the two native saved base-defense values.',
    sources: [
      'reference/sdlpal/global.c',
      'reference/sdlpal/fight.c',
      'packages/game/src/core/battle/actions/attack.ts',
      'packages/reforge/src/battle/battle-core.ts',
    ],
    game: a,
    reforge: b,
  }
}

function matchCountercastIdleDifference(game, reforge, gameTrack, reforgeTrack) {
  const left = game.countercastSteps,
    right = reforge.countercastSteps
  if (!left || !right || left.frame === right.frame || !equal(left.indices, right.indices))
    return null
  const omitIdleFrame = ({ poses }, { indices }) =>
    poses.map((pose, index) => (indices.includes(index) ? pose.with(2, null) : pose))
  if (!equal(omitIdleFrame(gameTrack, left), omitIdleFrame(reforgeTrack, right))) return null
  return {
    id: 'countercast-approach-keeps-the-acting-enemy-idle-frame',
    reason: 'The two forward steps preserve the idle pose until the first spell gesture.',
    sources: [
      'reference/sdlpal/fight.c',
      'packages/game/src/core/battle/animation/magic-effects.ts',
      'packages/reforge/src/battle/battle-anim.ts',
    ],
    game: left,
    reforge: right,
  }
}

function inspectObservedInnAmbush(
  { report, trace, predecessor, files, presentation, battle, previousReport, previousPresentation },
  source,
  profile,
) {
  const { engine } = report
  assert.equal(report.profile, profile)
  assert.equal(previousReport.fragment, '021')
  const { findings, issue } = collect(engine)
  const continuous = profile === 'continuous'
  if (!continuous) {
    assert.equal(engine, 'reforge')
    const restored = verifyTempleRestore(engine, trace, predecessor)
    assert.deepEqual(report.checks.predecessorRestore, restored)
    assert(trace.inputs.every(({ order }) => order > restored.order))
  }
  const frame = continuous
    ? previousReport.markers.end.frameId
    : displayRows(previousPresentation).find(({ lit }) => lit)?.id
  return inspectInnAmbushJourney({
    engine,
    file: { ...files[0], value: report },
    presentation: { value: presentation },
    battle: { value: battle },
    story: { value: trace },
    predecessor,
    predecessorRecord: continuous
      ? { observedWorldAt: previousReport.finishedAt }
      : { checkpoint: report.restoredHandoff.sha256 },
    origin: { presentation: previousPresentation, frame },
    source,
    sourceChanges: [],
    findings,
    issue,
    originals: files,
  })
}

/** A same-page 021→022 handoff uses actual preceding world and composite data. */
export async function compareContinuousInnAmbush(sides) {
  const source = await sourceFacts()
  const recordings = await Promise.allSettled(
    sides.map(async (side) => inspectObservedInnAmbush(side, source, 'continuous')),
  )
  const findings = recordings.flatMap((result, index) => {
    if (result.status === 'fulfilled') return result.value.findings
    if (!(result.reason instanceof assert.AssertionError)) throw result.reason
    return [
      {
        engine: sides[index].report.engine,
        issue: 'inn-ambush-native-story-oracle-rejected',
        reason: result.reason.message,
      },
    ]
  })
  if (recordings.some(({ status }) => status === 'rejected'))
    return {
      fragment,
      case: 'story',
      kind: 'continuous',
      status: 'needs-review',
      recordings: recordings.map(
        (recording, index) =>
          recording.value ?? { engine: sides[index].report.engine, originals: sides[index].files },
      ),
      findings,
      comparison: { findings },
    }
  const [game, reforge] = recordings.map(({ value }) => value)
  return compareInnAmbushJourneys(game, reforge)
}

export async function compareInnAmbush(gamePath, reforgePath) {
  const source = await sourceFacts()
  const game = await inspectRecording(resolve(gamePath), 'game', source)
  const reforge = await inspectRecording(resolve(reforgePath), 'reforge', source)
  return compareInnAmbushJourneys(game, reforge)
}

export async function compareDiagnosticInnAmbush(gamePath, side) {
  const source = await sourceFacts()
  const [game, reforge] = await Promise.all([
    inspectRecording(resolve(gamePath), 'game', source),
    inspectObservedInnAmbush(side, source, 'continuous-diagnostic'),
  ])
  assert.equal(game.revision, reforge.revision)
  return compareInnAmbushJourneys(game, reforge, 'continuous-diagnostic')
}

function compareInnAmbushJourneys(game, reforge, profile = game.profile) {
  assert.deepEqual(
    [game.profile, reforge.profile],
    profile === 'continuous-diagnostic' ? ['verify', profile] : [profile, profile],
  )
  const { findings: across, issue } = collect('both')
  const leftCommands = game.battle.commands.map(({ atMs: _, ...command }) => command)
  const rightCommands = reforge.battle.commands.map(({ atMs: _, ...command }) => command)
  if (!equal(leftCommands, rightCommands))
    issue('same-encounter-used-different-skill-or-item-orders', null, {
      game: leftCommands,
      reforge: rightCommands,
    })
  const escortDifference = matchProvenEscortDifference(game.battle, reforge.battle)
  for (const id of ['actionsMade', 'audio', 'rng']) {
    const a = game.battle[id],
      b = reforge.battle[id]
    const index = a.findIndex(
      (value, i) => !equal(value, b[i]) && !(id === 'actionsMade' && escortDifference?.index === i),
    )
    if (index >= 0 || a.length !== b.length)
      issue('native-combat-derived-traces-differ', null, {
        id,
        index,
        game: a[index],
        reforge: b[index],
        lengths: [a.length, b.length],
      })
  }
  let countercastDifference
  for (const id of ['opened', 'trajectories']) {
    const a = game.battle.visuals[id],
      b = reforge.battle.visuals[id]
    for (const [i, item] of a.entries()) {
      if (
        (item.pose || item.poses?.length) &&
        (b[i]?.pose || b[i]?.poses?.length) &&
        !equal(item, b[i])
      ) {
        if (id === 'trajectories' && item.id === 'enemy:1') {
          countercastDifference = matchCountercastIdleDifference(
            game.battle.visuals,
            reforge.battle.visuals,
            item,
            b[i],
          )
          if (countercastDifference) continue
        }
        issue('native-battle-visible-fighter-trajectory-differs', null, {
          id: `${id}-${item.id}`,
          game: item,
          reforge: b[i],
        })
      }
    }
  }
  const leftEffects = game.battle.visuals.effectsDrawn,
    rightEffects = reforge.battle.visuals.effectsDrawn
  if (leftEffects.length !== rightEffects.length)
    issue('different-number-of-claimed-native-effect-actions', null, {
      game: leftEffects.length,
      reforge: rightEffects.length,
    })
  for (const [i, left] of leftEffects.entries()) {
    const right = rightEffects[i]
    if (
      !right ||
      !equal(
        [
          left.id,
          left.side,
          left.slot,
          left.turn,
          left.target,
          left.chunk,
          left.sound,
          left.frames,
        ],
        [
          right.id,
          right.side,
          right.slot,
          right.turn,
          right.target,
          right.chunk,
          right.sound,
          right.frames,
        ],
      ) ||
      !Number.isFinite(left.duration) ||
      !Number.isFinite(right.duration) ||
      Math.abs(left.duration - right.duration) > 50
    )
      issue('native-battle-effect-frames-or-duration-differ', null, {
        id: left.id,
        game: left,
        reforge: right,
      })
  }
  for (const [i, left] of game.battle.visuals.idle.entries()) {
    const right = reforge.battle.visuals.idle[i]
    const project = ({ frames }) => frames.map(({ frame, x, y }) => [frame, x, y])
    if (left.frames.length && right.frames.length && !equal(project(left), project(right)))
      issue('visible-battle-opening-actor-changes-differ', null, {
        id: left.id,
        game: left,
        reforge: right,
      })
  }
  for (const [i, page] of game.pages.entries()) {
    const other = reforge.pages[i]
    const cast = page.cast && sorted(page.cast.map(actorPose))
    const opposite = other.cast && sorted(other.cast.map(actorPose))
    if (
      !equal(cast, opposite) ||
      !equal(page.camera, other.camera) ||
      !equal(page.occlusion, other.occlusion)
    )
      issue('wrong-camera-or-visible-cast-at-same-dialogue', null, {
        id: page.ids[0],
        game: page,
        reforge: other,
      })
  }
  for (const [id, motion] of Object.entries(game.aftermath.motion ?? {})) {
    const other = reforge.aftermath.motion?.[id]
    if (
      !other ||
      !equal(
        motion.map(({ occlusion }) => occlusion),
        other.map(({ occlusion }) => occlusion),
      )
    )
      issue('foreground-motion-tile-or-actor-occlusion-differs', null, {
        id,
        game: motion,
        reforge: other,
      })
  }
  const findings = [...game.findings, ...reforge.findings, ...across.values()]
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  const gameFade = game.handoffs[1].fadeClock,
    reforgeFade = reforge.handoffs[1].fadeClock
  const reviewedDifferences =
    gameFade &&
    reforgeFade &&
    !findings.some(
      ({ issue }) =>
        issue === 'wrong-upstairs-composite-fade-cadence' ||
        issue === 'wrong-first-visible-world-after-blackout',
    )
      ? [
          {
            id: 'upstairs-fade-final-palette-commit',
            reason:
              'Both use a 600 ms fade. The Game disk redraw waits on an event tick to commit the full palette after the 60/64 quantized ramp. Reforge finishes the composite curtain on the render clock.',
            sources: [
              'reference/sdlpal/palette.c',
              'packages/game/src/core/event-system.ts',
              'packages/game/src/present/present.ts',
            ],
            game: gameFade,
            reforge: reforgeFade,
          },
        ]
      : []
  if (escortDifference) reviewedDifferences.push(escortDifference)
  if (countercastDifference) reviewedDifferences.push(countercastDifference)
  const [gameGait, reforgeGait] = [game, reforge].map(({ aftermath }) =>
    (aftermath.partyWalks ?? []).map(({ id, frameSequence }) => ({
      ip: id,
      frames: frameSequence,
    })),
  )
  if (
    !findings.length &&
    gameGait.length === 2 &&
    reforgeGait.length === 2 &&
    !equal(gameGait, reforgeGait)
  )
    reviewedDifferences.push({
      id: 'xiaoyao-scripted-walk-cycle-phase',
      reason:
        'The original walk can begin in either stored phase. It paints both alternating feet across four steps and flips the starting foot for the next walk when it stops. Both recordings retain their actual gestures, clearances and footfall clocks.',
      sources: [
        'reference/sdlpal/scene.c',
        'reference/sdlpal/script.c',
        'packages/game/src/core/event-system.ts',
        'packages/game/src/present/present.ts',
      ],
      game: gameGait,
      reforge: reforgeGait,
    })
  return {
    fragment,
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    findings,
    sourceChanges,
    comparison: { findings, reviewedDifferences },
  }
}
