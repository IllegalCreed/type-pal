import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { readCarriedActionBase } from './continuous-action-origin.mjs'
import { assertDiagnosticPair, continuousGrid } from './continuous-route.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { verifyReforgeWorldPaintInterval } from './opening-hold-intent.mjs'
import { inspectOrdinaryPlayerStride } from './ordinary-player-stride.mjs'
import { compareRenderedDialogue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { verifyStoryWorkIO } from './story-presentation-intent.mjs'
import {
  BAG,
  IRON_SWORD,
  SCROLL,
  SCROLL_SKILLS,
  SUZHOU_END,
  SUZHOU_ROUTE,
  SUZHOU_SCENES,
  SUZHOU_START,
  TRAVEL_GOODS,
} from './suzhou-arrival-route.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const engineScene = (scene, engine) => (engine === 'game' ? Number(scene.slice(1)) + 1 : scene)
const assetId = (id) => (typeof id === 'string' ? Number(id.split('.').at(-1)) : id)
const compactText = (text) => text.replace(/\s/gu, '')
const speakerName = (speaker, locale = {}) =>
  (locale[speaker] ?? speaker)?.replace(/[∶：:]$/u, '').trim() ?? null
const worldPx = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const actorPx = (position, engine) => (engine === 'game' ? position : worldPx(position))
const dark = (sample) => sample?.every((value) => value <= 7) ?? false
const partyNames = ['li-xiaoyao', 'zhao-linger']
const sameId = (a, b) => a.id.localeCompare(b.id)
const staticFirstViews = [
  ['s002', 'map-012', [1232, 616], 8],
  ['s003', 'map-010', [1136, 1352], 8],
  ['s004', 'map-001', [1080, 788], 8],
  ['s005', 'map-002', [96, 1536], 8],
  ['s021', 'map-018', [944, 1272], 71],
]
const dialogueWindows = [
  ['open-bag', 's002', 39613, 39631, 'center'],
  ['learn-scroll', 's002', 39835, 39853, 'bottom'],
  ['linger-joins', 's002', 3198, 3206, 'bottom'],
  ['leave-with-linger', 's004', 3539, 3543, 'bottom'],
  ['sail-to-suzhou', 's005', 3485, 3508, 'top'],
  ['sail-to-suzhou', 's021', 7005, 7009, 'top'],
]
const expectedGamePageIp = [
  39619, 39631, 39840, 39846, 39847, 39853, 3201, 3204, 3542, 3487, 3492, 3497, 3500, 7009,
]
const sourceLeaf = (event) => event.occurrence?.command?.command
const difference = (a, b) => a.map((value, axis) => value - b[axis])

function verifyRoutes(report, story, fresh) {
  const { engine, route } = report
  assertInputLedger(report.actions, { requireReceipts: true })
  assertInputLedger(route.inputs, { requireReceipts: true })
  const legs = Object.values(SUZHOU_ROUTE).filter((leg) => fresh || leg !== SUZHOU_ROUTE.fresh)
  assert.equal(route.legs.length, legs.length)
  return legs.map((leg, index) => {
    const recorded = route.legs[index]
    const plan = fixedRoutePlan(engine, leg)
    const onFreshContext = leg === SUZHOU_ROUTE.fresh
    const dialogue = plan.completion.mode === 'dialogue'
    assert.equal(recorded.context, onFreshContext ? 'terminal-restore' : 'story')
    assert.deepEqual(recorded.inputPlan, plan)
    const witness = committedRouteReceipt({
      ...recorded,
      id: leg.id,
      engine,
      trace: onFreshContext ? fresh : story,
      ready: !dialogue,
      inputCount: plan.steps.length,
      end: {
        scene: engineScene(plan.completion.scene, engine),
        position: plan.completion.position,
        ...(engine === 'game' ? { dialog: dialogue } : { runtime: { dialogue } }),
      },
    })
    assert.deepEqual(witness, recorded.replay)
    assert.deepEqual(
      witness.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    return {
      id: leg.id,
      steps: witness.steps.map(({ key, to }) => [key, continuousGrid(to, engine)]),
      completion: {
        ...witness.completion,
        position: continuousGrid(witness.completion.position, engine),
      },
    }
  })
}

function bindStoryKeys(report, trace, issue) {
  const {
    actions,
    storyBounds: { startAtMs, endAtMs },
  } = report
  const ledger = actions
    .filter(
      ({ context, phase }) =>
        context !== 'terminal-restore' && !['restore', 'terminal-save'].includes(phase),
    )
    .flatMap((action) =>
      (action.kind === 'press'
        ? action.execution.dispatches.filter(({ retry }) => !retry)
        : [action]
      ).map(({ kind, key }) => ({ kind, key, phase: action.phase, reason: action.reason })),
    )
  const native = trace.inputs.filter(
    ({ atMs, repeat }) => !repeat && atMs >= startAtMs && atMs <= endAtMs,
  )
  if (
    !equal(
      native.map(({ type, key }) => [type, key]),
      ledger.map(({ kind, key }) => [`key${kind}`, key]),
    )
  ) {
    issue('unbound-story-key-ledger', {
      native: native.map(({ type, key }) => [type, key]),
      ledger,
    })
    return []
  }
  return native.map((event, index) => ({
    ...event,
    phase: ledger[index].phase,
    reason: ledger[index].reason,
  }))
}

function savedKit(payload, engine) {
  if (engine === 'game') {
    const { PlayerRolesRuntime: roles, dwCash, inventory, partyMembers } = payload.gs
    return {
      money: dwCash,
      inventory: Object.fromEntries(
        inventory.filter(({ count }) => count > 0).map(({ itemId, count }) => [itemId, count]),
      ),
      party: partyMembers.map((role) => partyNames[role] ?? String(role)),
      skills: roles.rgwMagic
        .map((row) => row[0])
        .filter(Boolean)
        .map(String)
        .sort(),
      weapon: String(roles.rgwEquipment[3][0]),
    }
  }
  const { money, inventory, party, learnedSkills } = payload.world
  return {
    money,
    inventory: Object.fromEntries(inventory.map(({ itemId, count }) => [itemId, count])),
    party: party.map(({ id }) => id),
    skills: [...(learnedSkills['li-xiaoyao'] ?? [])].sort(),
    weapon: party.find(({ id }) => id === 'li-xiaoyao')?.equipment.weapon ?? null,
  }
}

function alterInventory(inventory, changes) {
  const amended = { ...inventory }
  for (const [item, delta] of Object.entries(changes)) {
    const count = (amended[item] ?? 0) + delta
    if (count > 0) amended[item] = count
    else delete amended[item]
  }
  return amended
}

function legalMenuNavigation(event, engine) {
  const { before, after, panel, item, key } = event
  if (!before.active) return key === 'Escape' && after.active && after.panel === null
  if (before.panel === panel) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[key]
    const target = before.items.indexOf(item)
    return (
      before.phase === 'list' &&
      after.phase === 'list' &&
      after.panel === panel &&
      target >= 0 &&
      Number.isInteger(offset) &&
      equal(before.items, after.items) &&
      Math.sign(offset) === Math.sign(target - before.cursor) &&
      after.cursor === before.cursor + offset
    )
  }
  const level = before.levels?.at(-1)
  if (!level) return false
  const target =
    engine === 'game'
      ? level.ids.includes('5')
        ? '5'
        : panel === 'equip'
          ? '22'
          : '23'
      : level.ids.includes('item')
        ? 'item'
        : panel
  if (!level.ids.includes(target)) return false
  if (key === 'Enter') return level.ids[level.cursor] === target && after.active
  const next = after.levels.at(-1)
  return (
    key === 'ArrowDown' &&
    after.panel === null &&
    equal(level.ids, next?.ids) &&
    next.cursor === (level.cursor + 1) % level.ids.length
  )
}

function inspectMenuEvidence(report, step, panel, inputs, frames, issue) {
  const { id, item, selected, selectedFrame, previewFrame, committedFrame, confirmedAtMs } = step
  const game = report.engine === 'game'
  const navigated = (report.menuInputs ?? []).filter((e) => e.item === item && e.panel === panel)
  const dispatched = inputs.filter(
    ({ reason }) => reason === `navigate to ${item} in the native ${panel} panel`,
  )
  const first = navigated[0]
  const sameStep = (event, index) =>
    event.key === dispatched[index]?.key &&
    event.dispatchedAtMs <= dispatched[index].atMs &&
    dispatched[index].atMs < (navigated[index + 1]?.dispatchedAtMs ?? selectedFrame.atMs) &&
    !equal(event.before, event.after) &&
    legalMenuNavigation(event, report.engine) &&
    (!index || equal(navigated[index - 1].after, event.before))
  if (
    !first ||
    first.before.active ||
    first.key !== 'Escape' ||
    dispatched.length !== navigated.length ||
    !navigated.every(sameStep) ||
    !equal(navigated.at(-1).after, selected)
  )
    issue('missing-actual-menu-input-state-transitions', { id, dispatched, navigated }, id)

  const menuDraw = (marker, expected) => {
    const paint = marker?.menu
    const priorAt = frames[(marker?.frameId ?? 0) - 1]?.atMs ?? -Infinity
    return (
      paint &&
      paint.atMs > priorAt &&
      paint.atMs <= marker.atMs &&
      Object.entries(expected).every(([key, value]) => equal(paint[key], value))
    )
  }
  const cursor = selected.cursor
  const row = Math.floor(cursor / 3)
  const source = game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList'
  const marker = [40 + 100 * (cursor % 3), 22 + 18 * (game ? Math.min(row, 4) : row)]
  if (!menuDraw(selectedFrame, { source, panel, phase: 'list', item, cursor, marker }))
    issue(
      'selected-inventory-focus-not-actually-painted',
      { id, expected: { item, cursor, marker }, drawn: selectedFrame?.menu },
      id,
    )

  const confirmation = inputs.find(
    ({ reason }) =>
      reason === (panel === 'use' ? `use item ${item}` : 'equip the iron sword on Li Xiaoyao'),
  )
  if (
    !(confirmedAtMs <= confirmation?.atMs && confirmedAtMs >= (previewFrame ?? selectedFrame).atMs)
  )
    issue('item-confirmation-detached-from-painted-menu', { id, confirmedAtMs, confirmation }, id)
  if (panel === 'equip') {
    const layout = {
      source: game ? 'Game:drawEquipPickRole' : 'Reforge:drawEquipPickRole',
      panel: 'equip',
      phase: 'pick-role',
      wearer: game ? 0 : partyNames[0],
      marker: [15, 108],
    }
    if (
      !menuDraw(previewFrame, { ...layout, item, weapon: step.before.weapon }) ||
      !menuDraw(committedFrame, { ...layout, item: step.before.weapon, weapon: item })
    )
      issue(
        'wearer-or-weapon-swap-not-actually-painted',
        { id, layout, preview: previewFrame?.menu, committed: committedFrame?.menu },
        id,
      )
  }
}

function inspectItems(report, origin, terminal, keys, frames, issue) {
  const { engine, gear } = report
  const before = savedKit(origin, engine)
  const bag = {
    ...before,
    money: before.money + 500,
    inventory: alterInventory(before.inventory, { ...TRAVEL_GOODS, [BAG]: -1 }),
  }
  const scroll = {
    ...bag,
    skills: [...bag.skills, ...SCROLL_SKILLS].sort(),
    inventory: alterInventory(bag.inventory, { [SCROLL]: -1 }),
  }
  const sword = {
    ...scroll,
    weapon: IRON_SWORD,
    inventory: alterInventory(scroll.inventory, { [IRON_SWORD]: -1, [scroll.weapon]: 1 }),
  }
  const expectedEnd = { ...sword, party: partyNames }
  if (
    before.inventory[BAG] !== 1 ||
    before.weapon !== '166' ||
    before.inventory[IRON_SWORD] ||
    before.inventory[SCROLL] ||
    SCROLL_SKILLS.some((skill) => before.skills.includes(skill)) ||
    !equal(before.party, ['li-xiaoyao'])
  )
    issue('wrong-travel-kit-at-restore', { before })
  const edges = [
    ['open-bag', BAG, 'use', before, bag],
    ['learn-scroll', SCROLL, 'use', bag, scroll],
    ['equip-iron-sword', IRON_SWORD, 'equip', scroll, sword],
  ]
  if (gear.length !== edges.length)
    issue('missing-item-operation-records', { recorded: gear.length })
  for (const [index, [id, item, panel, start, end]] of edges.entries()) {
    const step = gear[index]
    if (!step || !equal([step.id, step.item, step.before, step.after], [id, item, start, end])) {
      issue('wrong-native-item-settlement', { id, step, expected: { item, start, end } }, id)
      continue
    }
    const selectPhase = panel === 'use' ? `select-${id}` : id
    const actualInputs = keys.filter(
      ({ type, phase }) => type === 'keydown' && phase === selectPhase,
    )
    const selection = step.selected
    const useKey = actualInputs.find(({ reason }) => reason === `use item ${item}`)
    const previewKey = actualInputs.find(
      ({ reason }) => reason === 'open iron sword wearer confirmation',
    )
    const committedKey = actualInputs.find(
      ({ reason }) => reason === 'equip the iron sword on Li Xiaoyao',
    )
    const expectedWearer = engine === 'game' ? 0 : partyNames[0]
    const frameAt = (marker) => {
      const frame = frames[marker?.frameId]
      return frame?.painted && frame.atMs === marker.atMs && frame.world?.scene === 's002'
        ? frame.atMs
        : NaN
    }
    const selectedAt = frameAt(step.selectedFrame)
    if (
      selection?.panel !== panel ||
      selection.phase !== 'list' ||
      !selection.active ||
      selection.items[selection.cursor] !== item ||
      !(selectedAt < (useKey ?? previewKey)?.atMs)
    )
      issue(
        'selection-not-bound-to-native-menu-and-key',
        { id, selection, actualInputs, selectedAt },
        id,
      )
    if (panel === 'equip') {
      const previewAt = frameAt(step.previewFrame)
      const committedAt = frameAt(step.committedFrame)
      if (
        !equal(
          [step.preview?.panel, step.preview?.phase, step.preview?.selected, step.preview?.wearer],
          ['equip', 'pick-role', item, expectedWearer],
        ) ||
        !(
          previewKey?.atMs < previewAt &&
          previewAt < committedKey?.atMs &&
          committedKey.atMs < committedAt
        ) ||
        !actualInputs.some(({ key, atMs }) => key === 'Escape' && atMs > committedAt)
      )
        issue('equipment-preview-or-commit-not-bound-to-native-key', {
          step,
          actualInputs,
          previewAt,
          committedAt,
        })
    }
    inspectMenuEvidence(report, step, panel, actualInputs, frames, issue)
  }
  const saved = savedKit(terminal, engine)
  if (!equal(saved, expectedEnd) || !equal(report.endKit, expectedEnd))
    issue('travel-kit-not-persisted-at-suzhou', {
      saved,
      reported: report.endKit,
      expected: expectedEnd,
    })
  return {
    opening: before,
    terminal: saved,
    operations: gear.map(({ id, item, selectedFrame, previewFrame, committedFrame }) => ({
      id,
      item,
      selectedFrame,
      previewFrame,
      committedFrame,
    })),
  }
}

function compositeRows(presentation, engine) {
  const { frames, worlds, ink, dialogues, pixels, overflow, errors } = presentation
  assert.equal(presentation.engine, engine)
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length > 0, 'missing native composite frames')
  const sampled = pixels.map((encoded) => {
    const bytes = Buffer.from(encoded, 'base64')
    assert.equal(bytes.length, 64 * 40, 'incomplete composite sample')
    return bytes
  })
  return frames.map((frame, index) => {
    assert.equal(frame.id, index)
    assert(Number.isFinite(frame.atMs) && (index === 0 || frame.atMs > frames[index - 1].atMs))
    assert(sampled[frame.pixels] !== undefined, 'native composite has no pixel sample')
    assert(
      ink[frame.ink] && dialogues[frame.dialogue],
      'native composite has no ink or dialogue record',
    )
    return {
      ...frame,
      world: worlds[frame.world] ?? null,
      ink: ink[frame.ink],
      slots: dialogues[frame.dialogue],
      imageSample: sampled[frame.pixels],
      backdropSample: sampled[frame.backdrop],
      darkBackdrop: sampled[frame.backdrop] ? dark(sampled[frame.backdrop]) : null,
      darkImage: dark(sampled[frame.pixels]),
    }
  })
}

function worldIsPainted(row) {
  return row.painted && row.world && !row.effects.held && !row.effects.blackHold
}

function visibleWorld(row) {
  return worldIsPainted(row) && !row.darkImage && row.darkBackdrop === false
}

function orderedCast(row, engine, issue) {
  const observed = row.world?.cast ?? []
  if (new Set(observed.map(({ id }) => id)).size !== observed.length)
    issue('duplicate-actor-in-native-composite', { frame: row.id, cast: observed })
  return observed
    .map(({ id, asset, position, facing, frame, rect, frameResourceId }) => {
      const party = id === 'party' || id.startsWith('party-member-')
      const [x, y, w, h] = rect
      const gap = engine === 'game' && party ? 4 : 7
      if (
        !Number.isInteger(frameResourceId) ||
        x !== position[0] - Math.floor(w / 2) ||
        y !== position[1] + gap - h
      )
        issue(
          'unbound-native-sprite-rectangle',
          { id, frame: row.id, position, rect, frameResourceId },
          id,
        )
      return { id, asset: assetId(asset), position, facing, frame, size: [w, h] }
    })
    .sort(sameId)
}

function occlusion(row, resources) {
  if (!row.world) return null
  const {
    cast,
    camera: [cx, cy],
    cover,
  } = row.world
  const overlaps = ([x, y, w, h], [left, top, width, height]) =>
    x < left + width && x + w > left && y < top + height && y + h > top
  const intersectsPaint = (tile, actor) => {
    if (!overlaps(tile, actor.rect)) return false
    const frame = resources.get(actor.frameResourceId)
    if (!frame?.opaque) return true
    const [tx, ty, tw, th] = tile
    const [sx, sy, sw, sh] = actor.rect
    const left = Math.max(0, Math.ceil(tx - sx))
    const right = Math.min(sw, Math.ceil(tx + tw - sx))
    const top = Math.max(0, Math.ceil(ty - sy))
    const bottom = Math.min(sh, Math.ceil(ty + th - sy))
    for (let y = top; y < bottom; y++) {
      const offset = y * frame.width
      if (frame.opaque.slice(offset + left, offset + right).some(Boolean)) return true
    }
    return false
  }
  const tiles = cover.flatMap(({ tile, rect: [x, y, w, h], depth }) =>
    cast.some((actor) => intersectsPaint([x + cx, y + cy, w, h], actor))
      ? [JSON.stringify([tile, x, y, w, h, depth])]
      : [],
  )
  const actors = cast.flatMap((back) =>
    cast
      .filter((front) => back.drawOrder < front.drawOrder && overlaps(back.rect, front.rect))
      .map((front) => `${back.id}/${front.id}`),
  )
  return { tiles: [...new Set(tiles)].sort(), actors: actors.sort() }
}

function slotsAtDraw(slots, locale, native) {
  return slots
    .map((slot) => ({
      slot: slot.slot,
      text: native ? slot.visibleText.replace(/\n/gu, '') : slot.lines.join(''),
      speaker: speakerName(slot.speaker, locale),
      portrait: assetId(native ? (slot.portraitIcon ?? slot.portraitAsset ?? null) : slot.portrait),
    }))
    .sort((a, b) => a.slot.localeCompare(b.slot))
}

function bindNativeDraws(rows, trace, engine, locale, issue) {
  const actors = new Map()
  const dialogues = new Map()
  for (const tap of trace.events) {
    if (tap.kind !== 'actor-render' || tap.state.drawStatus !== 'drawn') continue
    for (let renderId = tap.renderId; renderId <= tap.throughRenderId; renderId++) {
      if (!actors.has(renderId)) actors.set(renderId, [])
      actors.get(renderId).push(tap)
    }
  }
  for (const tap of trace.causes) {
    if (tap.phase !== 'dialogue-presentation') continue
    if (!dialogues.has(tap.renderId)) dialogues.set(tap.renderId, [])
    dialogues.get(tap.renderId).push(tap)
  }
  const draws = trace.worldRenders
  const checked = new Map()
  let cursor = 0
  for (const row of rows) {
    if (!row.painted || row.effects.held || !row.world) continue
    while (draws[cursor + 1]?.atMs <= row.atMs) cursor++
    const draw = draws[cursor]
    if (!draw?.view?.camera || draw.atMs > row.atMs || draw.scene !== row.world.scene) {
      issue('composite-without-native-world-draw', { frame: row.id, scene: row.world.scene, draw })
      continue
    }
    checked.set(row.id, draw)
    const { x, y } = draw.view.camera
    if (!equal([x, y], row.world.camera)) {
      issue('wrong-native-camera-in-composite', {
        frame: row.id,
        composed: row.world.camera,
        drawn: [x, y],
      })
    }
    const nativeCast = (actors.get(draw.renderId) ?? [])
      .flatMap(({ id, state }) => {
        const rect = state.geometry.worldRect
        const [ax, ay, width, height] = rect
        if (ax + width <= x || ay + height <= y || ax >= x + 320 || ay >= y + 200) return []
        return [
          {
            id,
            rect,
            facing: state.facing,
            frame: state.frame,
            frameResourceId: state.frameResourceId,
            drawOrder: state.drawOrder,
          },
        ]
      })
      .sort(sameId)
    const composited = row.world.cast
      // The generic world trace has native bindings for the leader and all NPCs. Followers are
      // recorded by the composite's own native sprite draw and bound to original bytes below.
      .filter(({ id }) => !id.startsWith('party-member-'))
      .map(({ id, rect, facing, frame, frameResourceId, drawOrder }) => ({
        id,
        rect,
        facing,
        frame,
        frameResourceId,
        drawOrder,
      }))
      .sort(sameId)
    if (!equal(nativeCast, composited))
      issue('sprite-draw-absent-or-changed-in-composite', {
        frame: row.id,
        renderId: draw.renderId,
        drawn: nativeCast,
        composited,
      })

    // Game can reuse the preceding native surface while its palette is fading.
    if (engine === 'game' && row.effects.paletteFade !== null) continue
    const dialog = dialogues
      .get(draw.renderId)
      ?.findLast(
        (tap) =>
          tap.sceneVisit === draw.sceneVisit && tap.atMs >= draw.atMs && tap.atMs <= row.atMs,
      )
    const composedSlots = slotsAtDraw(row.slots, locale, false)
    const nativeSlots = dialog && slotsAtDraw(dialog.slots, locale, true)
    if (!equal(nativeSlots, composedSlots))
      issue('painted-dialogue-detached-from-native-draw', {
        frame: row.id,
        renderId: draw.renderId,
        native: nativeSlots,
        composed: composedSlots,
      })
  }
  if (!checked.size) issue('no-independent-world-draw-witnesses', {})
  return checked
}

async function inspectSpriteBytes(rows, resources, issue) {
  const records = new Map()
  for (const row of rows) {
    if (!worldIsPainted(row) || !row.imageSample.some(Boolean)) continue
    for (const pose of row.world.cast) {
      const id = assetId(pose.asset)
      const key = `${id}/${pose.frame}/${pose.frameResourceId}`
      if (!records.has(key)) records.set(key, { pose, asset: id, canvas: row.id })
    }
  }
  const atlases = new Map()
  const paletteSources = {}
  for (const { pose, asset, canvas } of records.values()) {
    const key = `${asset}/${pose.frame}`
    try {
      if (!atlases.has(key)) atlases.set(key, await readWorldSpritePose(asset, pose.frame))
      const original = atlases.get(key)
      const resource = resources.get(pose.frameResourceId)
      Object.assign(paletteSources, original.sources)
      if (
        !resource ||
        !equal(pose.rect.slice(2), [resource.width, resource.height]) ||
        !equal(resource.pixels, [...original.pixels]) ||
        !equal(resource.opaque, [...original.opaque])
      )
        issue('wrong-actual-sprite-frame-bytes', { frame: canvas, pose }, pose.id)
    } catch (error) {
      issue(
        'missing-original-sprite-frame-resource',
        { frame: canvas, pose, error: error.message },
        pose.id,
      )
    }
  }
  return { bindings: records.size, sources: paletteSources }
}

function normalizeInk(ink, locale) {
  return ink
    .map(([kind, asset, x, y, ...size]) => [
      kind,
      kind === 'portrait' ? assetId(asset) : kind === 'title' ? speakerName(asset, locale) : asset,
      Math.round(x),
      Math.round(y),
      ...size,
    ])
    .sort((a, b) => a[3] - b[3] || a[2] - b[2] || a[0].localeCompare(b[0]))
}

function inkMatchesSlot([kind, value, x, y, width, height], slot, engine, locale) {
  const top = slot.slot === 'top'
  const center = slot.slot === 'center'
  const baseY = center ? 40 : top ? 26 : 126
  const xText = center ? 80 : slot.portraitLayout ? (top ? 96 : 20) : 44
  const xTitle = slot.portraitLayout ? (top ? 80 : 4) : 12
  if (kind === 'text')
    return (
      x === xText && slot.lines.some((line, index) => line === value && baseY + index * 18 === y)
    )
  if (kind === 'title')
    return (
      x === xTitle &&
      y === baseY - 18 &&
      speakerName(value, locale) === speakerName(slot.speaker, locale)
    )
  if (kind === 'portrait') {
    const [cx, cy] = top ? [48, 55] : [270, 144]
    const half = (size) => (engine === 'game' ? Math.floor(size / 2) : size / 2)
    return assetId(value) === slot.portrait && x === cx - half(width) && y === cy - half(height)
  }
  // Cursor x is checked against the drawn reference and source glyph advances on the confirmed page.
  return (
    kind === 'cursor' &&
    !center &&
    slot.lines.some((line, index) => line && baseY + index * 18 === y)
  )
}

function inspectInk(row, engine, locale, issue) {
  if (!row.world || row.effects.held || row.effects.blackHold) return
  const ink = row.ink.filter(([kind]) => kind !== 'cursor')
  const markCount = row.slots.reduce(
    (count, { speaker, portrait, lines }) =>
      count + Number(Boolean(speaker)) + Number(portrait !== null) + lines.filter(Boolean).length,
    0,
  )
  if (
    ink.length !== markCount ||
    row.ink.some((mark) => !row.slots.some((slot) => inkMatchesSlot(mark, slot, engine, locale))) ||
    ink.some((mark, index) => ink.slice(0, index).some((other) => equal(other, mark)))
  )
    issue('wrong-dialogue-ink-position-or-layers', {
      frame: row.id,
      ink: row.ink,
      slots: row.slots,
    })
}

function confirmations(report, trace, keys, issue) {
  const pageKeys = keys.filter(
    ({ type, reason }) => type === 'keydown' && reason === 'confirm a fully presented page',
  )
  const causes = trace.causes.filter((event) =>
    report.engine === 'game'
      ? event.phase === 'dialog-input'
      : event.phase === 'dialogue' &&
        event.source === 'advance' &&
        event.before?.phase === 'waiting-input',
  )
  if (pageKeys.length !== report.pages.length || causes.length !== report.pages.length)
    issue('missing-native-dialogue-confirmations', {
      pages: report.pages.length,
      keys: pageKeys.length,
      consumed: causes.length,
    })
  return report.pages.map((page, index) => {
    const key = pageKeys[index]
    const consumed = causes[index]
    if (
      key?.phase !== page.phase ||
      consumed?.scene !== page.scene ||
      !(
        page.atMs <= key?.atMs &&
        key.atMs <= consumed?.atMs &&
        consumed.atMs < (report.pages[index + 1]?.atMs ?? report.storyBounds.endAtMs)
      ) ||
      (report.engine === 'game'
        ? consumed?.ip !== expectedGamePageIp[index]
        : !equal(consumed?.before?.pageTextIds, page.ids))
    )
      issue('dialogue-input-not-consumed-by-its-own-page', { page, key, consumed }, index)
    return consumed
  })
}

function inspectPages(report, rows, trace, keys, groups, locale, resources, issue) {
  const { engine, pages } = report
  const releases = confirmations(report, trace, keys, issue)
  const draws = rows.flatMap((row) =>
    row.world && !row.effects.held && !row.effects.blackHold
      ? [{ scene: row.world.scene, atMs: row.atMs, slots: row.slots }]
      : [],
  )
  for (const finding of compareRenderedDialogue(draws, groups, locale).findings) {
    const { issue: kind, ...detail } = finding
    issue(kind, detail, detail.rows?.[0]?.id ?? `${detail.scene}/${detail.atMs}`)
  }
  if (pages.length !== groups.length)
    issue('wrong-story-page-count', { actual: pages.length, expected: groups.length })
  let previousPage
  return groups.flatMap((group, index) => {
    const page = pages[index]
    const ids = group.rows.map(({ id }) => id)
    const id = ids[0]
    const sourceText = compactText(group.rows.map(({ text }) => text).join(''))
    if (
      !page ||
      !equal(
        [
          page.phase,
          page.scene,
          page.style,
          compactText(page.text),
          speakerName(page.speaker, locale),
          assetId(page.portrait),
        ],
        [group.phase, group.scene, group.slot, sourceText, group.speaker, group.portrait],
      ) ||
      (engine === 'reforge' && !equal(page.ids, ids))
    ) {
      issue('wrong-confirmed-page', { id, actual: page, source: group }, id)
      return []
    }
    const release = releases[index]
    const accepts = (slot) =>
      slot.slot === group.slot && compactText(slot.lines.join('')) === sourceText
    // A fully painted page stays presented until its actual key callback is consumed.
    const painted = rows.findLast(
      (row) =>
        row.atMs >= page.atMs - 140 &&
        row.atMs <= page.atMs &&
        row.world?.scene === group.scene &&
        row.slots.some(accepts),
    )
    if (!painted || !visibleWorld(painted)) {
      issue('confirmed-page-without-visible-world-and-paint', { id, page, frame: painted?.id }, id)
      return []
    }
    const active = painted.slots.find(accepts)
    const inactive = painted.slots.filter((slot) => slot !== active)
    const allowedRetained = ['dlg.1139', 'dlg.1313'].includes(id)
    const retained =
      inactive.length === 1 &&
      previousPage?.id === groups[index - 1]?.rows[0]?.id &&
      equal(inactive[0].lines, previousPage.lines) &&
      inactive[0].slot === previousPage.slot
    if ((allowedRetained && !retained) || (!allowedRetained && inactive.length))
      issue(
        'wrong-retained-dialogue-at-page-switch',
        { id, previous: previousPage?.id, inactive, frame: painted.id },
        id,
      )
    const rowY = group.slot === 'top' ? 26 : 126
    const cursors = painted.ink.filter(([kind]) => kind === 'cursor')
    const cursorValid = (mark, slot) => {
      if (!slot || slot.slot === 'center') return false
      const last = slot.lines.at(-1)
      const x = slot.portraitLayout ? (slot.slot === 'top' ? 96 : 20) : 44
      const y = (slot.slot === 'top' ? 26 : 126) + (slot.lines.length - 1) * 18
      // The 024 body uses Han/full-width glyphs, as in the original font.
      const width = [...last].reduce((px, char) => px + (char.codePointAt(0) < 128 ? 8 : 16), 0)
      return mark[2] === x + width && mark[3] === y && mark[1] === 0
    }
    const activeCursor = cursors.filter(
      (mark) => group.slot !== 'center' && mark[3] < 100 === rowY < 100,
    )
    const retainedCursor = cursors.filter((mark) => !activeCursor.includes(mark))
    if (
      activeCursor.length !== Number(group.slot !== 'center') ||
      activeCursor.some((mark) => !cursorValid(mark, active)) ||
      retainedCursor.length !== Number(engine === 'game' && allowedRetained) ||
      retainedCursor.some(
        (mark) =>
          !cursorValid(mark, inactive[0]) || !previousPage?.ink.some((entry) => equal(entry, mark)),
      )
    )
      issue(
        'wrong-painted-confirmation-arrow',
        { id, frame: painted.id, cursors, slot: active },
        id,
      )

    const witness = {
      id,
      ids,
      scene: group.scene,
      phase: group.phase,
      slot: group.slot,
      lines: active.lines,
      frame: painted.id,
      atMs: painted.atMs,
      confirmedAtMs: page.atMs,
      consumedAtMs: release?.atMs,
      consumedOrder: release?.order,
      camera: painted.world.camera,
      ink: normalizeInk(
        painted.ink.filter((mark) => !retainedCursor.includes(mark)),
        locale,
      ),
      cast: orderedCast(painted, engine, issue),
      occlusion: occlusion(painted, resources),
    }
    previousPage = witness
    return [witness]
  })
}

function inspectClearWindows(rows, pages, keys, draws, trace, engine, issue) {
  const extensions = {
    'dlg.12547': ['select-learn-scroll', 39631],
    'dlg.12568': ['equip-iron-sword', 39853],
    'dlg.1139': [SUZHOU_ROUTE.leaveRoom.id, 3206],
    'dlg.1316': [SUZHOU_ROUTE.market.id, 3543],
    'dlg.2550': [null, 7009],
  }
  return pages
    .filter(({ id }) => Object.hasOwn(extensions, id))
    .map((page) => {
      const [nextPhase, stoppedAtIp] = extensions[page.id]
      const nextInput = nextPhase
        ? keys.find(({ phase, type }) => phase === nextPhase && type === 'keydown')
        : null
      const limit = nextInput?.atMs ?? rows.at(-1).atMs
      const consumed = trace.causes.find(({ order }) => order === page.consumedOrder)
      const sameRunner = (event) =>
        consumed &&
        event.scene === page.scene &&
        event.sceneVisit === consumed.sceneVisit &&
        event.runId === consumed.runId &&
        event.runnerId === consumed.runnerId
      const finished = trace.causes.find(
        (event) =>
          sameRunner(event) &&
          event.order > consumed.order &&
          (engine === 'game'
            ? event.phase === 'command' && event.ip === stoppedAtIp && event.command.op === 'end'
            : event.phase === 'run-ended'),
      )
      const close =
        engine === 'game'
          ? finished
          : trace.causes.find(
              (event) =>
                sameRunner(event) &&
                event.phase === 'dialogue' &&
                event.source === 'close' &&
                event.occurrence?.id === consumed.occurrence?.id &&
                event.beforeSlots?.some((slot) => equal(slot.pageTextIds, page.ids)) &&
                event.afterSlots?.length === 0 &&
                event.atMs >= page.confirmedAtMs &&
                event.atMs <= limit,
            )
      const release = trace.events.find(
        (event) =>
          event.kind === 'control' &&
          event.state === true &&
          event.scene === page.scene &&
          event.order > Math.max(close?.order, finished?.order) &&
          event.atMs <= limit,
      )
      const visibleAfter = rows.filter(
        (row) =>
          row.world?.scene === page.scene &&
          row.atMs >= close?.atMs &&
          row.atMs <= limit &&
          row.painted,
      )
      const firstClear = visibleAfter.find(
        (row) => visibleWorld(row) && draws.get(row.id)?.order > close?.order,
      )
      const leaked = visibleAfter.find(({ ink, slots }) => ink.length || slots.length)
      if (!release || !firstClear || leaked || (nextPhase && !nextInput))
        issue(
          'old-dialogue-crossed-native-clear',
          {
            id: page.id,
            consumed: consumed?.order,
            finished: finished?.order,
            close: close?.order,
            release: release?.order,
            frame: firstClear?.id,
            leaked: leaked?.id,
            limit,
          },
          page.id,
        )
      return {
        id: page.id,
        consumed: consumed?.order,
        finished: finished?.order,
        close: close?.order,
        release: release?.order,
        frame: firstClear?.id,
      }
    })
}

function nextChapterView(row, engine, issue) {
  return {
    scene: row.world.scene,
    camera: row.world.camera,
    map: row.world.map,
    ambience: row.world.ambience,
    cast: orderedCast(row, engine, issue),
    pixels: row.imageSample,
    cover: row.world.cover,
    music: row.effects.music,
  }
}

function readStartingHandoff({ report, presentation, trace }, engine, locale, issue) {
  const marker = report.markers.end
  const previous = compositeRows(presentation, engine)[marker.frameId]
  if (
    !previous ||
    previous.atMs !== marker.atMs ||
    !visibleWorld(previous) ||
    previous.ink.length ||
    previous.slots.length ||
    !bindNativeDraws([previous], trace, engine, locale, issue).has(previous.id)
  )
    return null
  return previous
}

function inspectVisits(rows, trace, nativeDraws, keys, engine, resources, issue, startingHandoff) {
  const visits = []
  const maps = new Map(staticFirstViews.map(([scene, map]) => [scene, map]))
  const firstLit = new Map()
  for (const row of rows) {
    if (row.effects.battle || row.effects.victoryReturn || row.cinematic)
      issue('unexpected-presentation-host', { frame: row.id })
    if (worldIsPainted(row) && row.imageSample.some(Boolean) && !firstLit.has(row.world.scene))
      firstLit.set(row.world.scene, row)
    if (!visibleWorld(row)) continue
    const { scene, ambience, camera, map } = row.world
    const cast = orderedCast(row, engine, issue)
    const music = assetId(row.effects.music)
    const leader = cast.find(({ id }) => id === 'party')
    if (
      !leader ||
      !equal(difference(leader.position, camera), [160, 112]) ||
      map !== maps.get(scene)
    )
      issue(
        'wrong-world-map-or-leader-offset-in-visible-frame',
        { scene, frame: row.id, map, camera, leader },
        scene,
      )
    if (ambience !== 'day' || (engine === 'reforge' && !equal(row.effects.tint, [255, 255, 255])))
      issue(
        'wrong-daylight-under-visible-scene',
        { scene, frame: row.id, ambience, tint: row.effects.tint },
        scene,
      )
    if (music !== (scene === 's021' ? 71 : 8))
      issue('wrong-music-under-visible-scene', { scene, frame: row.id, music }, scene)
    if (visits.at(-1)?.scene !== scene) {
      const entry = trace.events.findLast(
        (event) =>
          event.kind === 'scene-lifecycle' &&
          event.phase === 'ready' &&
          event.scene === scene &&
          event.atMs <= row.atMs,
      )
      const draw = nativeDraws.get(row.id)
      const earliest = firstLit.get(scene)
      const rawDraw = nativeDraws.get(earliest?.id)
      const initial = earliest && {
        frame: earliest.id,
        atMs: earliest.atMs,
        camera: earliest.world.camera,
        map: earliest.world.map,
        cast: orderedCast(earliest, engine, issue),
        occlusion: occlusion(earliest, resources),
        maxLuma: Math.max(...earliest.imageSample),
        renderId: rawDraw?.renderId,
      }
      const first = {
        frame: row.id,
        atMs: row.atMs,
        camera,
        map,
        ambience,
        music,
        cast,
        occlusion: occlusion(row, resources),
        renderId: draw?.renderId,
        initial,
      }
      const continuingRoom = startingHandoff !== undefined && visits.length === 0
      const entered = (candidate) =>
        candidate &&
        entry &&
        candidate.sceneVisit === entry.sceneVisit &&
        candidate.atMs >= entry.atMs
      const continued =
        startingHandoff &&
        draw &&
        rawDraw &&
        draw.sceneVisit === rawDraw.sceneVisit &&
        earliest.atMs > startingHandoff.atMs &&
        !earliest.ink.length &&
        !earliest.slots.length &&
        equal(
          nextChapterView(startingHandoff, engine, issue),
          nextChapterView(earliest, engine, issue),
        )
      if (continuingRoom && !continued)
        issue(
          'native-starting-room-handoff-differs',
          {
            scene,
            first,
            previousFrame: startingHandoff?.id,
            previousAtMs: startingHandoff?.atMs,
          },
          scene,
        )
      if (!continuingRoom && !entered(draw))
        issue('first-visible-frame-without-scene-entry-commit', { scene, first, entry }, scene)
      if (
        !initial ||
        !(continuingRoom ? continued : entered(rawDraw)) ||
        rows.some(
          (candidate) =>
            candidate.id >= initial.frame &&
            candidate.id < first.frame &&
            (!worldIsPainted(candidate) ||
              !candidate.imageSample.some(Boolean) ||
              candidate.world.scene !== scene ||
              candidate.world.map !== map ||
              !equal(candidate.world.camera, camera) ||
              !equal(orderedCast(candidate, engine, issue), cast) ||
              candidate.ink.length ||
              candidate.slots.length),
        )
      )
        issue(
          'incorrect-first-world-pixels-before-full-visibility',
          { scene, first, initial },
          scene,
        )
      if (row.ink.length || row.slots.length)
        issue('old-dialogue-on-scene-first-visible-frame', { scene, first, ink: row.ink }, scene)
      visits.push({ scene, first, tracks: new Map() })
    }
    const tracks = visits.at(-1).tracks
    const actors = new Map(cast.map((pose) => [pose.id, pose]))
    for (const id of new Set([...actors.keys(), ...tracks.keys()])) {
      if (!tracks.has(id)) tracks.set(id, [{ pose: null, frame: visits.at(-1).first.frame }])
      const track = tracks.get(id)
      const pose = actors.get(id) ?? null
      const first = track.length === 1 && track[0].frame === row.id
      if (!first && equal(track.at(-1).pose, pose)) continue
      const drawOrder = nativeDraws.get(row.id)?.order
      const previousInput = keys.findLast(({ order }) => order < drawOrder)
      const input = previousInput && {
        type: previousInput.type,
        key: previousInput.key,
        phase: previousInput.phase,
        order: previousInput.order,
      }
      const point = { frame: row.id, atMs: row.atMs, pose, drawOrder, input }
      if (first) track[0] = point
      else track.push(point)
    }
  }
  const actual = visits.map(({ scene, first: { map, camera, music } }) => [
    scene,
    map,
    camera,
    music,
  ])
  if (!equal(actual, staticFirstViews))
    issue('wrong-first-visible-scene-camera-or-music', { expected: staticFirstViews, actual })
  return visits.map(({ scene, first, tracks }) => ({
    scene,
    first,
    tracks: Object.fromEntries(tracks),
  }))
}

function inspectNativeCauses(trace, engine, source, keys, issue) {
  const uses = keys.filter(
    ({ type, reason }) => type === 'keydown' && /^use item /u.test(reason ?? ''),
  )
  const game = engine === 'game'
  const specifications = [
    ['bag', 's002', [39613, null], { kind: 'item-private', item: BAG, script: 'use' }],
    ['scroll', 's002', [39835, null], { kind: 'item-private', item: SCROLL, script: 'use' }],
    [
      'linger',
      's002',
      [3196, 37],
      { kind: 'entity-behavior', entity: 'e37', channel: 'trigger', behavior: 'default' },
    ],
    [
      'hall',
      's002',
      [52, 32],
      { kind: 'entity-behavior', entity: 'e32', channel: 'trigger', behavior: 'default' },
    ],
    [
      'village',
      's003',
      [1650, 44],
      { kind: 'entity-behavior', entity: 'e44', channel: 'trigger', behavior: 'default' },
    ],
    ['farewell', 's004', [3531, null], { kind: 'scene-hook', slot: 'onEnter', hook: 'legacy-002' }],
    [
      'market',
      's004',
      [1389, 95],
      { kind: 'entity-behavior', entity: 'e95', channel: 'trigger', behavior: 'legacy-001' },
    ],
    [
      'dealer',
      's005',
      [3485, 125],
      { kind: 'entity-behavior', entity: 'e125', channel: 'trigger', behavior: 'legacy-001' },
    ],
    [
      'landing',
      's021',
      [6998, null],
      { kind: 'scene-hook', slot: 'onEnter', hook: 'from-yuhang-ferry' },
    ],
  ]
  const calls = {}
  let previousOrder = -1
  for (const [id, scene, [ip, actor], author] of specifications) {
    const call = trace.causes.find(
      (event) =>
        event.order > previousOrder &&
        event.scene === scene &&
        (game
          ? event.phase === 'command' &&
            event.channel === 'trigger' &&
            event.ip === ip &&
            event.actor === actor &&
            equal(event.command, source[ip])
          : event.phase === 'run-started' &&
            Object.entries(author).every(([key, value]) => event.author?.[key] === value)),
    )
    if (!call) {
      issue('missing-native-story-caller', { id, scene, ip, author }, id)
      continue
    }
    calls[id] = call
    previousOrder = call.order
  }
  const join = keys.find(({ type, phase }) => type === 'keydown' && phase === 'talk-to-linger')
  if (
    uses.length !== 2 ||
    !(uses[0]?.order < calls.bag?.order && uses[1]?.order < calls.scroll?.order) ||
    !(join?.order < calls.linger?.order)
  )
    issue('item-or-linger-execution-detached-from-confirm-key', {
      useOrders: uses.map(({ order }) => order),
      joinOrder: join?.order,
    })
  if (calls.scroll) {
    const grants = trace.causes
      .filter(
        (event) =>
          event.runId === calls.scroll.runId &&
          event.phase === 'command' &&
          (game ? [39847, 39848].includes(event.ip) : sourceLeaf(event)?.kind === 'learnSkill'),
      )
      .map((event) => String(game ? event.command.operands[0] : sourceLeaf(event).skill))
    if (!equal([...new Set(grants)], SCROLL_SKILLS))
      issue('missing-original-scroll-skill-grants', { grants, expected: SCROLL_SKILLS })
  }
  return calls
}

// Game evaluates the 600 ms wall-clock fade before presenting a 100 ms world
// tick. The cursor can end on the first black paint or one tick later. In
// both cases the entrance runs on the next tick and lights on the tick after.
function villageGameHandoff(causes, draws, command, call, prep, black, firstLight) {
  if (!command || !call || !prep || !black || !firstLight) return null
  const route = causes.filter(
    (event) =>
      event.phase === 'command' &&
      event.channel === 'trigger' &&
      event.runId === command.runId &&
      event.order > command.order &&
      event.order < call.order,
  )
  if (route.length !== 2) return null
  const [fade, end] = route
  if (
    fade.ip !== 1651 ||
    !equal(fade.command, { op: 'raw', opcode: 0x50, operands: [0, 0, 0] }) ||
    end.ip !== 1652 ||
    end.command?.op !== 'end' ||
    fade.actor !== command.actor ||
    end.actor !== command.actor ||
    fade.tick !== command.tick ||
    call.tick !== end.tick + 1 ||
    prep.tick !== call.tick ||
    prep.sceneVisit !== call.sceneVisit ||
    !equal(prep.occurrence?.command, { op: 'raw', opcode: 9, operands: [0, 0, 0] })
  )
    return null
  const fadeTicks = end.tick - fade.tick
  const fadeMs = end.atMs - fade.atMs
  const blackLag = black.atMs - end.atMs
  const holdMs = firstLight.atMs - black.atMs
  const handoffMs = firstLight.atMs - end.atMs
  const light = draws.get(firstLight.id)
  const dark = [...draws.values()].find((draw) => draw.order > prep.order)
  if (
    !dark ||
    !light ||
    dark.sceneVisit !== call.sceneVisit ||
    light.sceneVisit !== call.sceneVisit ||
    dark.tick !== call.tick ||
    light.tick !== call.tick + 1 ||
    dark.order >= light.order ||
    !(fadeMs >= 600 && fadeMs <= 735) ||
    !(black.atMs - fade.atMs >= 580 && black.atMs - fade.atMs <= 635) ||
    !(handoffMs >= 185 && handoffMs <= 236) ||
    !(fadeTicks === 6
      ? blackLag >= 0 && blackLag <= 36
      : fadeTicks === 7 && blackLag < 0 && holdMs >= 255 && holdMs <= 370)
  )
    return null
  const ticks = causes.filter(
    (event) => event.phase === 'clock' && event.order > fade.order && event.order < light.order,
  )
  if (
    ticks.length !== fadeTicks + 3 ||
    ticks.some(
      (event, i) =>
        event.tick !== fade.tick + i ||
        event.clock?.frameId !== event.tick ||
        !Number.isFinite(event.clock.now) ||
        (i && Math.abs(event.clock.now - ticks[i - 1].clock.now - 100) > 36),
    ) ||
    !equal(ticks.at(-3).clock, end.clock) ||
    !equal(ticks.at(-2).clock, prep.clock) ||
    !equal(prep.clock, dark.causalFrame) ||
    !equal(ticks.at(-1).clock, light.causalFrame)
  )
    return null
  return {
    fade: fade.order,
    end: end.order,
    fadeTicks,
    fadeMs,
    blackLag,
    handoffMs,
    lightTick: light.tick,
  }
}

export function inspectVillageTransfer(
  rows,
  first,
  black,
  draws,
  command,
  call,
  trace,
  engine,
  issue,
) {
  const game = engine === 'game'
  const target = rows.filter((row) => row.world?.scene === 's004' && row.id >= black?.id)
  const darkFrame = (row) => row.imageSample.every((value) => value === 0)
  const firstLight = target.find((row) => !darkFrame(row))
  const fullyLit = target.find(
    (row) =>
      row.id > firstLight?.id && visibleWorld(row) && row.effects.paletteFade === (game ? null : 0),
  )
  const curtain = rows.filter((row) => row.id >= black?.id && row.id < firstLight?.id)
  const reveal = target.filter((row) => row.id >= firstLight?.id && row.id <= fullyLit?.id)
  const referenceCast = first && orderedCast(first, engine, issue)
  const firstLitCast = firstLight && orderedCast(firstLight, engine, issue)
  const max = (row) => row && Math.max(...row.imageSample)
  const levels = reveal.map(max)
  const holdMs = firstLight?.atMs - black?.atMs
  const revealMs = fullyLit?.atMs - firstLight?.atMs
  const firstLevel = max(firstLight) / max(fullyLit)
  const completedRamp =
    !game &&
    trace.causes.find(
      (e) =>
        e.phase === 'presentation-end' &&
        e.runId === command?.runId &&
        e.occurrence?.id === command?.occurrence?.id &&
        e.presentation?.value === 1 &&
        e.presentation.error === null,
    )
  const startRamp =
    completedRamp &&
    trace.causes.find(
      (e) =>
        e.phase === 'presentation-start' &&
        e.effectId === completedRamp.effectId &&
        e.runId === command?.runId &&
        e.occurrence?.id === command?.occurrence?.id,
    )
  const prep = trace.causes.find(
    (e) =>
      e.runId === call?.runId &&
      e.order > call?.order &&
      e.phase === 'wait-start' &&
      (game
        ? e.ip === 3532 && e.type === 'frames' && e.frames === 1
        : sourceLeaf(e)?.kind === 'wait' &&
          sourceLeaf(e).ms === 200 &&
          equal(e.occurrence?.path?.slice(0, 3), ['initial', 'entry', 'prepare'])),
  )
  const prepared =
    !game &&
    prep &&
    trace.causes.find(
      (e) =>
        e.phase === 'wait-end' &&
        e.runId === prep.runId &&
        e.occurrence?.id === prep.occurrence?.id &&
        e.order > prep.order,
    )
  const previousBlack = curtain.at(-1)
  const frameClock = (row) => {
    const draw = draws.get(row?.id)
    const clock = trace.causes.findLast(
      (e) => e.phase === 'clock' && e.sceneVisit === draw?.sceneVisit && e.order < draw?.order,
    )?.clock
    return clock && equal(draw.causalFrame, clock) ? clock : null
  }
  const blackClock = !game && frameClock(previousBlack)
  const lightClock = !game && frameClock(firstLight)
  const firstClockStep = lightClock?.now - blackClock?.now
  const firstOpacity = firstLight?.effects.paletteFade
  const outClockMs = startRamp && completedRamp.clock?.now - startRamp.presentation?.start
  // Browser samples can straddle the black boundary. Use the completed native fade
  // and the draw that actually produced the first nonzero target pixels.
  const holdClockMs = game ? null : lightClock?.now - completedRamp?.clock?.now
  const handoff =
    game && villageGameHandoff(trace.causes, draws, command, call, prep, black, firstLight)
  const clocks = game
    ? prep?.order < draws.get(firstLight?.id)?.order && revealMs >= 550 && revealMs <= 635
    : startRamp?.presentation?.ms === 600 &&
      startRamp.presentation.from === 0 &&
      startRamp.presentation.to === 1 &&
      outClockMs >= 600 &&
      outClockMs <= 635 &&
      startRamp.order > command?.order &&
      completedRamp.order < prep?.order &&
      prepared?.order < draws.get(previousBlack?.id)?.order &&
      prepared?.order < draws.get(firstLight?.id)?.order &&
      prepared.clock?.now >= prep.clock?.now + 200 &&
      prepared.clock?.now <= prep.clock?.now + 235 &&
      lightClock?.frameId === blackClock?.frameId + 1 &&
      firstClockStep > 0 &&
      firstClockStep <= 36 &&
      blackClock.now - prepared.clock.now >= 0 &&
      blackClock.now - prepared.clock.now <= 90 &&
      previousBlack.effects.paletteFade === 1 &&
      Math.abs((1 - firstOpacity) * 600 - firstClockStep) < 1 &&
      Math.abs(firstLevel - (1 - firstOpacity)) < 0.012 &&
      revealMs >= 545 &&
      revealMs <= 635 &&
      reveal.every(
        (row) =>
          typeof row.effects.paletteFade === 'number' &&
          Math.abs(
            row.atMs -
              firstLight.atMs -
              (firstLight.effects.paletteFade - row.effects.paletteFade) * 600,
          ) <= 45,
      )
  const proof = {
    ...(game && { handoff }),
    out: startRamp?.order,
    outCompleted: completedRamp?.order,
    outClockMs,
    prep: prep?.order,
    prepared: prepared?.order,
    black: black?.id,
    firstLight: firstLight?.id,
    firstLightLuma: max(firstLight),
    firstClockStep,
    firstVisible: first?.id,
    full: fullyLit?.id,
    holdMs,
    holdClockMs,
    revealMs,
  }
  if (
    !clocks ||
    !black ||
    !firstLight ||
    !fullyLit ||
    (game ? !handoff : !(holdClockMs >= 255 && holdClockMs <= 370)) ||
    !(firstLevel > 0) ||
    (game && firstLevel > 0.05) ||
    curtain.length < 3 ||
    curtain.some((row) => !darkFrame(row) || row.ink.length || row.slots.length) ||
    reveal.length < 18 ||
    !equal(referenceCast, firstLitCast) ||
    reveal.some(
      (row, i) =>
        !draws.has(row.id) ||
        !equal(row.world.camera, first?.world.camera) ||
        (row.id < first?.id && !equal(orderedCast(row, engine, issue), referenceCast)) ||
        row.ink.length ||
        row.slots.length ||
        (i > 0 && levels[i] + 2 < levels[i - 1]),
    )
  )
    issue('wrong-village-reveal-pixels-or-native-clocks', proof, 'village')
  return proof
}

function inspectFieldTransfers(rows, visits, calls, trace, draws, engine, issue) {
  return [
    ['hall', 's002', 's003'],
    ['village', 's003', 's004'],
    ['market', 's004', 's005'],
  ].flatMap(([id, from, to]) => {
    const owner = calls[id]
    const command =
      engine === 'game'
        ? owner
        : trace.causes.find(
            (event) =>
              event.phase === 'command' &&
              event.runId === owner?.runId &&
              sourceLeaf(event)?.kind === 'loadScene' &&
              sourceLeaf(event).scene === to,
          )
    const entering = visits.find((visit) => visit.scene === to)?.first
    const transition = rows.filter(
      ({ id: frame, atMs }) => atMs >= command?.atMs && frame < entering?.frame,
    )
    const fading = transition.find(
      ({ world, effects }) =>
        world?.scene === from &&
        (engine === 'game' ? effects.paletteFade === 'out' : effects.paletteFade > 0),
    )
    const black = transition.find((row) => row.imageSample.every((value) => value === 0))
    const wrongWorld = transition.find(
      (row) =>
        !row.darkImage &&
        (row.world?.scene !== from ||
          row.ink.length ||
          row.slots.length ||
          (row.id >= fading?.id && !equal(row.world.camera, fading.world.camera)) ||
          row.id > black?.id),
    )
    const first = rows.find(({ id: frame }) => frame === entering?.frame)
    const fadeOutMs = black?.atMs - fading?.atMs
    const fadeInterval = transition.filter(
      ({ id: frame }) => frame >= fading?.id && frame < black?.id,
    )
    const firstLightAfterBlack = first?.atMs - black?.atMs
    const village =
      id === 'village' &&
      inspectVillageTransfer(
        rows,
        first,
        black,
        draws,
        command,
        calls.farewell,
        trace,
        engine,
        issue,
      )
    if (
      !command ||
      !first ||
      !black ||
      !fading ||
      wrongWorld ||
      (!village && !(fadeOutMs >= 510 && fadeOutMs <= 660)) ||
      !(firstLightAfterBlack >= 0 && firstLightAfterBlack <= 440) ||
      fadeInterval.length < 18
    )
      issue(
        'wrong-place-or-cadence-in-field-transition',
        {
          id,
          from,
          to,
          start: fading?.id,
          black: black?.id,
          first: first?.id,
          fadeOutMs,
          firstLightAfterBlack,
          wrongWorld: wrongWorld?.id,
        },
        id,
      )
    if (!command || !first) return []
    return [
      {
        id,
        from,
        to,
        nativeOrder: command.order,
        first: first.id,
        black: black?.id,
        fadeOutMs,
        firstLightAfterBlack,
        ...(village ? { clocks: village } : {}),
      },
    ]
  })
}

const standingFrame = { down: 0, left: 3, up: 6, right: 9 }
const stride = [0, 1, 0, 2]

function inspectFieldGait(rows, draws, trace, report, keys) {
  const commits = new Map(
    trace.events
      .filter(({ kind, id }) => kind === 'actor' && id === 'party')
      .map((event) => [event.order, event]),
  )
  const actors = [...commits.values()]
  const frames = rows.filter((row) => visibleWorld(row) && draws.has(row.id))
  return report.route.legs
    .filter(({ context }) => context === 'story')
    .flatMap((leg) => {
      const keysForLeg = keys.filter(({ phase }) => phase === leg.phase)
      const steps = leg.replay.steps.map((step, i) => {
        const nextOrder = leg.replay.steps[i + 1]?.order ?? Infinity
        const row = frames.find((row) => {
          const order = draws.get(row.id).order
          return row.world.scene === leg.scene && order > step.order && order < nextOrder
        })
        const move = commits.get(step.order)
        const state =
          row &&
          actors.findLast(
            ({ order, scene }) =>
              scene === leg.scene && order > step.order && order < draws.get(row.id).order,
          )
        const leader = row?.world.cast.find(({ id }) => id === 'party')
        const ordinary =
          leader?.facing === step.key.slice(5).toLowerCase() &&
          equal(leader.position, actorPx(step.to, report.engine)) &&
          (state ?? move)?.state.walking === true &&
          !row.ink.length &&
          !row.slots.length
        return {
          order: step.order,
          key: step.key,
          frame: row?.id,
          atMs: row?.atMs,
          ordinary,
          resumed: move?.before?.walking === false,
          party: row?.world.cast
            .filter(({ id }) => id === 'party' || id === 'party-member-1')
            .map(({ id, frame, facing, position, asset, rect }) => ({
              id,
              frame,
              facing,
              position,
              asset: assetId(asset),
              size: rect.slice(2),
            })),
        }
      })
      const runs = []
      for (const step of steps) {
        if (!step.ordinary || step.resumed || !runs.at(-1)?.at(-1)?.ordinary) runs.push([])
        runs.at(-1).push(step)
      }
      const valid = new Map()
      for (const run of runs) {
        if (!run[0].ordinary) continue
        for (const id of ['party', 'party-member-1']) {
          const offsets = run.map((step) => {
            const actor = step.party?.find((actor) => actor.id === id)
            return actor?.frame - standingFrame[actor?.facing]
          })
          const admissibleStarts = run[0].resumed ? [1, 3] : [0, 1, 2, 3]
          if (
            (offsets.length < stride.length && !run[0].resumed) ||
            !admissibleStarts.some((phase) =>
              offsets.every((foot, i) => foot === stride[(phase + i) % stride.length]),
            )
          )
            continue
          for (const step of run) {
            if (!valid.has(step.order)) valid.set(step.order, [])
            valid.get(step.order).push(id)
          }
        }
      }
      return keysForLeg
        .filter(({ type }) => type === 'keydown')
        .map((down, index) => {
          const up = keysForLeg.find(
            ({ type, key, order }) => type === 'keyup' && key === down.key && order > down.order,
          )
          return {
            phase: leg.phase,
            key: down.key,
            index,
            down: down.order,
            up: up?.order,
            steps: steps
              .filter(({ order }) => order > down.order && order < up?.order)
              .map((step) => ({ ...step, gaitActors: valid.get(step.order) ?? [] })),
          }
        })
    })
}

function compareFieldGait(game, reforge) {
  const aligned = new Map()
  const receipts = []
  for (const [index, left] of game.entries()) {
    const right = reforge[index]
    if (
      !right ||
      !equal(
        [left.phase, left.key, left.index, left.steps.length],
        [right.phase, right.key, right.index, right.steps.length],
      )
    )
      continue
    for (const id of ['party', 'party-member-1']) {
      const pairings = left.steps.flatMap((step, stepIndex) => {
        const other = right.steps[stepIndex]
        const a = step.party?.find((pose) => pose.id === id)
        const b = other.party?.find((pose) => pose.id === id)
        return step.gaitActors.includes(id) && other.gaitActors.includes(id) && a && b
          ? [{ step, other, a, b }]
          : []
      })
      if (
        !pairings.length ||
        pairings.some(
          ({ a, b }) =>
            !equal(
              [a.asset, a.position, a.facing, a.size],
              [b.asset, b.position, b.facing, b.size],
            ),
        )
      )
        continue
      const changes = pairings.filter(({ a, b }) => a.frame !== b.frame)
      if (!changes.length) continue
      for (const { step, b } of changes) aligned.set(`${id}/${step.frame}`, b.frame)
      receipts.push({
        id,
        phase: left.phase,
        key: left.key,
        index: left.index,
        game: {
          down: left.down,
          up: left.up,
          frames: pairings.map(({ step, a }) => [step.frame, a.frame]),
        },
        reforge: {
          down: right.down,
          up: right.up,
          frames: pairings.map(({ other, b }) => [other.frame, b.frame]),
        },
      })
    }
  }
  return { aligned, receipts }
}

function inspectFieldIdleWindows(rows, draws, trace, keys, holds, engine) {
  const input = new Map(keys.map((key, index) => [key.order, { key, index }]))
  const leaderTimeline = trace.events.filter(({ kind, id }) => kind === 'actor' && id === 'party')
  return holds.flatMap((hold, i) => {
    const next = holds[i + 1]
    const before = hold.steps.at(-1)
    const after = next?.steps[0]
    const up = input.get(hold.up)
    const down = input.get(next?.down)
    if (
      next?.phase !== hold.phase ||
      next.key === hold.key ||
      !up ||
      !down ||
      down.index !== up.index + 1 ||
      !(down.key.atMs > up.key.atMs && down.key.atMs - up.key.atMs <= 100) ||
      !before?.ordinary ||
      !after?.ordinary ||
      !(before.atMs < up.key.atMs && after.atMs > down.key.atMs)
    )
      return []
    const start = rows.find(({ id }) => id === before.frame)
    const end = rows.find(({ id }) => id === after.frame)
    const leader = before.party?.find(({ id }) => id === 'party')
    if (!start || !end || !leader || start.world.scene !== end.world.scene) return []
    const phase = rows.filter((row) => {
      const order = draws.get(row.id)?.order
      return order > hold.up && order < next.down && row.atMs < down.key.atMs
    })
    const neutralActors = new Map()
    const actors = ({ party }) =>
      party?.map(({ id, asset, position, facing }) => [id, asset, position, facing])
    const poseUnchanged = (previous, current) =>
      previous?.id === current?.id &&
      previous.asset === assetId(current.asset) &&
      equal(previous.position, current.position) &&
      previous.facing === current.facing
    for (const row of phase) {
      if (
        !visibleWorld(row) ||
        row.world.scene !== start.world.scene ||
        !equal(row.world.camera, start.world.camera) ||
        row.ink.length ||
        row.slots.length ||
        (engine === 'game' ? row.effects.paletteFade !== null : row.effects.paletteFade !== 0)
      )
        return []
      for (const previous of before.party) {
        const actor = row.world.cast.find(({ id }) => id === previous.id)
        if (!poseUnchanged(previous, actor)) return []
        if (previous.frame === actor.frame) continue
        const draw = draws.get(row.id)
        const state = leaderTimeline.findLast(
          ({ order, scene }) => order < draw.order && scene === start.world.scene,
        )
        if (
          actor.frame !== standingFrame[actor.facing] ||
          state?.state.walking !== false ||
          state.order <= hold.up ||
          !equal(actorPx(state.state.position, engine), leader.position) ||
          !before.gaitActors.includes(actor.id) ||
          !after.gaitActors.includes(actor.id)
        )
          return []
        if (!neutralActors.has(actor.id)) neutralActors.set(actor.id, [])
        neutralActors.get(actor.id).push({ frame: row.id, draw: draw.order, state: state.order })
      }
    }
    return [
      {
        phase: hold.phase,
        index: hold.index,
        keys: [hold.key, next.key],
        actors: [actors(before), actors(after)],
        up: { order: hold.up, atMs: up.key.atMs },
        down: { order: next.down, atMs: down.key.atMs },
        before: before.frame,
        after: after.frame,
        neutralActors: Object.fromEntries(neutralActors),
      },
    ]
  })
}

function compareFieldIdleWindows(game, reforge) {
  const receipts = []
  const allowed = { game: new Set(), reforge: new Set() }
  for (const left of game) {
    const right = reforge.find(({ phase, index }) => phase === left.phase && index === left.index)
    if (
      !right ||
      !equal(left.keys, right.keys) ||
      !equal(left.actors, right.actors) ||
      (!Object.keys(left.neutralActors).length && !Object.keys(right.neutralActors).length)
    )
      continue
    for (const [engine, window] of [
      ['game', left],
      ['reforge', right],
    ])
      for (const [actor, frames] of Object.entries(window.neutralActors))
        for (const { frame } of frames) allowed[engine].add(`${actor}/${frame}`)
    receipts.push({ game: left, reforge: right })
  }
  return { allowed, receipts }
}

function inspectLeaderPreTurns(rows, draws, report, keys) {
  if (report.engine !== 'reforge') return []
  const storyDraws = rows.flatMap((row) => {
    const native = draws.get(row.id)
    const leader = row.world?.cast.find(({ id }) => id === 'party')
    return native && leader && visibleWorld(row) ? [{ row, native, leader }] : []
  })
  return report.route.legs
    .filter(({ context }) => context === 'story')
    .flatMap((leg) => {
      const subjects = storyDraws.filter(({ row }) => row.world.scene === leg.scene)
      const inputs = keys.filter(({ phase }) => phase === leg.phase)
      return inputs
        .filter(({ type }) => type === 'keydown')
        .flatMap((down) => {
          const up = inputs.find(
            ({ order, type, key }) => order > down.order && type === 'keyup' && key === down.key,
          )
          const stepIndex = leg.replay.steps.findIndex(
            ({ key, order }) => key === down.key && order > down.order && order < up?.order,
          )
          if (stepIndex < 0) return []
          const committed = leg.replay.steps[stepIndex]
          const nextOrder = leg.replay.steps[stepIndex + 1]?.order ?? Infinity
          const expectedFacing = down.key.slice(5).toLowerCase()
          const prior = subjects.findLast(({ native }) => native.order < down.order)
          const moved = subjects.find(
            ({ native }) => native.order > committed.order && native.order < nextOrder,
          )
          if (
            !prior ||
            prior.leader.facing === expectedFacing ||
            !moved ||
            moved.leader.facing !== expectedFacing ||
            !equal(prior.leader.position, actorPx(committed.from, 'reforge')) ||
            !equal(moved.leader.position, actorPx(committed.to, 'reforge')) ||
            assetId(prior.leader.asset) !== 2 ||
            assetId(moved.leader.asset) !== 2
          )
            return []
          const beforeMove = subjects.filter(
            ({ native, row }) =>
              native.order > down.order && native.order < committed.order && row.atMs >= down.atMs,
          )
          const first = beforeMove.findIndex(({ leader }) => leader.facing !== prior.leader.facing)
          if (first < 0) return []
          const turned = beforeMove.slice(first)
          const foot = turned[0].leader.frame - standingFrame[expectedFacing]
          const preceding = beforeMove[first - 1] ?? prior
          if (
            turned.some(
              ({ row, leader }) =>
                leader.facing !== expectedFacing ||
                assetId(leader.asset) !== 2 ||
                leader.frame - standingFrame[expectedFacing] !== foot ||
                foot < 0 ||
                foot > 2 ||
                !equal(leader.position, preceding.leader.position) ||
                !equal(row.world.camera, preceding.row.world.camera) ||
                row.ink.length ||
                row.slots.length,
            ) ||
            foot !== preceding.leader.frame - standingFrame[preceding.leader.facing] ||
            turned[0].row.atMs - down.atMs > 45 ||
            moved.native.atMs - down.atMs > 140 ||
            moved.leader.frame - standingFrame[expectedFacing] < 0 ||
            moved.leader.frame - standingFrame[expectedFacing] > 2
          )
            return []
          return [
            {
              scene: leg.scene,
              phase: leg.phase,
              key: down.key,
              keyOrder: down.order,
              keyAtMs: down.atMs,
              prior: {
                frame: preceding.row.id,
                drawOrder: preceding.native.order,
                pose: preceding.leader,
              },
              moved: {
                frame: moved.row.id,
                drawOrder: moved.native.order,
                pose: moved.leader,
                commitOrder: committed.order,
              },
              frames: turned.map(({ row, native }) => ({
                frame: row.id,
                drawOrder: native.order,
                atMs: row.atMs,
              })),
            },
          ]
        })
    })
}

function dealerLandingEvents(trace, report) {
  const approach = report.route.legs.find(({ phase }) => phase === SUZHOU_ROUTE.dealer.id)
  const lastStep = approach?.replay.steps.at(-1)
  const commit = trace.events.find(
    (event) =>
      event.order === lastStep?.order &&
      event.kind === 'actor' &&
      event.id === 'party' &&
      event.scene === 's005' &&
      event.source === lastStep.source &&
      equal(event.before?.position, lastStep.from) &&
      equal(event.state.position, lastStep.to),
  )
  const turn = trace.events.find(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'e125' &&
      event.scene === 's005' &&
      event.sceneVisit === commit?.sceneVisit &&
      event.order > commit?.order &&
      event.before?.facing === 'right' &&
      event.state.facing === 'down',
  )
  const held = trace.inputs.findLast(({ order, key }) => order < commit?.order && key === 'ArrowUp')
  const keydown = held?.type === 'keydown' && !held.repeat ? held : null
  return { commit, turn, keydown }
}

export function inspectDealerLanding(rows, draws, { commit, turn, keydown }, issue) {
  const landed = rows.filter(({ atMs }) => atMs >= commit?.atMs && atMs < turn?.atMs)
  const bad = landed.find((row) => {
    const draw = draws.get(row.id)
    const pose = (id) => {
      const actor = row.world?.cast.find((item) => item.id === id)
      return [actor?.position, actor?.facing, actor?.frame, assetId(actor?.asset)]
    }
    return (
      !visibleWorld(row) ||
      draw?.sceneVisit !== commit.sceneVisit ||
      !(draw?.order > commit.order && draw.order < turn.order) ||
      draw?.tick !== commit.tick ||
      row.world.scene !== 's005' ||
      !equal(row.world.camera, [960, 1120]) ||
      !equal(pose('party'), [[1120, 1232], 'up', 6, 2]) ||
      !equal(pose('party-member-1'), [[1072, 1256], 'up', 6, 3]) ||
      !equal(pose('e125'), [[1168, 1208], 'right', 3, 40]) ||
      row.slots.length !== 0 ||
      row.ink.length !== 0
    )
  })
  const receipt = {
    inputOrder: keydown?.order,
    stepOrder: commit?.order,
    sceneVisit: commit?.sceneVisit,
    stepTick: commit?.tick,
    turnTick: turn?.tick,
    turnOrder: turn?.order,
    frames: landed.map(({ id, atMs }) => ({ frame: id, atMs, drawOrder: draws.get(id)?.order })),
  }
  if (
    !keydown ||
    !landed.length ||
    bad ||
    !Number.isSafeInteger(commit?.tick) ||
    turn?.tick !== commit.tick + 1
  )
    issue('missing-or-wrong-dealer-landing-before-turn', { ...receipt, wrongFrame: bad?.id })
  return receipt
}

// Continuous stories own their page and do not re-open a formal predecessor between fragments.
export function inspectSuzhouLiveDealerLanding(report, presentation, trace) {
  const events = dealerLandingEvents(trace, report)
  const rows = compositeRows(presentation, report.engine).filter(
    ({ atMs }) => atMs >= events.commit?.atMs && atMs < events.turn?.atMs,
  )
  const findings = []
  const issue = (code, details) => findings.push({ issue: code, ...details })
  const draws = rows.length ? bindNativeDraws(rows, trace, report.engine, {}, issue) : new Map()
  const landing = inspectDealerLanding(rows, draws, events, issue)
  return { landing, findings }
}

function inspectDealerGreeting(rows, draws, trace, report, calls, issue) {
  const dealer = calls.dealer
  const events = dealerLandingEvents(trace, report)
  const landing = inspectDealerLanding(rows, draws, events, issue)
  const { commit, turn } = events
  const game = report.engine === 'game'
  if (!dealer || !commit) {
    issue('missing-native-dealer-turn-or-arrival-caller', {})
    return null
  }
  const wanted = ['dlg.1304', 'dlg.1305']
  const opening = game
    ? dealer
    : trace.causes.find(
        (event) =>
          event.runId === dealer.runId &&
          event.phase === 'command' &&
          sourceLeaf(event)?.kind === 'dialog' &&
          equal(
            sourceLeaf(event).cue.rows.map(({ text }) => text),
            wanted,
          ),
      )
  const beforeBody = rows.filter(
    (row) =>
      row.world?.scene === 's005' &&
      visibleWorld(row) &&
      row.atMs >= turn?.atMs &&
      row.atMs <= (opening?.atMs ?? -Infinity) + 270,
  )
  const hasGreetingSlot = ({ slot, ids }) => slot === 'top' && (game || equal(ids, wanted))
  const firstSlot = beforeBody.find(({ slots }) => slots.some(hasGreetingSlot))
  const firstWord = beforeBody.find(({ slots }) =>
    slots.some((slot) => hasGreetingSlot(slot) && slot.lines.some(Boolean)),
  )
  const pose = (row, id) => row.world.cast.find((actor) => actor.id === id)
  const standing = (row) => {
    const npc = pose(row, 'e125')
    const party = pose(row, 'party')
    return (
      equal(
        [npc?.position, npc?.facing, npc?.frame, assetId(npc?.asset)],
        [[1168, 1208], 'down', 0, 40],
      ) &&
      equal([party?.position, party?.facing, party?.frame], [[1120, 1232], 'up', 6]) &&
      equal(row.world.camera, [960, 1120])
    )
  }
  const clearedFrames = beforeBody.filter(({ id }) => id < (firstSlot?.id ?? Infinity))
  const firstTurn = clearedFrames[0]
  const wrongFrame = clearedFrames.find(
    (row) => !standing(row) || row.ink.length || row.slots.length,
  )
  const waitStart =
    !game &&
    trace.causes.find(
      (event) =>
        event.runId === dealer.runId &&
        event.phase === 'wait-start' &&
        event.order > turn?.order &&
        event.order < opening?.order &&
        sourceLeaf(event)?.kind === 'wait' &&
        sourceLeaf(event).ms === 100,
    )
  const waitEnd =
    waitStart &&
    trace.causes.find(
      (event) =>
        event.runId === dealer.runId &&
        event.phase === 'wait-end' &&
        event.occurrence?.id === waitStart.occurrence.id &&
        event.order < opening?.order,
    )
  const frameDelay = firstSlot?.atMs - firstTurn?.atMs
  const cueDelay = opening?.atMs - turn?.atMs
  const firstGlyphDelay = firstWord?.atMs - firstSlot?.atMs
  const transition = {
    landing,
    turnedAtOrder: turn?.order,
    blankFrame: firstTurn?.id,
    blankDrawOrder: draws.get(firstTurn?.id)?.order,
    firstSlot: firstSlot?.id,
    firstWord: firstWord?.id,
    opener: opening?.order,
    wait: waitStart
      ? { start: waitStart.order, end: waitEnd?.order, duration: waitEnd?.atMs - waitStart.atMs }
      : null,
    frameDelay,
    cueDelay,
    firstGlyphDelay,
  }
  if (
    !firstTurn ||
    !firstSlot ||
    !firstWord ||
    wrongFrame ||
    !standing(firstSlot) ||
    !standing(firstWord) ||
    !(draws.get(firstTurn.id)?.order > turn?.order) ||
    !(cueDelay >= 72 && cueDelay <= 145 && frameDelay >= 65 && frameDelay <= 150) ||
    (game
      ? !(firstGlyphDelay >= 65 && firstGlyphDelay <= 145)
      : !waitEnd ||
        !(transition.wait.duration >= 70 && transition.wait.duration <= 145) ||
        !(firstGlyphDelay >= 0 && firstGlyphDelay <= 75))
  )
    issue('dealer-did-not-turn-on-a-clean-frame-before-his-first-line', {
      ...transition,
      wrongFrame: wrongFrame?.id,
    })
  return transition
}

function inspectDealerClears(rows, trace, pages, calls, engine, issue) {
  return [
    ['dlg.1304', 'dlg.1307', 3487],
    ['dlg.1307', 'dlg.1310', 3492],
  ].map(([before, after, ip]) => {
    const previous = pages.find(({ id }) => id === before)
    const next = pages.find(({ id }) => id === after)
    const native = trace.causes.filter(
      (event) =>
        event.runId === calls.dealer?.runId &&
        event.atMs >= previous?.consumedAtMs &&
        event.atMs < next?.atMs,
    )
    const game = engine === 'game'
    const clear = native.find(
      (event) =>
        event.phase === 'command' &&
        (game ? event.ip === ip : sourceLeaf(event)?.kind === 'clearDialog'),
    )
    const opening = native.find(
      (event) =>
        event.phase === 'command' &&
        event.order > clear?.order &&
        (game
          ? event.ip === ip + 1
          : sourceLeaf(event)?.kind === 'dialog' &&
            equal(
              sourceLeaf(event).cue.rows.map(({ text }) => text),
              next?.ids,
            )),
    )
    const afterClear = rows.filter(
      (row) =>
        row.atMs >= clear?.atMs &&
        row.atMs < next?.atMs &&
        row.world?.scene === 's005' &&
        visibleWorld(row),
    )
    const firstNew = afterClear.find(({ slots }) =>
      slots.some((slot) => slot.slot === next?.slot && (game || equal(slot.ids, next.ids))),
    )
    const cleared = afterClear.filter(({ id }) => id < firstNew?.id)
    const badFrame = cleared.find(
      (row) => row.ink.length || row.slots.length || !equal(row.world.camera, [960, 1120]),
    )
    const wait =
      !game &&
      native.find(
        (event) =>
          event.phase === 'wait-start' &&
          event.order > clear?.order &&
          event.order < opening?.order &&
          sourceLeaf(event)?.kind === 'wait' &&
          sourceLeaf(event).ms === 100,
      )
    const completed =
      wait &&
      native.find(
        (event) =>
          event.phase === 'wait-end' &&
          event.order < opening?.order &&
          event.occurrence?.id === wait.occurrence.id,
      )
    const receipt = {
      before,
      after,
      clearOrder: clear?.order,
      firstBlank: cleared[0]?.id,
      firstNew: firstNew?.id,
      cueOrder: opening?.order,
      waitOrder: wait?.order,
      completionOrder: completed?.order,
      blankMs: firstNew?.atMs - cleared[0]?.atMs,
      commandMs: opening?.atMs - clear?.atMs,
    }
    if (
      !cleared.length ||
      badFrame ||
      !clear ||
      !opening ||
      !(receipt.blankMs >= 65 && receipt.blankMs <= 145) ||
      !(receipt.commandMs >= 70 && receipt.commandMs <= 145) ||
      (!game && !completed)
    )
      issue(
        'dealer-dialogue-groups-lost-the-native-clear-beat',
        { ...receipt, badFrame: badFrame?.id },
        before,
      )
    return receipt
  })
}

function inspectFarewell(rows, pages, calls, trace, engine, source, firstLight, issue) {
  const page = pages.find(({ id }) => id === 'dlg.1316')
  if (!calls.farewell || !page) {
    issue('missing-village-farewell-presentation', {})
    return []
  }
  const call = calls.farewell
  const route = source.slice(3531, 3539).filter(({ opcode }) => opcode === 0x6e)
  assert.equal(route.length, 4)
  const signed = (value) => (value > 32767 ? value - 65536 : value)
  let position = worldPx([95, 17])
  const expected = route.map(({ operands }) => {
    position = position.map((value, axis) => value + signed(operands[axis]))
    return position
  })
  const native = trace.events.filter(
    (event) =>
      event.kind === 'actor' &&
      event.scene === 's004' &&
      event.id === 'party' &&
      event.order > call.order &&
      event.atMs < page.atMs &&
      event.source === (engine === 'game' ? 'commit:applyRawOpcode' : 'commit:nudgeParty'),
  )
  const draws = rows.filter(
    (row) => row.world?.scene === 's004' && visibleWorld(row) && row.id <= page.frame,
  )
  const seen = draws.flatMap((row, index) => {
    const pose = (frame) => frame?.world.cast.find(({ id }) => id === 'party')
    const leader = pose(row)
    const follower = row.world.cast.find(({ id }) => id === 'party-member-1')
    return leader && !equal(leader.position, pose(draws[index - 1])?.position)
      ? [
          {
            frame: row.id,
            atMs: row.atMs,
            position: leader.position,
            poses: [leader, follower].map(
              (actor) => actor && [actor.position, actor.facing, actor.frame],
            ),
            ink: row.ink.length,
          },
        ]
      : []
  })
  const elapsed = native.slice(1).map(({ atMs }, index) => atMs - native[index].atMs)
  const visiblePause = seen[1]?.atMs - rows.find(({ id }) => id === firstLight)?.atMs
  const waitEnd = trace.causes.findLast(
    (event) =>
      event.phase === 'wait-end' &&
      event.runId === call.runId &&
      event.order > native[0]?.order &&
      event.order < native[1]?.order &&
      (engine === 'game' ? event.ip === 3532 : sourceLeaf(event)?.ms === 100),
  )
  const waitStart = trace.causes.find(
    (event) =>
      event.phase === 'wait-start' &&
      event.runId === call.runId &&
      event.waitId === waitEnd?.waitId &&
      event.order < waitEnd?.order,
  )
  const waitMs = waitEnd?.clock?.now - waitStart?.clock?.now
  if (
    !equal(
      seen.map(({ position }) => position),
      expected,
    ) ||
    !equal(
      native.map(({ state }) => actorPx(state.position, engine)),
      expected,
    ) ||
    seen.some(({ ink, poses }) => ink || poses.some((pose) => pose?.[1] !== 'down')) ||
    !(visiblePause >= 650 && visiblePause <= 750) ||
    !(engine === 'game' ? waitMs >= 730 && waitMs <= 900 : waitMs >= 95 && waitMs <= 140) ||
    elapsed.slice(1).some((beat) => beat < 70 || beat > 135)
  )
    issue('wrong-visible-village-farewell-entry-and-steps', {
      expected,
      seen,
      native: native.map(({ order }) => order),
      elapsed,
      visiblePause,
      waitMs,
    })
  return seen
}

function inspectAmbientBoat(
  rows,
  draws,
  trace,
  predecessor,
  engine,
  contract,
  issue,
  precedingTraces,
) {
  const { source, harbor, sprites } = contract
  const object = harbor.entities.find(({ id }) => id === 'e116')
  const binding = object.pages.find(({ id }) => id === object.initialPage).animation
  const { steps, loopFrom } = sprites.find(({ id }) => id === binding.sprite).poses[binding.action]
  assert(binding.loop && loopFrom === 0)
  const [x, y] = worldPx([object.pos.col, object.pos.row])
  const evidence = rows.flatMap((row) => {
    const actor = row.world?.cast.find(({ id }) => id === 'e116')
    return visibleWorld(row) && row.world.scene === 's005' && actor
      ? [{ row, actor, order: draws.get(row.id)?.order }]
      : []
  })
  const frames = []
  let passed =
    evidence.length > 0 &&
    evidence.every(
      ({ actor, order }) =>
        Number.isInteger(order) &&
        equal([assetId(actor.asset), actor.position, actor.facing], [196, [x, y], 'down']),
    )
  let origin
  let handoff
  let frameAt
  if (engine === 'game') {
    origin = predecessor.gs.allEventObjects.find(({ id }) => id === 116)
    const ticks = trace.causes.filter(
      (event) => event.scene === 's005' && event.actor === 116 && event.phase === 'auto-step',
    )
    const native = trace.events.filter(
      (event) => event.scene === 's005' && event.id === 'e116' && event.kind === 'actor',
    )
    const changes = native.filter(
      ({ state }, index) => !index || state.frame !== native[index - 1].state.frame,
    )
    const commands = source.slice(36140, 36145)
    assert.deepEqual(
      commands.map(({ opcode, operands }) => [opcode, operands[0]]),
      [
        [9, 6],
        [9, 6],
        [20, 1],
        [9, 9],
        [20, 0],
      ],
    )
    const expectedTicks = { 0: 14, 1: 10 }
    passed &&=
      !!origin &&
      ticks.length > 24 &&
      changes.length >= 3 &&
      equal(
        [ticks[0].before.ip, ticks[0].before.idle, ticks[0].before.frame],
        [origin.autoCursor.ip, origin.autoCursor.idleFrameCount, origin.scriptedFrame],
      ) &&
      changes.slice(2).every((event, index) => {
        const prior = changes[index + 1]
        return (
          [0, 1].includes(event.state.frame) &&
          event.state.frame !== prior.state.frame &&
          ticks.filter(({ order }) => order >= prior.order && order < event.order).length ===
            expectedTicks[prior.state.frame]
        )
      })
    frameAt = (order) => native.findLast((event) => event.order < order)?.state.frame
  } else {
    const track = trace.causes.findLast(
      (event) =>
        event.phase === 'action-track' &&
        event.origin?.kind === 'restored' &&
        event.origin.entity === 'e116' &&
        event.origin.preparation?.scene === 's005' &&
        event.atMs <= evidence[0]?.row.atMs,
    )
    if (precedingTraces) {
      handoff = readCarriedActionBase(precedingTraces, trace, track)
      origin = handoff?.base
    } else
      origin = predecessor.sceneRuntime?.s005?.actions.find(({ entity }) => entity === 'e116')?.base
    const native = trace.causes.filter(
      ({ phase, trackId }) => phase.startsWith('action-') && track && trackId === track.trackId,
    )
    const ends = [0]
    for (const step of steps) ends.push(ends.at(-1) + step.durationMs)
    const clock = (state) => ends[state.stepIndex] + state.elapsedInStepMs
    const starts = new Map(
      native
        .filter(({ phase }) => phase === 'action-advance-start')
        .map((event) => [event.advanceId, event]),
    )
    const completions = native.filter(({ phase }) => phase === 'action-advance-end')
    const byFrame = new Map(completions.map((event) => [event.clock.frameId, event]))
    const gates = native.filter(({ phase }) => phase === 'action-gate')
    const previousGates = new Map(gates.map((event) => [event.clock.frameId, event]))
    passed &&=
      !!origin &&
      !!track &&
      equal(track.origin.input, origin) &&
      equal(track.definition.steps, steps) &&
      completions.length === starts.size &&
      completions.length > 40 &&
      gates.length > 40 &&
      gates.every(({ paused, clock }) => paused !== byFrame.has(clock.frameId)) &&
      completions.every((end, index) => {
        const start = starts.get(end.advanceId)
        const gate = previousGates.get(end.clock.frameId)
        const prior = completions[index - 1]?.state ?? track.state
        const elapsed = (clock(prior) + end.dtMs) % ends.at(-1)
        return (
          start &&
          gate &&
          !gate.paused &&
          gate.order < start.order &&
          start.order < end.order &&
          equal(start.state, prior) &&
          start.dtMs === end.dtMs &&
          end.dtMs === gate.dtMs &&
          end.failed === false &&
          Math.abs(clock(end.state) - elapsed) < 0.0001
        )
      })
    frameAt = (order) =>
      steps[
        (completions.findLast((event) => event.order < order)?.state ?? track?.state)?.stepIndex
      ]?.frame
  }
  for (const { row, actor, order } of evidence) {
    const expected = frameAt(order)
    if (actor.frame !== expected) passed = false
    if (frames.at(-1)?.frame !== actor.frame)
      frames.push({ canvas: row.id, frame: actor.frame, expected, drawOrder: order })
  }
  if (!passed)
    issue('ambient-boat-cycle-not-proved-from-its-original-clock-and-draw', { origin, frames })
  return { passed, origin, frames, ...(handoff && { handoff }) }
}

function boatPixels([col, row, half]) {
  return [col * 32 + half * 16, row * 16 + half * 8]
}

function measureSuzhouFrameDelivery(trace, draws, from, to) {
  const first = draws.get(from.frame)
  const last = draws.get(to.frame)
  assert(
    from.atMs >= first?.atMs &&
      from.atMs - first.atMs <= 35 &&
      to.atMs >= last?.atMs &&
      to.atMs - last.atMs <= 35,
    'Suzhou composite is detached from its actual native draw',
  )
  return verifyReforgeWorldPaintInterval(trace, first, last)
}

export function inspectPaintedSuzhouRide(rows, draws, source, issue, reforgeTrace) {
  const berth = boatPixels(source[3501].operands)
  const goal = boatPixels(source[3510].operands)
  assert.equal(source[3510].opcode, 0x3f)
  const sourceSteps = (berth[0] - goal[0]) / 4
  const expected = Array.from({ length: sourceSteps }, (_, index) => [
    berth[0] - index * 4,
    berth[1] - index * 2,
  ])
  assert.deepEqual(
    expected.at(-1).map((value, index) => value - [4, 2][index]),
    goal,
  )
  const deck = rows.filter(
    (row) =>
      visibleWorld(row) &&
      row.world.scene === 's005' &&
      row.world.cast.some(({ id, asset }) => id === 'party' && assetId(asset) === 232),
  )
  const poseFor = (row, id) => row.world.cast.find((actor) => actor.id === id)
  const beats = deck.filter(
    (row, index) =>
      !index ||
      !equal(poseFor(row, 'party')?.position, poseFor(deck[index - 1], 'party')?.position),
  )
  const points = beats.map((row) => ({
    frame: row.id,
    atMs: row.atMs,
    position: poseFor(row, 'party')?.position,
    renderId: draws.get(row.id)?.renderId,
    order: draws.get(row.id)?.order,
  }))
  if (
    !equal(
      points.map(({ position }) => position),
      expected,
    ) ||
    points.some(({ renderId }) => !Number.isInteger(renderId))
  )
    issue('missing-or-wrong-painted-suzhou-boat-steps', { expected, actual: points })
  const wrongPose = deck.find((row) => {
    const party = poseFor(row, 'party')
    const boat = poseFor(row, 'e126')
    return (
      !boat ||
      assetId(boat.asset) !== 231 ||
      boat.facing !== 'down' ||
      boat.frame !== 0 ||
      !equal(difference(party.position, boat.position), [0, 0]) ||
      party.frame !== 0 ||
      party.facing !== (equal(party.position, berth) ? 'down' : 'left') ||
      !equal(difference(party.position, row.world.camera), [160, 112]) ||
      row.world.cast.some(({ id }) => id === 'party-member-1' || id === 'e125') ||
      row.ink.length ||
      row.slots.length
    )
  })
  if (wrongPose)
    issue('wrong-painted-suzhou-boat-seat-or-world', {
      frame: wrongPose.id,
      cast: wrongPose.world.cast,
      camera: wrongPose.world.camera,
      ink: wrongPose.ink,
    })
  const cadence = points.slice(2).map((point, index) => {
    const previous = points[index + 1]
    const wallMs = point.atMs - previous.atMs
    if (!reforgeTrace || (wallMs >= 65 && wallMs <= 135)) return { elapsed: wallMs, wallMs }
    try {
      const first = draws.get(previous.frame)
      const last = draws.get(point.frame)
      assert.equal(
        last?.tick,
        first?.tick + 1,
        'ship movement did not occur on consecutive world beats',
      )
      const move = reforgeTrace.events.find(
        (event) =>
          event.kind === 'actor' &&
          event.id === 'e126' &&
          event.source === 'commit:meta.entity.pos' &&
          event.scene === last?.scene &&
          event.sceneVisit === last.sceneVisit &&
          event.tick === last.tick &&
          event.order > first.order &&
          event.order < last.order &&
          equal(actorPx(event.before.position, 'reforge'), previous.position) &&
          equal(actorPx(event.state.position, 'reforge'), point.position),
      )
      assert(
        move && reforgeTrace.worldRenders.find(({ order }) => order > move.order) === last,
        'native ship motion missed its first available paint',
      )
      const delivery = measureSuzhouFrameDelivery(reforgeTrace, draws, previous, point)
      return { elapsed: delivery.activeMs, wallMs, move: move.order, delivery }
    } catch (error) {
      return { elapsed: wallMs, wallMs, timingError: error.message }
    }
  })
  const worst = cadence.findIndex(({ elapsed }) => elapsed < 65 || elapsed > 135)
  if (
    cadence.length !== sourceSteps - 2 ||
    worst >= 0 ||
    Math.abs((points.at(-1)?.atMs ?? 0) - (points[1]?.atMs ?? 0) - 100 * (sourceSteps - 2)) > 150
  )
    issue('wrong-painted-suzhou-boat-cadence', {
      frame: points[worst + 2]?.frame,
      elapsed: cadence[worst]?.elapsed,
      timing: cadence[worst],
      clocks: points.map(({ atMs }) => atMs),
    })
  const adjustedPaints = cadence.flatMap((beat, index) =>
    beat.delivery ? [{ frame: points[index + 2].frame, ...beat }] : [],
  )
  return { berth, goal, points, adjustedPaints }
}

function inspectBoatNative(rows, draws, trace, calls, keys, engine, source, issue) {
  const vessel = inspectPaintedSuzhouRide(
    rows,
    draws,
    source,
    issue,
    engine === 'reforge' ? trace : undefined,
  )
  if (!calls.dealer || !calls.landing) return vessel
  const { dealer, landing } = calls
  const native = trace.causes.filter(({ order }) => order > dealer.order && order < landing.order)
  const game = engine === 'game'
  const rideOwner = native.find(
    (event) =>
      event.phase === 'run-started' &&
      event.parentRunId === dealer.runId &&
      event.author?.kind === 'entity-behavior' &&
      event.author.entity === 'e126' &&
      event.author.channel === 'trigger' &&
      event.self?.entity === 'e126',
  )
  const ride = native.find(
    (event) =>
      event.phase === 'command' &&
      (game
        ? event.ip === 3510 && event.actor === 126 && equal(event.command, source[3510])
        : event.runId === rideOwner?.runId &&
          sourceLeaf(event)?.kind === 'ride' &&
          equal(sourceLeaf(event).target, { scene: 's005', entity: 'e126' }) &&
          equal(
            [sourceLeaf(event).to.col, sourceLeaf(event).to.row, sourceLeaf(event).to.height],
            [...continuousGrid(vessel.points.at(-1)?.position ?? vessel.goal, 'game'), 0],
          )),
  )
  const depart = native.find(
    (event) =>
      event.phase === 'command' &&
      (game
        ? event.ip === 3514 && event.actor === 126 && equal(event.command, source[3514])
        : event.runId === dealer.runId &&
          sourceLeaf(event)?.kind === 'loadScene' &&
          sourceLeaf(event).scene === 's021'),
  )
  const out = game
    ? depart
    : native.find(
        (event) =>
          event.phase === 'command' &&
          event.runId === rideOwner?.runId &&
          sourceLeaf(event)?.kind === 'fade' &&
          sourceLeaf(event).dir === 'out' &&
          sourceLeaf(event).ms === 600,
      )
  const board = native.find((event) =>
    game
      ? event.phase === 'command' && event.ip === 3509 && event.actor === 126
      : event.phase === 'motion-slot-registered' &&
        event.occurrence?.id === ride?.occurrence.id &&
        event.runId === ride?.runId,
  )
  const lastKey = keys.findLast(
    ({ key, type, phase, order }) =>
      key === 'Enter' &&
      type === 'keydown' &&
      phase === 'sail-to-suzhou' &&
      order < (ride?.order ?? Infinity),
  )
  const terminal = ['party', 'e126'].map((id) =>
    trace.events.find(
      (event) =>
        event.kind === 'actor' &&
        event.id === id &&
        event.scene === 's005' &&
        event.order > ride?.order &&
        event.order < depart?.order &&
        equal(actorPx(event.state.position, engine), vessel.goal),
    ),
  )
  const closeOut = rows.findLast((row) => row.atMs <= terminal[0]?.atMs)
  const nativeWindow = game
    ? [
        native.filter(({ phase, ip, actor }) => phase === 'command' && ip === 3510 && actor === 126)
          .length === 72,
        board?.order < ride?.order,
        native.some(
          ({ phase, ip, order }) => phase === 'command' && ip === 3508 && order < board?.order,
        ),
      ]
    : [
        board?.order > ride?.order,
        native.some(
          ({ phase, runId, slotId, order, outcome }) =>
            phase === 'motion-slot-settled' &&
            runId === ride?.runId &&
            slotId === board?.slotId &&
            order < depart?.order &&
            outcome !== 'droppedByAuthority',
        ),
        !!closeOut?.darkImage &&
          terminal[0]?.source === 'commit:nudgeParty' &&
          terminal[1]?.source === 'commit:e.pos',
      ]
  if (
    !(lastKey?.order < ride?.order && ride.order < depart?.order && depart.order < landing.order) ||
    !nativeWindow.every(Boolean) ||
    terminal.some((event) => !event) ||
    keys.some(
      ({ type, order }) => type === 'keydown' && order > lastKey?.order && order < landing.order,
    )
  )
    issue('boat-not-bound-to-native-mount-settlement-and-arrival', {
      ride: ride?.order,
      board: board?.order,
      depart: depart?.order,
      landing: landing.order,
      lastKey: lastKey?.order,
      terminal: terminal.map((item) => item?.order),
      nativeWindow,
    })
  return {
    ...vessel,
    rideOrder: ride?.order,
    arrivalOrder: landing.order,
    terminalOrders: terminal.map((item) => item?.order),
    boardingHoldMs: vessel.points[1]?.atMs - vessel.points[0]?.atMs,
    arrivalTransition: inspectArrivalFade(rows, trace, landing, out, depart, vessel, engine, issue),
  }
}

function inspectCoveredSuzhouLoad(trace, load, black, ready) {
  if (!(load?.atMs >= black.atMs && load.order < ready.order)) return null
  const causes = trace.causes.filter(
    (event) =>
      event.order >= load.order &&
      event.order < ready.order &&
      event.runId === load.runId &&
      event.occurrence?.id === load.occurrence.id,
  )
  const { completed, pending } = verifyStoryWorkIO({ causes })
  if (completed.length !== 1 || pending.length) return null
  const [io] = completed
  const start = causes.find(({ order }) => order === io.start)
  const end = causes.find(({ order }) => order === io.end)
  const readyProjection = trace.causes.find(
    (event) =>
      event.phase === 'runtime-projection-start' &&
      event.scene === 's021' &&
      event.sceneVisit === ready.sceneVisit &&
      event.order > end.order &&
      event.order < ready.order,
  )
  const nextClock = trace.causes.find((event) => event.phase === 'clock' && event.order > end.order)
  if (
    !readyProjection ||
    ![end.clock?.frameId, nextClock?.clock.frameId].includes(readyProjection.clock?.frameId) ||
    !(start.atMs >= black.atMs && end.atMs <= ready.atMs && end.atMs >= start.atMs)
  )
    return null
  const duration = end.atMs - start.atMs
  return {
    start: io.start,
    end: io.end,
    projection: readyProjection.order,
    duration,
    remaining: ready.atMs - black.atMs - duration,
  }
}

function inspectArrivalFade(rows, trace, landing, outgoing, load, vessel, engine, issue) {
  const last = rows.find(({ id }) => id === vessel.points.at(-1)?.frame)
  const black = rows.find(
    (row) => row.atMs >= outgoing?.atMs && row.imageSample.every((value) => value === 0),
  )
  const arrival = rows.find((row) => row.world?.scene === 's021' && visibleWorld(row))
  const ready = trace.events.find(
    ({ kind, phase, scene, atMs }) =>
      kind === 'scene-lifecycle' && phase === 'ready' && scene === 's021' && atMs >= outgoing?.atMs,
  )
  const prepared =
    engine === 'game'
      ? trace.causes.find(
          ({ phase, ip, runId }) => phase === 'command' && ip === 7004 && runId === landing.runId,
        )
      : trace.causes.findLast(
          (event) =>
            event.runId === landing.runId &&
            event.phase === 'leaf-completed' &&
            event.occurrence?.path?.[1] === 'entry' &&
            event.occurrence.path[2] === 'prepare',
        )
  if (!last || !outgoing || !black || !arrival || !ready || !prepared) {
    issue('missing-suzhou-arrival-transition-witness', {
      last: last?.id,
      outgoing: outgoing?.order,
      black: black?.id,
      arrival: arrival?.id,
      ready: ready?.order,
      prepared: prepared?.order,
    })
    return null
  }
  const prepareIO = trace.causes
    .filter(
      (event) =>
        event.runId === landing.runId &&
        event.phase === 'work-io-start' &&
        event.order < prepared.order,
    )
    .flatMap((start) => {
      const end = trace.causes.find(
        (event) =>
          event.runId === landing.runId &&
          event.phase === 'work-io-end' &&
          event.occurrence?.id === start.occurrence?.id &&
          event.order > start.order &&
          event.order < prepared.order,
      )
      return end
        ? [
            {
              start: start.order,
              end: end.order,
              command: sourceLeaf(start)?.kind,
              duration: end.atMs - start.atMs,
            },
          ]
        : []
    })
  const between = (a, b) => rows.filter(({ id }) => id >= a.id && id < b.id)
  const faded = between(last, black).filter(({ atMs }) => atMs >= outgoing.atMs)
  const brightness = (row) => row.imageSample.reduce((total, value) => total + value, 0)
  const sourceBrightness = brightness(last)
  const levels = faded.map((row) => brightness(row) / sourceBrightness)
  const badSourceFrame = faded.find(
    (row) =>
      !row.darkImage &&
      (!equal(row.world?.camera, last.world.camera) ||
        row.world?.scene !== 's005' ||
        !equal(row.world.cast, last.world.cast) ||
        row.ink.length ||
        row.slots.length),
  )
  const full = rows.find(
    ({ id, world, effects }) =>
      id > arrival.id &&
      world?.scene === 's021' &&
      (engine === 'game' ? effects.paletteFade === null : effects.paletteFade === 0),
  )
  const badTarget =
    full &&
    between(arrival, full).find(
      (row) =>
        !row.darkImage &&
        (!equal(row.world?.camera, arrival.world.camera) ||
          row.world?.scene !== 's021' ||
          !equal(row.world.cast, arrival.world.cast) ||
          row.ink.length ||
          row.slots.length),
    )
  const wrongBlack = between(black, arrival).find(({ darkImage }) => !darkImage)
  let coveredLoad
  if (engine === 'reforge') {
    try {
      coveredLoad = inspectCoveredSuzhouLoad(trace, load, black, ready)
    } catch (error) {
      issue('unbound-native-suzhou-load-io', { reason: error.message })
    }
  }
  const arrivalTransition = {
    coveredLoad,
    lastDeck: last.id,
    firstOutgoing: faded[0]?.id,
    black: black.id,
    firstLit: arrival.id,
    fullLight: full?.id,
    outgoingOrder: outgoing.order,
    sceneReady: ready.order,
    prepared: prepared.order,
    moveToFade: outgoing.atMs - last.atMs,
    fadeToBlack: black.atMs - outgoing.atMs,
    blackToSceneReady: ready.atMs - black.atMs,
    sceneReadyToPrepare: prepared.atMs - ready.atMs,
    prepareToLight: arrival.atMs - prepared.atMs,
    prepareToFullLight: full?.atMs - prepared.atMs,
    prepareIO,
  }
  const inWindow = (duration, min, max) => duration >= min && duration <= max
  // Scripted world beats are 100ms. The original 600ms palette operations are sampled
  // on the presentation clock and may complete on the next world beat. Work accepted by
  // the target's actual prepare callback (for example music loading) is timed separately.
  const activePrepareMs =
    arrivalTransition.sceneReadyToPrepare -
    prepareIO.reduce((total, { duration }) => total + duration, 0)
  if (
    !inWindow(arrivalTransition.moveToFade, 45, 145) ||
    !inWindow(arrivalTransition.fadeToBlack, 515, 660) ||
    !inWindow(arrivalTransition.blackToSceneReady, 0, 200) ||
    !inWindow(activePrepareMs, 0, 140) ||
    !inWindow(arrivalTransition.prepareToLight, 0, 100) ||
    !inWindow(arrivalTransition.prepareToFullLight, 540, 735) ||
    !levels.some((amount) => amount > 0.6 && amount < 0.8) ||
    !levels.some((amount) => amount > 0.2 && amount < 0.4) ||
    levels.some((amount, index) => amount > (levels[index - 1] ?? 1) + 0.06) ||
    wrongBlack ||
    badSourceFrame ||
    badTarget
  )
    issue('incorrect-source-darkening-or-suzhou-reveal', {
      ...arrivalTransition,
      activePrepareMs,
      wrongBlack: wrongBlack?.id,
      badSourceFrame: badSourceFrame?.id,
      badTarget: badTarget?.id,
    })
  return arrivalTransition
}

function inspectBoardingFade(rows, pages, boat, locale, issue) {
  const prior = pages.find(({ id }) => id === 'dlg.1313')
  const before = rows.find(({ id }) => id === prior?.frame)
  const deck = rows.find(({ id }) => id === boat.points[0]?.frame)
  if (!before?.backdropSample || !deck) {
    issue('missing-boarding-fade-anchors', { before: before?.id, deck: deck?.id })
    return null
  }
  const middle = rows.filter(
    ({ id, atMs }) => id > before.id && id < deck.id && atMs >= prior.consumedAtMs,
  )
  const outgoing = middle.filter(({ effects, darkImage }) => effects.held && !darkImage)
  const partialToBlack = rows.find(
    ({ id, darkImage }) => id > (outgoing[0]?.id ?? Infinity) && id < deck.id && darkImage,
  )
  const heldInk = normalizeInk(
    before.ink.filter(([kind]) => kind !== 'cursor'),
    locale,
  )
  const occluded = outgoing.find(
    (row) =>
      !equal(row.world?.camera, before.world.camera) ||
      !equal(
        normalizeInk(
          row.ink.filter(([kind]) => kind !== 'cursor'),
          locale,
        ),
        heldInk,
      ),
  )
  const changedPixels = []
  const unchangedPixels = []
  for (let index = 0; index < before.imageSample.length; index++) {
    if (before.imageSample[index] - before.backdropSample[index] > 18) changedPixels.push(index)
    else if (
      before.imageSample[index] === before.backdropSample[index] &&
      before.imageSample[index] > 18
    )
      unchangedPixels.push(index)
  }
  const brightness = (sample, indices) => indices.reduce((total, index) => total + sample[index], 0)
  const foreground = brightness(before.imageSample, changedPixels)
  const background = brightness(before.imageSample, unchangedPixels)
  const progress = outgoing.map((row) => ({
    frame: row.id,
    ink: brightness(row.imageSample, changedPixels) / foreground,
    world: brightness(row.imageSample, unchangedPixels) / background,
  }))
  const mismatch = progress.find(
    (sample) =>
      !Number.isFinite(sample.ink) ||
      !Number.isFinite(sample.world) ||
      Math.abs(sample.ink - sample.world) > 0.13,
  )
  const duration = (partialToBlack?.atMs ?? 0) - (outgoing[0]?.atMs ?? 0)
  const wrongReveal = middle.find(
    (row) =>
      visibleWorld(row) &&
      (row.ink.length || row.slots.length || !equal(row.world.camera, deck.world.camera)),
  )
  if (
    outgoing.length < 18 ||
    duration < 475 ||
    duration > 650 ||
    !partialToBlack ||
    occluded ||
    mismatch ||
    wrongReveal ||
    !progress.some(({ ink, world }) => ink < 0.6 && ink > 0.3 && world < 0.6 && world > 0.3)
  )
    issue('dialogue-and-pier-did-not-fade-together-before-boarding', {
      first: outgoing[0]?.id,
      black: partialToBlack?.id,
      duration,
      wrongHold: occluded?.id,
      wrongReveal: wrongReveal?.id,
      mismatch,
    })
  return { first: outgoing[0]?.id, black: partialToBlack?.id, deck: deck.id, duration }
}

function inspectBoardedReveal(rows, native, boat, trace, calls, engine, issue) {
  const firstLit = boat.points[0]
  const firstMove = boat.points[1]
  const berth = rows.filter(
    (row) =>
      row.id < firstMove?.frame &&
      row.world?.scene === 's005' &&
      !row.effects.held &&
      row.world.cast.some(
        ({ id, asset, position }) =>
          id === 'party' && assetId(asset) === 232 && equal(position, boat.berth),
      ),
  )
  const black = berth.find((row) => row.imageSample.every((value) => value === 0))
  if (!black || !firstLit || !firstMove || berth.length < 18) {
    issue('missing-boarding-blackout-reveal-or-first-motion', {
      black: black?.id,
      firstLit: firstLit?.frame,
      firstMove: firstMove?.frame,
      frames: berth.length,
    })
    return null
  }
  const brightness = (row) => row.imageSample.reduce((sum, value) => sum + value, 0)
  const reference = brightness(berth.at(-1))
  const brightEnough = (row) => brightness(row) >= reference * 0.997
  const full = berth.find((row) => row.id > firstLit.frame && brightEnough(row))
  const hold = full && berth.filter(({ id }) => id >= full.id)
  const outgoing = berth.filter(({ id }) => id >= black.id && id < full?.id)
  const levels = outgoing.map((row) => brightness(row) / reference)
  const nativeFade = trace.causes.find(
    (event) =>
      event.phase === 'command' &&
      event.runId === calls.dealer?.runId &&
      (engine === 'game'
        ? event.ip === 3507
        : sourceLeaf(event)?.kind === 'fade' &&
          sourceLeaf(event).dir === 'in' &&
          sourceLeaf(event).ms === 700),
  )
  const fadeEnd =
    nativeFade &&
    trace.causes.find(
      (event) =>
        event.runId === nativeFade?.runId &&
        event.order > nativeFade.order &&
        (engine === 'game'
          ? event.phase === 'command' && event.ip === 3508
          : event.phase === 'leaf-completed' && event.occurrence?.id === nativeFade.occurrence.id),
    )
  const armed = trace.causes.find(
    (event) => event.phase === 'command' && event.order === boat.rideOrder,
  )
  const nativeHold =
    engine === 'reforge' &&
    trace.causes.find(
      (event) =>
        event.phase === 'wait-start' &&
        event.runId === nativeFade?.runId &&
        event.order > fadeEnd?.order &&
        event.order < armed?.order &&
        sourceLeaf(event)?.kind === 'wait',
    )
  const nativeHoldEnd =
    nativeHold &&
    trace.causes.find(
      (event) =>
        event.phase === 'wait-end' &&
        event.runId === nativeHold.runId &&
        event.order < armed?.order &&
        event.occurrence?.id === nativeHold.occurrence.id,
    )
  const firstDraw = native.get(firstMove.frame)
  const registered =
    engine === 'reforge' &&
    trace.causes.find(
      (event) =>
        event.phase === 'motion-slot-registered' &&
        event.runId === armed?.runId &&
        event.occurrence?.id === armed?.occurrence.id &&
        event.order > armed?.order,
    )
  const firstWorldStep =
    registered &&
    trace.causes.find(
      (event) =>
        event.phase === 'cadence' &&
        event.scene === 's005' &&
        event.order > registered.order &&
        event.after.tick === event.before.tick + 1,
    )
  const movement =
    firstWorldStep &&
    trace.events.find(
      (event) =>
        event.kind === 'actor' &&
        event.id === 'e126' &&
        event.scene === 's005' &&
        event.source === 'commit:meta.entity.pos' &&
        event.order > firstWorldStep.order &&
        event.order < firstDraw?.order &&
        event.tick === firstWorldStep.after.tick &&
        equal(actorPx(event.state.position, engine), firstMove.position),
    )
  const result = {
    black: black.id,
    firstLit: firstLit.frame,
    fullLight: full?.id,
    firstMove: firstMove.frame,
    fadeOrder: nativeFade?.order,
    fadeEndOrder: fadeEnd?.order,
    holdStartOrder: nativeHold?.order,
    holdEndOrder: nativeHoldEnd?.order,
    rideOrder: armed?.order,
    holdElapsedMs: nativeHoldEnd?.atMs - nativeHold?.atMs,
    firstWorldStepOrder: firstWorldStep?.order,
    movementOrder: movement?.order,
    composedAfterMoveMs: firstMove.atMs - movement?.atMs,
    blackToFirstLight: firstLit.atMs - black.atMs,
    blackToFullLight: full?.atMs - black.atMs,
    firstToFullLight: full?.atMs - firstLit.atMs,
    fullLightToMove: firstMove.atMs - full?.atMs,
    settledDeckSha256: createHash('sha256').update(berth.at(-1).imageSample).digest('hex'),
  }
  const inWindow = (duration, min, max) => duration >= min && duration <= max
  let firstLight = inWindow(result.blackToFirstLight, 5, 85)
  if (!firstLight && engine === 'reforge') {
    try {
      result.revealDelivery = measureSuzhouFrameDelivery(
        trace,
        native,
        { frame: black.id, atMs: black.atMs },
        firstLit,
      )
      firstLight = inWindow(result.revealDelivery.activeMs, 5, 85)
    } catch (error) {
      result.revealTimingError = error.message
    }
  }
  const holdProved =
    engine === 'game'
      ? inWindow(result.fullLightToMove, 268, 380)
      : nativeHold &&
        nativeHoldEnd &&
        registered &&
        firstWorldStep &&
        movement &&
        sourceLeaf(nativeHold).ms === 300 &&
        inWindow(result.holdElapsedMs, 285, 340) &&
        inWindow(Math.abs(nativeHold.atMs - full?.atMs), 0, 40) &&
        inWindow(registered.atMs - nativeHoldEnd.atMs, 0, 35) &&
        firstWorldStep.before.tick === registered.tick &&
        inWindow(firstWorldStep.atMs - registered.atMs, 0, 135) &&
        inWindow(result.composedAfterMoveMs, 0, 40)
  if (
    !full ||
    !nativeFade ||
    !fadeEnd ||
    !armed ||
    !(nativeFade.order < fadeEnd.order && fadeEnd.order < armed.order) ||
    !(firstDraw?.order > armed.order) ||
    !holdProved ||
    !firstLight ||
    !inWindow(result.blackToFullLight, 640, 760) ||
    !inWindow(result.firstToFullLight, 595, 725) ||
    !levels.some((level) => level > 0.65 && level < 0.82) ||
    !levels.some((level) => level > 0.2 && level < 0.42) ||
    levels.some(
      (level, index) =>
        level > (levels[index - 1] ?? 0) + 0.2 || level < (levels[index - 1] ?? 0) - 0.04,
    ) ||
    hold?.some((row) => !brightEnough(row))
  )
    issue('wrong-boarded-ship-fade-in-or-separate-full-light-hold', result)
  return result
}

function inspectArrivalGuard(rows, draws, trace, release, engine, capture, issue) {
  const game = engine === 'game'
  const last = rows.at(-1)
  const poses = rows.flatMap((row) => {
    const order = draws.get(row.id)?.order
    const paintedActor = (id) => {
      const actor = row.world?.cast.find((pose) => pose.id === id)
      return actor && [assetId(actor.asset), actor.position, actor.facing, actor.frame]
    }
    return row.world?.scene === SUZHOU_END.scene && order > release?.order
      ? [
          {
            frame: row.id,
            atMs: row.atMs,
            order,
            pose: paintedActor('e406'),
            mooredBoat: paintedActor('e405'),
            party: [paintedActor('party'), paintedActor('party-member-1')],
            camera: row.world.camera,
            cast: row.world.cast.map(({ id }) => id).sort(),
            cleared: visibleWorld(row) && !row.ink.length && !row.slots.length,
          },
        ]
      : []
  })
  const turns = poses.filter((point, i) => !i || !equal(point.pose, poses[i - 1].pose))
  const expected = [
    [40, [1152, 1408], 'left', 1],
    [40, [1152, 1408], 'down', 0],
    [40, [1152, 1408], 'right', 3],
  ]
  const owner =
    !game &&
    trace.causes.find(
      (e) =>
        e.phase === 'run-started' &&
        e.sceneVisit === release?.sceneVisit &&
        e.atMs >= release.atMs - 70 &&
        e.atMs < (turns[1]?.atMs ?? last.atMs + 5) &&
        e.author?.kind === 'entity-behavior' &&
        e.author.entity === 'e406' &&
        e.author.channel === 'auto' &&
        e.author.behavior === 'default' &&
        e.stage === 'routine',
    )
  const commands = ['down', 'right'].map((facing, i) =>
    trace.causes.find(
      (e) =>
        e.phase === 'command' &&
        e.sceneVisit === release?.sceneVisit &&
        e.atMs >= release.atMs - 15 &&
        e.atMs <= (turns[i + 1]?.atMs ?? last.atMs) &&
        (game
          ? e.channel === 'auto' &&
            e.actor === 406 &&
            e.ip === 7335 + i &&
            e.command?.opcode === 15 &&
            e.command.operands[0] === (i === 0 ? 0 : 3)
          : e.runId === owner?.runId &&
            sourceLeaf(e)?.kind === 'setEntityFacing' &&
            sourceLeaf(e)?.target?.entity === 'e406' &&
            sourceLeaf(e).facing === facing),
    ),
  )
  const actualWaits =
    !game &&
    commands.map((command, i) => {
      const waitEnd =
        command &&
        trace.causes.findLast(
          (e) =>
            e.phase === 'wait-end' &&
            e.runId === owner?.runId &&
            e.order > (commands[i - 1]?.order ?? owner?.order) &&
            e.order < command.order &&
            sourceLeaf(e)?.ms === 100,
        )
      const waitStart =
        waitEnd &&
        trace.causes.find(
          (e) =>
            e.phase === 'wait-start' &&
            e.runId === waitEnd.runId &&
            e.occurrence?.id === waitEnd.occurrence?.id &&
            e.order < waitEnd.order,
        )
      return (
        waitStart && {
          start: waitStart.order,
          end: waitEnd.order,
          elapsed: waitEnd.atMs - waitStart.atMs,
        }
      )
    })
  const intervals = turns.slice(1).map(({ atMs }, i) => atMs - turns[i].atMs)
  const complete = turns.length === expected.length
  const elapsed = last.atMs - release?.atMs
  const expectedParty = [
    [2, [1104, 1384], 'right', 9],
    [3, [1120, 1392], game ? 'left' : 'right', 9],
  ]
  const wrongParty = poses.find(
    ({ party, camera, cast }) =>
      !equal(party, expectedParty) ||
      !equal(camera, [944, 1272]) ||
      !equal(cast, ['e405', 'e406', 'party', 'party-member-1']),
  )
  if (wrongParty)
    issue(
      'wrong-suzhou-party-or-camera-at-control-handoff',
      {
        release: release?.order,
        frame: wrongParty.frame,
        actual: wrongParty,
        expectedParty,
      },
      's021/arrival',
    )
  if (
    !release ||
    !turns.length ||
    poses.some(({ cleared }) => !cleared) ||
    turns.some(({ pose }, i) => !equal(pose, expected[i])) ||
    turns[0].atMs - release.atMs > 45 ||
    (capture && !complete) ||
    (elapsed > 155 && turns.length < 2) ||
    intervals.some((time) => time < 70 || time > 142) ||
    (game && complete && commands[0]?.runId !== commands[1]?.runId) ||
    turns.slice(1).some((point, i) => {
      const command = commands[i]
      const wait = !game && actualWaits[i]
      return (
        !(command?.order < point.order) ||
        point.atMs - command?.atMs > 60 ||
        (!game && !(wait?.elapsed >= 70 && wait.elapsed <= 145))
      )
    })
  )
    issue('wrong-suzhou-guard-turns-after-native-control', {
      release: release?.order,
      last: last.id,
      turns,
      commands: commands.map((event) => event?.order),
      intervals,
      waits: actualWaits,
    })
  const startingMooring = [231, [1216, 1472], 'down', 0]
  const nudgedMooring = [231, [1216, 1471], 'down', 0]
  const mooringChanges = poses.filter(
    (point, i) => !i || !equal(point.mooredBoat, poses[i - 1].mooredBoat),
  )
  const nudge =
    mooringChanges[1] &&
    trace.causes.find(
      (event) =>
        event.phase === 'command' &&
        event.sceneVisit === release?.sceneVisit &&
        event.order > release?.order &&
        event.order < mooringChanges[1].order &&
        (game
          ? event.channel === 'auto' &&
            event.actor === 405 &&
            event.ip === 7316 &&
            event.command?.opcode === 125 &&
            equal(event.command.operands, [65535, 0, 65535])
          : sourceLeaf(event)?.kind === 'nudgeEntity' &&
            sourceLeaf(event)?.target?.entity === 'e405' &&
            sourceLeaf(event).dx === 0 &&
            sourceLeaf(event).dy === -1 &&
            trace.causes.some(
              (started) =>
                started.phase === 'run-started' &&
                started.runId === event.runId &&
                started.sceneVisit === event.sceneVisit &&
                started.order < event.order &&
                started.author?.kind === 'entity-behavior' &&
                started.author?.entity === 'e405' &&
                started.author?.channel === 'auto' &&
                started.author?.behavior === 'default',
            )),
    )
  if (
    !equal(mooringChanges[0]?.mooredBoat, startingMooring) ||
    Boolean(mooringChanges[1]) !== Boolean(turns[1]) ||
    (turns[1] &&
      (!nudge ||
        mooringChanges[1].frame !== turns[1].frame ||
        !equal(mooringChanges[1].mooredBoat, nudgedMooring))) ||
    mooringChanges.length > 2
  )
    issue(
      'wrong-suzhou-moored-boat-at-control-handoff',
      {
        release: release?.order,
        mooring: mooringChanges,
        nudge: nudge?.order,
      },
      's021/e405',
    )
  return {
    first: turns[0]?.frame,
    turns,
    commands: commands.map((event) => event?.order),
    intervals,
    waits: actualWaits,
    mooring: mooringChanges,
    party: poses[0]?.party,
  }
}

function inspectControl(
  report,
  rows,
  freshRows,
  story,
  fresh,
  pages,
  nativeDraws,
  terminal,
  media,
  issue,
) {
  const { engine, markers, storyBounds } = report
  const checkpoints = [
    ['start', rows, SUZHOU_START, 1],
    ['linger', rows, { scene: 's002', position: [91, 0], facing: 'up' }, 2],
    ['end', rows, SUZHOU_END, 2],
  ]
  if (fresh)
    checkpoints.push(
      ['freshStart', freshRows, SUZHOU_END, 2],
      [
        'freshStep',
        freshRows,
        { ...SUZHOU_END, position: SUZHOU_ROUTE.fresh.completion.position },
        2,
      ],
    )
  const allowed = (row, point, size) => {
    const party = row?.world?.cast.filter(
      ({ id }) => id === 'party' || id.startsWith('party-member-'),
    )
    return (
      row &&
      visibleWorld(row) &&
      row.world.scene === point.scene &&
      row.ink.length === 0 &&
      row.slots.length === 0 &&
      party.length === size &&
      equal(party.find(({ id }) => id === 'party')?.position, worldPx(point.position)) &&
      party.find(({ id }) => id === 'party')?.facing === point.facing
    )
  }
  for (const [name, frames, point, size] of checkpoints) {
    const mark = markers[name]
    const row = frames[mark?.frameId]
    if (row?.atMs !== mark?.atMs || !allowed(row, point, size))
      issue(
        'wrong-control-boundary-composite',
        { name, mark, expected: point, actual: row?.world },
        name,
      )
  }
  if (!equal([storyBounds.startAtMs, storyBounds.endAtMs], [markers.start.atMs, markers.end.atMs]))
    issue('recording-bounds-detached-from-story-markers', { storyBounds, markers })
  const finalPage = pages.find(({ id }) => id === 'dlg.2550')
  const release = story.events.find(
    ({ kind, scene, state, atMs }) =>
      kind === 'control' &&
      scene === SUZHOU_END.scene &&
      state === true &&
      atMs >= finalPage?.consumedAtMs &&
      atMs <= markers.end.atMs,
  )
  const endFrame = rows[markers.end.frameId]
  const tailMark = markers.controlTail
  const tailFrame = tailMark && rows[tailMark.frameId]
  const observedThrough = media?.at(-1).native ?? tailMark?.frameId ?? markers.end.frameId
  const tail = rows.filter(({ id }) => id >= markers.end.frameId && id <= observedThrough)
  const heldUntil = media?.at(-1).atMs ?? tail.at(-1)?.atMs
  const submissions = new Set(
    tail.map(({ id }) => nativeDraws.get(id)?.renderId).filter(Number.isInteger),
  )
  const observeFullGuard = report.profile === 'capture' || tailMark !== undefined
  if (
    !release ||
    !tail.length ||
    tail.some((row) => !allowed(row, SUZHOU_END, 2)) ||
    !submissions.size ||
    (tailMark && (tailFrame?.atMs !== tailMark.atMs || !allowed(tailFrame, SUZHOU_END, 2))) ||
    (observeFullGuard && (!(heldUntil - endFrame.atMs >= 380) || submissions.size < 3))
  )
    issue('missing-cleared-suzhou-control-tail', {
      release,
      first: tail[0]?.id,
      last: tail.at(-1)?.id,
      uniqueSubmissions: submissions.size,
      heldUntil,
    })
  const nativeSave = story.saveCompletions.at(-1)
  const nativeCapture = story.saveCaptures.at(-1)
  if (engine === 'game') {
    if (fresh) {
      assert.equal(nativeSave.captureSeq, nativeCapture.seq)
      assert(markers.end.atMs < nativeCapture.atMs && nativeCapture.order < nativeSave.order)
      assertBoatGameSaveCapture(terminal, nativeCapture.payload)
    }
    assert.equal(
      terminal.gs.sceneOnEnterIp['22'],
      7010,
      'Suzhou greeting must finish and advance its cursor',
    )
  }
  const terminalPose =
    engine === 'game'
      ? [terminal.gs.wNumScene, terminal.gs.party.x, terminal.gs.party.y, terminal.gs.party.facing]
      : [
          terminal.position.sceneId,
          (terminal.position.pos ?? terminal.position).col,
          (terminal.position.pos ?? terminal.position).row,
          terminal.position.facing,
        ]
  const expectedPose =
    engine === 'game'
      ? [engineScene(SUZHOU_END.scene, engine), ...worldPx(SUZHOU_END.position), SUZHOU_END.facing]
      : [SUZHOU_END.scene, ...SUZHOU_END.position, SUZHOU_END.facing]
  if (!equal(terminalPose, expectedPose))
    issue('saved-suzhou-position-or-facing-mismatch', { expectedPose, terminalPose })
  const arrivalGuard = inspectArrivalGuard(
    rows.slice(0, observedThrough + 1),
    nativeDraws,
    story,
    release,
    engine,
    observeFullGuard,
    issue,
  )
  return {
    release: release?.order,
    frame: markers.end.frameId,
    holdFrames: tail.length,
    uniqueSubmissions: submissions.size,
    heldUntil,
    pose: terminalPose,
    ...(fresh && {
      restoredFormation: inspectRestoredFormation(
        freshRows,
        fresh,
        markers,
        engine,
        allowed,
        issue,
      ),
    }),
    arrivalGuard,
  }
}

function inspectRestoredFormation(freshRows, fresh, markers, engine, allowed, issue) {
  const actualRestore = [fresh.worldRenders[0]?.scene, fresh.worldRenders.at(-1)?.scene]
  if (actualRestore.some((scene) => scene !== SUZHOU_END.scene))
    issue('fresh-control-opened-an-unrelated-scene', { actualRestore })
  const replayed = fresh.causes.find((event) =>
    engine === 'game'
      ? event.phase === 'command' &&
        event.channel === 'trigger' &&
        event.scene === 's021' &&
        event.ip === 6998
      : event.phase === 'run-started' &&
        event.author?.scene === 's021' &&
        event.author?.kind === 'scene-hook' &&
        event.author.hook === 'from-yuhang-ferry' &&
        event.stage === 'initial',
  )
  const openedAgain = fresh.causes.find(
    (event) =>
      event.scene === 's021' &&
      event.phase === 'dialogue' &&
      event.source === 'open' &&
      sourceLeaf(event)?.cue?.rows?.some(({ text }) => text === 'dlg.2550'),
  )
  if (replayed || openedAgain)
    issue('saved-suzhou-arrival-ran-again-during-restore', {
      order: (replayed ?? openedAgain).order,
      atMs: (replayed ?? openedAgain).atMs,
    })
  const firstRestored = freshRows.find(visibleWorld)
  const restoredFormation = [
    ['first', firstRestored],
    ['start', freshRows[markers.freshStart.frameId]],
    ['step', freshRows[markers.freshStep.frameId]],
  ].map(([stage, row]) => ({
    stage,
    frame: row?.id,
    atMs: row?.atMs,
    scene: row?.world?.scene,
    camera: row?.world?.camera,
    party:
      row &&
      orderedCast(row, engine, issue).filter(({ id }) => id === 'party' || id === 'party-member-1'),
  }))
  if (!allowed(firstRestored, SUZHOU_END, 2))
    issue('wrong-first-suzhou-restore-composite', { first: restoredFormation[0] })
  return restoredFormation
}

function captureFrames(report, presentation, issue) {
  if (report.profile !== 'capture') return null
  const { media, frames } = presentation
  const bad = media.find((point, index) => {
    const frame = frames[point.native]
    const previous = media[index - 1]
    return (
      point.captureFrame !== index ||
      !frame ||
      point.atMs < frame.atMs ||
      point.pixels !== frame.pixels ||
      (previous && (point.atMs <= previous.atMs || point.native < previous.native))
    )
  })
  const endpoint = media.at(-1)
  if (
    !endpoint ||
    bad ||
    endpoint.native < report.markers.end.frameId ||
    report.media?.status !== 'passed' ||
    report.media.browser.canvasFrames !== media.length
  )
    issue('encoded-frames-detached-from-native-story-capture', {
      bad,
      count: media.length,
      endpoint,
      marked: report.markers.end,
      recorded: report.media?.browser.canvasFrames,
    })
  return media.length ? media : null
}

function inspectSavedHarbor(terminal, engine, goal, issue) {
  const expected = { boat: goal, boatAfterSail: true, dealerHidden: true }
  let persisted
  if (engine === 'game') {
    const boat = terminal.gs.allEventObjects.find(({ id }) => id === 126)
    const dealer = terminal.gs.allEventObjects.find(({ id }) => id === 125)
    persisted = {
      boat: [boat?.x, boat?.y],
      boatAfterSail: boat?.triggerMode === 0 && boat?.sState === 1,
      dealerHidden: dealer?.sState === 0,
    }
  } else {
    const script = terminal.world.script
    const boat = script.entityPos?.s005?.e126
    const harbor = script.behaviors?.entities?.s005?.e126
    const activation = harbor?.triggerActivation
    const arrival = script.behaviors?.scenes?.s021?.onEnter
    const arrivalSelection = { kind: 'use', value: 'from-yuhang-ferry' }
    const arrivalCursor = {
      hook: 'from-yuhang-ferry',
      at: { kind: 'stage', stage: 'legacy-002' },
    }
    if (
      !equal(arrival?.selection, arrivalSelection) ||
      !equal(
        [arrival?.cursor?.hook, arrival?.cursor?.at],
        [arrivalCursor.hook, arrivalCursor.at],
      ) ||
      harbor?.trigger?.cursor?.at?.kind !== 'completed'
    )
      issue('suzhou-arrival-or-vessel-cursor-not-persisted', {
        expected: { arrivalSelection, arrivalCursor, vessel: 'completed' },
        actual: { arrival, vessel: harbor?.trigger?.cursor },
      })
    persisted = {
      boat: boat && worldPx([boat.col, boat.row]),
      boatAfterSail: !activation || activation.kind === 'disabled',
      dealerHidden: script.entityState?.s005?.e125 === 0,
    }
  }
  if (!equal(persisted, expected))
    issue('suzhou-ferry-end-state-did-not-persist', { expected, persisted })
  return persisted
}

async function bound(reader, directory, reference) {
  const artifact = await reader(directory, reference)
  assert.equal(artifact.binding.status, 'verified')
  return artifact.value
}

async function originalContract() {
  const read = async (file) => JSON.parse(await readFile(resolve(repoRoot, file)))
  const [events, locale, harbor, sprites] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s005.json'),
    read('projects/pal/content/sprites.json'),
  ])
  const source = events.segments[0].commands
  const groups = dialogueWindows.flatMap(([phase, scene, first, last, initialSlot]) =>
    sourceDialogueGroups(source, [{ scene, first, last, initialSlot }]).map((group) => ({
      ...group,
      phase,
    })),
  )
  assert.equal(groups.length, 14, 'review the original 024 dialogue windows')
  return { source, groups, locale, harbor, sprites }
}

async function inspect(path, engine, contract) {
  const directory = dirname(path)
  const { value: report } = await readEvidenceArtifact(directory, { path: basename(path) })
  assert.deepEqual(
    [
      report.fragment,
      report.engine,
      report.status,
      report.kind,
      report.case,
      report.route.status,
      report.checks.terminalSave,
      report.checks.terminalRestore,
      report.persistence.freshContext,
    ],
    ['024', engine, 'passed', report.profile, 'story', 'passed', 'passed', 'passed', true],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.deepEqual(report.checkpointWorld, { ...SUZHOU_END, controlReturned: true })
  assert.deepEqual(report.errors, [])
  const definition = report.dependencies.definition
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    ['scripts/e2e/suzhou-arrival.mjs', 'scripts/e2e/suzhou-arrival.config.mts', engine],
  )
  assert.equal(report.contextTraces.length, 2)
  const [current, prior, presentation, restored, story, fresh, terminal] = await Promise.all([
    recordingDependencies(repoRoot, definition),
    readCheckpointInput(report.predecessor, engine, '023'),
    bound(readEvidenceArtifact, directory, report.presentation),
    bound(readEvidenceArtifact, directory, report.freshPresentation),
    ...report.contextTraces.map((reference) =>
      bound(readLongEvidenceArtifact, directory, reference),
    ),
    bound(readEvidenceArtifact, directory, report.checkpoint),
  ])
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const predecessor = prior.artifacts[0]
  assert.equal(predecessor.sha256, report.predecessor.reportSha256)
  assert.equal(predecessor.value.profile, 'verify')
  assert.equal(predecessor.value.checks.terminalRestore, 'passed')
  assert.deepEqual(predecessor.value.checkpointWorld, { ...SUZHOU_START, controlReturned: true })
  verifyTempleRestore(engine, story, prior.payload)
  verifyTempleRestore(engine, fresh, terminal)
  const sourceChanges = Object.entries(current.hashes)
    .filter(([name, hash]) => report.hashes[name] !== hash)
    .map(([file, hash]) => ({ engine, file, recorded: report.hashes[file], current: hash }))
  return inspectSuzhouJourney({
    path,
    report,
    engine,
    contract,
    presentation,
    story,
    predecessor: prior.payload,
    terminal,
    restored,
    fresh,
    sourceChanges,
  })
}

async function inspectSuzhouJourney({
  path,
  report,
  engine,
  contract,
  presentation,
  story,
  predecessor,
  terminal,
  restored,
  fresh,
  sourceChanges,
  precedingTraces,
  previousTrace,
  previousReport,
  previousPresentation,
}) {
  const problems = new Map()
  const issue = (kind, detail, id = '') => {
    const key = `${kind}/${id}`
    if (!problems.has(key)) problems.set(key, { issue: kind, ...detail })
  }
  const departure = report.route.legs.find(({ phase }) => phase === SUZHOU_ROUTE.village.id)
  const departureGait = standingInputFinding(
    departure,
    story.inputs,
    report.villageDepartureGait,
    0,
  )
  if (departureGait) issue(departureGait.issue, departureGait)
  const frames = compositeRows(presentation, engine)
  const media = captureFrames(report, presentation, issue)
  const firstNative = Math.min(report.markers.start.frameId, media?.[0].native ?? Infinity)
  const lastNative =
    media?.at(-1).native ?? report.markers.controlTail?.frameId ?? report.markers.end.frameId
  const rows = frames.slice(firstNative, lastNative + 1)
  const freshRows = restored && compositeRows(restored, engine)
  const { source, groups, locale } = contract
  const nativeDraws = bindNativeDraws(rows, story, engine, locale, issue)
  const nativeFresh = fresh && bindNativeDraws(freshRows, fresh, engine, locale, issue)
  const keys = bindStoryKeys(report, story, issue)
  const calls = inspectNativeCauses(story, engine, source, keys, issue)
  const resources = new Map(story.resources.map((frame) => [frame.order, frame]))
  const startingHandoff =
    report.profile === 'continuous' || previousTrace
      ? readStartingHandoff(
          {
            report: previousReport,
            presentation: previousPresentation,
            trace: report.profile === 'continuous' ? precedingTraces.at(-1) : previousTrace,
          },
          engine,
          locale,
          issue,
        )
      : undefined
  const visits = inspectVisits(
    rows,
    story,
    nativeDraws,
    keys,
    engine,
    resources,
    issue,
    startingHandoff,
  )
  const preTurns = inspectLeaderPreTurns(rows, nativeDraws, report, keys)
  const stride = inspectOrdinaryPlayerStride(report, story, presentation)
  for (const { issue: kind, ...detail } of stride.findings)
    issue(kind, { ...detail, frame: detail.paints?.[0]?.frame }, detail.id)
  const fieldGait = inspectFieldGait(rows, nativeDraws, story, report, keys)
  const idleWindows = inspectFieldIdleWindows(rows, nativeDraws, story, keys, fieldGait, engine)
  const dealerGreeting = inspectDealerGreeting(rows, nativeDraws, story, report, calls, issue)
  const [sprites, restoredSprites] = await Promise.all([
    inspectSpriteBytes(rows, resources, issue),
    fresh &&
      inspectSpriteBytes(
        freshRows,
        new Map(fresh.resources.map((frame) => [frame.order, frame])),
        issue,
      ),
  ])
  for (const row of rows) {
    inspectInk(row, engine, locale, issue)
    if (
      (row.darkBackdrop || row.darkImage) &&
      !row.effects.held &&
      !row.effects.blackHold &&
      row.slots.some(
        ({ lines, speaker, portrait }) => lines.some(Boolean) || speaker || portrait !== null,
      )
    )
      issue('dialogue-painted-over-an-unintended-black-world', {
        frame: row.id,
        scene: row.world?.scene,
        ink: row.ink,
      })
  }
  const pages = inspectPages(report, rows, story, keys, groups, locale, resources, issue)
  const clears = inspectClearWindows(rows, pages, keys, nativeDraws, story, engine, issue)
  const dealerClears = inspectDealerClears(rows, story, pages, calls, engine, issue)
  const transfers = inspectFieldTransfers(rows, visits, calls, story, nativeDraws, engine, issue)
  const farewell = inspectFarewell(
    rows,
    pages,
    calls,
    story,
    engine,
    source,
    transfers.find(({ id }) => id === 'village')?.clocks.firstLight,
    issue,
  )
  const ambientBoat = inspectAmbientBoat(
    rows,
    nativeDraws,
    story,
    predecessor,
    engine,
    contract,
    issue,
    precedingTraces,
  )
  const boat = inspectBoatNative(rows, nativeDraws, story, calls, keys, engine, source, issue)
  boat.persisted = inspectSavedHarbor(terminal, engine, boat.goal, issue)
  const boardingFade = inspectBoardingFade(rows, pages, boat, locale, issue)
  const boardedReveal = inspectBoardedReveal(rows, nativeDraws, boat, story, calls, engine, issue)
  const kit = inspectItems(report, predecessor, terminal, keys, frames, issue)
  const end = inspectControl(
    report,
    frames,
    freshRows,
    story,
    fresh,
    pages,
    nativeDraws,
    terminal,
    media,
    issue,
  )
  return {
    engine,
    report: path,
    revision: report.revision,
    profile: report.profile,
    predecessor: report.predecessor,
    storyBounds: report.storyBounds,
    markers: report.markers,
    pages,
    clears,
    kit,
    visits,
    preTurns,
    fieldGait,
    idleWindows,
    dealerGreeting,
    dealerClears,
    transfers,
    farewell,
    ambientBoat,
    boat,
    boardingFade,
    boardedReveal,
    end,
    route: verifyRoutes(report, story, fresh),
    nativeDraws: {
      story: nativeDraws.size,
      sprites,
      ...(fresh && { fresh: nativeFresh.size, restoredSprites }),
    },
    findings: [...problems.values()],
    sourceChanges,
  }
}

export async function inspectSuzhouArrivalReport(path, engine) {
  return inspect(path, engine, await originalContract())
}

function visibleOrientation(pose, scene) {
  if (scene === 's021' && pose?.id === 'party-member-1' && pose.asset === 3 && pose.frame === 9)
    return { ...pose, facing: 'right' }
  return pose
}

function differencesAtFirstChange(left, right) {
  const first = Math.min(left?.length ?? 0, right?.length ?? 0)
  for (let index = 0; index < first; index++)
    if (!equal(left[index].pose, right[index].pose))
      return { index, game: left[index], reforge: right[index] }
  if (left?.length !== right?.length)
    return { index: first, game: left?.[first] ?? null, reforge: right?.[first] ?? null }
  return null
}

function inspectObservedSuzhouArrival(side, contract, profile) {
  const {
    report,
    trace,
    predecessor,
    terminal,
    files,
    presentation,
    precedingTraces,
    previousReport,
    previousPresentation,
  } = side
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.route.status, report.status],
    ['024', profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, { ...SUZHOU_END, controlReturned: true })
  assert.equal(presentation.engine, report.engine)
  if (profile === 'continuous-diagnostic' && !side.previousTrace) {
    assert.equal(report.engine, 'reforge')
    const restored = verifyTempleRestore('reforge', trace, predecessor)
    assert(trace.inputs.length && trace.inputs.every(({ order }) => order > restored.order))
  } else assert.equal(previousReport.fragment, '023')
  return inspectSuzhouJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    contract,
    presentation,
    story: trace,
    predecessor,
    terminal,
    sourceChanges: [],
    precedingTraces,
    previousTrace: side.previousTrace,
    previousReport,
    previousPresentation,
  })
}

/** A same-page chapter supplies the real live starting and terminal world. */
export async function compareContinuousSuzhouArrival(sides) {
  const contract = await originalContract()
  const [game, reforge] = await Promise.all(
    sides.map((side) => inspectObservedSuzhouArrival(side, contract, 'continuous')),
  )
  return compareSuzhouJourneys(game, reforge)
}

export async function compareSuzhouArrival(gamePath, reforgePath) {
  const contract = await originalContract()
  const [game, reforge] = await Promise.all([
    inspect(gamePath, 'game', contract),
    inspect(reforgePath, 'reforge', contract),
  ])
  return compareSuzhouJourneys(game, reforge)
}

export async function compareDiagnosticSuzhouArrival(gamePath, side) {
  assert(!side.previousTrace)
  const contract = await originalContract()
  const [game, reforge] = await Promise.all([
    inspect(gamePath, 'game', contract),
    inspectObservedSuzhouArrival(side, contract, 'continuous-diagnostic'),
  ])
  return compareSuzhouJourneys(game, reforge, 'continuous-diagnostic')
}

/** A local departure can inherit the room without carrying a full chapter's boat history. */
export async function compareDiagnosticSuzhouPair(sides) {
  assertDiagnosticPair(sides, '023', '024')
  const contract = await originalContract()
  const [game, reforge] = await Promise.all(
    sides.map((side) => {
      assert(side.previousTrace && side.previousPresentation)
      return inspectObservedSuzhouArrival(side, contract, 'continuous-diagnostic')
    }),
  )
  return compareSuzhouJourneys(game, reforge)
}

function compareSuzhouJourneys(game, reforge, profile = game.profile) {
  const diagnostic = profile === 'continuous-diagnostic' && game.profile === 'verify'
  assert.deepEqual(
    [game.profile, reforge.profile],
    diagnostic ? ['verify', profile] : [profile, profile],
  )
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(diagnostic ? game.route.slice(0, -1) : game.route, reforge.route)
  const findings = [game, reforge].flatMap((side) =>
    side.findings.map((finding) => ({ engine: side.engine, ...finding })),
  )
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  const presentationEquivalences = []
  const ambientClockProved = game.ambientBoat.passed && reforge.ambientBoat.passed
  const match = (issue, id, left, right) => {
    if (!equal(left, right)) findings.push({ issue, id, game: left, reforge: right })
  }
  const testedItems = new Set([BAG, SCROLL, '166', ...Object.keys(TRAVEL_GOODS)])
  const travelKit = ({ terminal }) => ({
    ...terminal,
    inventory: Object.fromEntries(
      Object.entries(terminal.inventory).filter(([id]) => testedItems.has(id)),
    ),
  })
  match('persisted-travel-kit', '024', travelKit(game.kit), travelKit(reforge.kit))
  const inheritedInventory = Object.entries({
    ...game.kit.opening.inventory,
    ...reforge.kit.opening.inventory,
  }).flatMap(([item]) => {
    if (testedItems.has(item)) return []
    const gameCount = game.kit.opening.inventory[item] ?? 0
    const reforgeCount = reforge.kit.opening.inventory[item] ?? 0
    return gameCount === reforgeCount ? [] : [{ item, game: gameCount, reforge: reforgeCount }]
  })
  match(
    'wrong-fully-lit-suzhou-deck-sample',
    '024',
    game.boardedReveal?.settledDeckSha256,
    reforge.boardedReveal?.settledDeckSha256,
  )
  for (const [index, left] of game.kit.operations.entries()) {
    const right = reforge.kit.operations[index]
    match('menu-operation', left.id, [left.id, left.item], [right?.id, right?.item])
    const gameMarker = left.selectedFrame?.menu?.marker
    const reforgeMarker = right?.selectedFrame?.menu?.marker
    if (gameMarker && reforgeMarker && !equal(gameMarker, reforgeMarker)) {
      presentationEquivalences.push({
        id: left.id,
        reason: 'game-shared-inventory-and-reforge-filtered-inventory',
        game: gameMarker,
        reforge: reforgeMarker,
        gameSource: 'packages/game/src/core/menu/inventory-menu.ts',
        reforgeSource:
          left.id === 'equip-iron-sword'
            ? 'packages/reforge/src/menu/equip-menu-state.ts'
            : 'packages/reforge/src/menu/use-menu-state.ts',
      })
    }
  }
  const fieldGait = compareFieldGait(game.fieldGait, reforge.fieldGait)
  if (fieldGait.receipts.length)
    presentationEquivalences.push({
      id: 'normal-field-stride',
      reason: 'legal-native-walk-cycle-phase-during-the-same-physical-hold',
      receipts: fieldGait.receipts,
    })
  const fieldIdle = compareFieldIdleWindows(game.idleWindows, reforge.idleWindows)
  if (fieldIdle.receipts.length)
    presentationEquivalences.push({
      id: 'unheld-field-direction-change',
      reason: 'standing-draw-after-release-and-before-the-next-native-direction-key',
      receipts: fieldIdle.receipts,
    })
  const visiblePose = (pose, scene) =>
    ambientClockProved && scene === 's005' && pose?.id === 'e116'
      ? { ...pose, frame: 'proved-ambient-phase' }
      : visibleOrientation(pose, scene)
  for (const scene of SUZHOU_SCENES) {
    const left = game.visits.find((visit) => visit.scene === scene)
    const right = reforge.visits.find((visit) => visit.scene === scene)
    for (const field of ['ambience', 'camera', 'map', 'music', 'occlusion'])
      match(`first-visible-${field}`, scene, left?.first[field], right?.first[field])
    for (const field of ['camera', 'map', 'occlusion'])
      match(
        `first-lit-${field}`,
        scene,
        left?.first.initial?.[field],
        right?.first.initial?.[field],
      )
    match(
      'first-lit-cast',
      scene,
      left?.first.initial?.cast.map((pose) => visiblePose(pose, scene)),
      right?.first.initial?.cast.map((pose) => visiblePose(pose, scene)),
    )
    const preTurnFrames = new Set(
      reforge.preTurns
        .filter((witness) => witness.scene === scene)
        .flatMap(({ frames }) => frames.map(({ frame }) => frame)),
    )
    for (const id of new Set([
      ...Object.keys(left?.tracks ?? {}),
      ...Object.keys(right?.tracks ?? {}),
    ])) {
      const normal = (track, readPose) =>
        track
          ?.map((step) => ({ ...step, pose: readPose(step) }))
          .filter(({ pose }, index, steps) => index === 0 || !equal(pose, steps[index - 1].pose))
      const beforeGuardHandoff = (track, side) =>
        scene === 's021' &&
        ['e405', 'e406'].includes(id) &&
        side.profile === 'verify' &&
        !side.markers.controlTail
          ? track?.filter(({ frame }) => frame <= (side.end.arrivalGuard.first ?? Infinity))
          : track
      const trajectory = (track, side) =>
        beforeGuardHandoff(track, side)?.filter(
          ({ frame }) => !fieldIdle.allowed[side.engine].has(`${id}/${frame}`),
        )
      const original = normal(trajectory(left?.tracks[id], game), ({ pose, frame }) => {
        const aligned = fieldGait.aligned.get(`${id}/${frame}`)
        return aligned === undefined ? visiblePose(pose, scene) : { ...pose, frame: aligned }
      })
      const candidate = trajectory(right?.tracks[id], reforge)
      const revised = normal(
        id === 'party' ? candidate?.filter(({ frame }) => !preTurnFrames.has(frame)) : candidate,
        ({ pose }) => visiblePose(pose, scene),
      )
      const difference = differencesAtFirstChange(original, revised)
      if (difference)
        findings.push({ issue: 'visible-actor-trajectory', id: `${scene}/${id}`, ...difference })
    }
    match(
      'first-visible-cast',
      scene,
      left?.first.cast.map((pose) => visiblePose(pose, scene)),
      right?.first.cast.map((pose) => visiblePose(pose, scene)),
    )
  }
  if (reforge.preTurns.length)
    presentationEquivalences.push({
      id: 'directed-field-walking',
      reason: 'native-direction-key-before-first-movement-with-unchanged-feet-and-camera',
      reforge: reforge.preTurns,
    })
  const originalLanding = game.visits
    .find(({ scene }) => scene === 's021')
    ?.first.cast.find(({ id }) => id === 'party-member-1')
  const revisedLanding = reforge.visits
    .find(({ scene }) => scene === 's021')
    ?.first.cast.find(({ id }) => id === 'party-member-1')
  if (
    originalLanding?.facing !== revisedLanding?.facing &&
    equal(visibleOrientation(originalLanding, 's021'), visibleOrientation(revisedLanding, 's021'))
  )
    presentationEquivalences.push({
      id: 's021/party-member-1',
      reason: 'landing-uses-the-same-original-drawn-frame',
      game: originalLanding,
      reforge: revisedLanding,
    })
  if (
    ambientClockProved &&
    !equal(
      game.ambientBoat.frames.map(({ frame }) => frame),
      reforge.ambientBoat.frames.map(({ frame }) => frame),
    )
  )
    presentationEquivalences.push({
      id: 's005/e116',
      reason: 'independently-restored-ambient-boat-loop-phase',
      game: game.ambientBoat,
      reforge: reforge.ambientBoat,
    })
  for (const left of game.pages) {
    const right = reforge.pages.find(({ id }) => id === left.id)
    match('dialogue-layout', left.id, left.ink, right?.ink)
    match('dialogue-camera', left.id, left.camera, right?.camera)
    match(
      'dialogue-cast',
      left.id,
      left.cast.map((pose) => visiblePose(pose, left.scene)),
      right?.cast.map((pose) => visiblePose(pose, right.scene)),
    )
    match('dialogue-occlusion', left.id, left.occlusion, right?.occlusion)
  }
  return {
    fragment: '024',
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    comparison: {
      findings,
      presentationEquivalences,
      inheritedInventory,
      ...(game.end.restoredFormation &&
        reforge.end.restoredFormation && {
          freshFormation: {
            game: game.end.restoredFormation,
            reforge: reforge.end.restoredFormation,
          },
        }),
    },
    sourceChanges,
  }
}
