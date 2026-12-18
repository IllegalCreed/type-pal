import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  actor,
  asset,
  cameraAt,
  crew,
  foot,
  hasInk,
  overlaps,
  witness,
} from './inn-door-return-frames.mjs'
import { INN_DOOR_RETURN_END } from './inn-door-return-route.mjs'
import { compareRenderedDialogue, renderedLabel } from './rendered-dialogue-comparison.mjs'

export const dialogues = [
  {
    id: 'return-ferry',
    scene: 's014',
    actor: 'e201',
    behavior: 'legacy-003',
    first: 5045,
    last: 5056,
  },
  {
    id: 'wang-warning',
    scene: 's004',
    actor: 'e76',
    behavior: 'legacy-004',
    first: 3390,
    last: 3423,
  },
]

export const sameText = (left, right) =>
  String(left ?? '').replace(/\s/gu, '') === String(right ?? '').replace(/\s/gu, '')

export const nativeCommand = (event) => event.occurrence?.command?.command

export function inspectNativeCalls(trace, rows, report, commands, issue) {
  const { engine, markers } = report
  const game = engine === 'game'
  return dialogues.map(({ id, scene, actor: owner, behavior, first }) => {
    const matches = trace.causes.filter(
      (event) =>
        event.scene === scene &&
        (game
          ? event.phase === 'command' &&
            event.channel === 'trigger' &&
            event.actor === Number(owner.slice(1)) &&
            event.ip === first &&
            equal(event.command, commands[first])
          : event.phase === 'run-started' &&
            event.author?.entity === owner &&
            event.author?.channel === 'trigger' &&
            event.author?.behavior === behavior),
    )
    const event = matches[0]
    if (matches.length !== 1)
      issue('different-native-return-dialogue-caller', null, {
        id,
        scene,
        owner,
        first,
        behavior,
        orders: matches.map(({ order }) => order),
      })
    if (!event) return { id }
    const marker = markers[`${id}-before`]
    const approach = rows.find(({ id }) => id === marker?.frameId)
    const inputs = trace.inputs.filter(
      (input) =>
        input.key === 'Enter' &&
        input.type === 'keydown' &&
        input.order < event.order &&
        input.atMs >= approach?.atMs,
    )
    const [input] = inputs
    const launch = rows.findLast(
      (row) => row.atMs <= event.atMs && row.lit && row.world.scene === scene,
    )
    const stance = approach && crew(approach)
    if (
      inputs.length !== 1 ||
      !approach?.lit ||
      approach.world.scene !== scene ||
      approach.atMs !== marker.atMs ||
      hasInk(approach) ||
      !equal(actor(approach)?.position, marker.position) ||
      actor(approach)?.facing !== (id === 'return-ferry' ? 'down' : 'up') ||
      stance.length !== 2 ||
      stance.some(
        ({ frame, facing }) => frame !== ['down', 'left', 'up', 'right'].indexOf(facing) * 3,
      ) ||
      !launch ||
      input.atMs > event.atMs ||
      !actor(launch, owner) ||
      (id === 'wang-warning' &&
        (!equal(actor(launch, owner)?.position, [1360, 952]) ||
          !equal(actor(launch)?.position, foot(INN_DOOR_RETURN_END.position))))
    )
      issue('return-dialogue-lacks-real-manual-approach', launch, {
        id,
        inputs,
        approach: witness(approach),
        owner,
        actual: witness(launch),
      })
    return {
      id,
      scene,
      owner,
      ip: first,
      order: event.order,
      runId: event.runId,
      atMs: event.atMs,
      input,
      approach: witness(approach),
      launch: witness(launch),
    }
  })
}

export function inspectWangProgression(engine, before, after, trace, pages, call, issue) {
  const game = engine === 'game'
  const trigger = (save) => {
    if (game) {
      const object = save.gs.allEventObjects.find(({ id }) => id === 76)
      return {
        position: [object.x, object.y],
        selection: object.triggerLabel,
        range: object.triggerMode,
        cursor: object.triggerResume ?? null,
      }
    }
    const state = save.world.script.behaviors.entities.s004.e76
    const pos = save.world.script.entityPos.s004.e76
    return {
      position: foot([pos.col, pos.row]),
      selection: state.trigger.selection.value,
      range: state.triggerActivation.value.range,
      cursor: state.trigger.cursor ?? null,
    }
  }
  const prior = trigger(before),
    terminal = trigger(after)
  const first = pages.find(({ id }) => id === 'wang-warning')
  const target = { scene: 's004', entity: 'e76' }
  const ownCommands = trace.causes.filter(
    (event) => event.runId === call.runId && event.phase === 'command',
  )
  const foregroundPose = ownCommands.filter((event) => {
    const leaf = nativeCommand(event)
    return (
      equal(leaf?.target, target) &&
      ['takeEntity', 'faceEntityToParty', 'setEntityFrame'].includes(leaf.kind)
    )
  })
  const update = game
    ? trace.causes.find(({ order }) => order === call.order)
    : trace.causes.find(
        (event) =>
          event.runId === call.runId &&
          event.phase === 'command' &&
          nativeCommand(event)?.kind === 'setEntityTriggerActivation' &&
          equal(nativeCommand(event).target, target) &&
          equal(nativeCommand(event).selection, {
            kind: 'use',
            value: { on: 'interact', range: 2 },
          }),
      )
  const selection = game ? 'L_3390' : 'legacy-004'
  if (
    !update ||
    !(call.atMs <= update.atMs && update.atMs <= first?.atMs) ||
    !equal([prior.position, prior.selection, prior.range], [[1360, 952], selection, 3]) ||
    !equal([terminal.position, terminal.selection, terminal.range], [[1360, 952], selection, 2]) ||
    (game && terminal.cursor?.ip !== 3424)
  )
    issue('wang-warning-did-not-commit-native-trigger-progression', null, {
      id: 'e76',
      prior,
      terminal,
      update,
    })
  if (
    !game &&
    (!equal(
      foregroundPose.map(nativeCommand).map(({ kind }) => kind),
      ['takeEntity', 'faceEntityToParty', 'setEntityFrame'],
    ) ||
      nativeCommand(foregroundPose.at(-1))?.frame !== 0 ||
      !(update?.order < foregroundPose[0]?.order && foregroundPose.at(-1).atMs <= first?.atMs))
  )
    issue('wang-foreground-frame-is-not-committed-before-speaking', null, {
      id: 'e76',
      actual: foregroundPose,
    })
  return {
    prior,
    terminal,
    activationOrder: update?.order,
    activationAtMs: update?.atMs,
    poseOrders: foregroundPose.map(({ order }) => order),
  }
}

const cursorInSlot = ([kind, _text, _x, y], slot) =>
  kind === 'cursor' && (slot === 'top' ? y < 100 : y >= 100)

export const normalizedInk = ([kind, value, ...geometry], locale) => [
  kind,
  kind === 'cursor'
    ? null
    : kind === 'portrait'
      ? asset(value)
      : typeof value === 'string'
        ? renderedLabel(locale, value)
            .replace(/[∶：:]/gu, '：')
            .replace(/\s/gu, '')
        : value,
  ...geometry,
]

function portraitAtCenter([, value, x, y, width, height], group, engine) {
  const [cx, cy] = group.slot === 'top' ? [48, 55] : [270, 144]
  const half = engine === 'game' ? (size) => Math.floor(size / 2) : (size) => size / 2
  return asset(value) === group.portrait && x === cx - half(width) && y === cy - half(height)
}

export const orderedInk = (marks) =>
  marks.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))

export function paintedPortraitsMatch(portraits, groups, engine) {
  return (
    portraits.length === groups.length &&
    groups.every(
      (group) => portraits.filter((mark) => portraitAtCenter(mark, group, engine)).length === 1,
    )
  )
}

export function dialogueInk(mark, locale) {
  const [kind, value, x, y, ...size] = normalizedInk(mark, locale)
  // Integer-centered and half-pixel-centered draws use the same logical portrait center.
  return [
    kind,
    value,
    kind === 'portrait' ? Math.ceil(x) : x,
    kind === 'portrait' ? Math.ceil(y) : y,
    ...size,
  ]
}

export function inspectReturnConfirmation(inputs, shownAtMs, consumedByAtMs, nextPageAtMs) {
  const within = inputs.filter(
    ({ key, atMs }) => key === 'Enter' && atMs >= shownAtMs && atMs < consumedByAtMs,
  )
  const [down] = within
  // The native command can execute during keyboard.down, before the driver's keyboard.up.
  const up = down && inputs.find(({ order }) => order > down.order)
  const verified =
    down?.type === 'keydown' &&
    !down.repeat &&
    up?.type === 'keyup' &&
    up.key === down.key &&
    !up.repeat &&
    up.atMs >= down.atMs &&
    up.atMs < nextPageAtMs &&
    equal(within, up.atMs < consumedByAtMs ? [down, up] : [down])
  return { verified, down, up, within }
}

export function inspectPages(rows, report, trace, source, callers, issue) {
  const { engine, pages, storyBounds } = report
  const { pages: groups, locale, commands } = source
  const actual = compareRenderedDialogue(
    rows
      .filter(({ world, effects }) => world && !effects.battle)
      .map(({ world, slots, atMs }) => ({ scene: world.scene, slots, atMs })),
    groups,
    locale,
  )
  for (const finding of actual.findings)
    issue(
      finding.issue,
      rows.find(({ atMs }) => atMs === finding.atMs),
      { id: finding.rows?.[0]?.id, finding },
    )
  if (pages.length !== groups.length)
    issue('wrong-return-dialogue-page-count', null, {
      expected: groups.length,
      actual: pages.length,
    })
  return groups.flatMap((group, index) => {
    const page = pages[index]
    if (!page) return []
    const { id, scene, slot, rows: lines, portrait } = group
    const ids = lines.map(({ id }) => id)
    const text = lines.map(({ text }) => text).join('')
    const caller = callers.find((call) => call.id === id)
    if (
      page.id !== id ||
      page.scene !== scene ||
      page.style !== slot ||
      asset(page.portrait ?? null) !== portrait ||
      !sameText(page.text, text) ||
      (engine === 'game'
        ? (page.caller ?? page.ip) !== lines.at(-1).ip + 1
        : !equal(page.textIds, ids))
    )
      issue('wrong-return-confirmed-source-page', null, {
        id: ids[0],
        expected: group,
        actual: page,
      })
    const row = rows.findLast(
      (draw) =>
        draw.lit &&
        draw.world.scene === scene &&
        draw.atMs <= page.atMs &&
        draw.atMs >= Math.max(caller?.atMs ?? 0, pages[index - 1]?.atMs ?? 0) &&
        draw.marks.some((mark) => cursorInSlot(mark, slot)) &&
        draw.slots.some((s) => s.slot === slot && sameText(s.lines.join(''), text)),
    )
    if (!row) {
      issue('missing-return-page-actual-frame', null, { id: ids[0] })
      return []
    }
    const drawn = row.slots.find((s) => s.slot === slot && sameText(s.lines.join(''), text))
    const renderedSpeaker = renderedLabel(locale, drawn.speaker)?.replace(/[∶：:]$/u, '') ?? null
    if (
      renderedSpeaker !== group.speaker ||
      drawn.portraitLayout !== group.portraitLayout ||
      !equal(
        drawn.lines.map((line) => line.replace(/\s/gu, '')),
        lines.map(({ text }) => text.replace(/\s/gu, '')),
      )
    )
      issue('wrong-return-rendered-page-content', row, {
        id: ids[0],
        expected: group,
        actual: drawn,
      })
    const until =
      index === 0
        ? (trace.causes.find(
            (event) =>
              event.order > caller?.order &&
              event.runId === caller?.runId &&
              event.phase === 'command' &&
              (engine === 'game' ? event.ip === 5053 : nativeCommand(event)?.kind === 'loadScene'),
          )?.atMs ?? pages[index + 1]?.atMs)
        : pages[index + 1]?.atMs
    const nextPageAtMs = pages[index + 1]?.atMs ?? storyBounds.endAtMs
    const confirmation = inspectReturnConfirmation(
      trace.inputs,
      page.atMs,
      until ?? nextPageAtMs,
      nextPageAtMs,
    )
    if (!confirmation.verified)
      issue('return-page-confirmation-not-consumed-once', row, { id: ids[0], confirmation })
    const previous = groups[index - 1]
    const retained =
      previous?.id === id &&
      previous.slot !== slot &&
      !commands.slice(previous.rows.at(-1).ip + 1, lines[0].ip).some(({ opcode }) => opcode === 5)
    const visible = retained ? [previous, group] : [group]
    const expectedText = visible.flatMap(({ slot, portraitLayout, speaker, rows }) => {
      const [x, y] =
        slot === 'top' ? [portraitLayout ? 96 : 44, 26] : [portraitLayout ? 20 : 44, 126]
      return [
        ...(speaker ? [['title', `${speaker}：`, slot === 'top' ? 80 : 4, y - 18]] : []),
        ...rows.map(({ text }, index) => ['text', text.replace(/\s/gu, ''), x, y + 18 * index]),
      ]
    })
    const textInk = row.marks
      .filter(([kind]) => ['text', 'title'].includes(kind))
      .map((mark) => normalizedInk(mark, locale))
    const portraits = row.marks.filter(([kind]) => kind === 'portrait')
    const expectedPortraits = visible.filter(({ portrait }) => portrait !== null)
    const paintedCursor = row.marks.filter(([kind]) => kind === 'cursor')
    if (
      !equal(orderedInk(textInk), orderedInk(expectedText)) ||
      !paintedPortraitsMatch(portraits, expectedPortraits, engine) ||
      paintedCursor.length !== 1 ||
      paintedCursor[0][3] !== expectedText.at(-1)[3]
    )
      issue('wrong-native-painted-return-dialogue', row, {
        id: ids[0],
        marks: row.marks,
        expectedText,
        expectedPortraits,
      })
    return [
      {
        id,
        ids,
        slot,
        frame: row.id,
        atMs: row.atMs,
        confirmedAtMs: confirmation.down?.atMs,
        rawMarks: row.marks,
        marks: orderedInk(row.marks.map((mark) => dialogueInk(mark, locale))),
        view: witness(row),
      },
    ]
  })
}

export function inspectInnDoorReturnVillage(rows, pages, source, issue) {
  const { xiulanRect } = source
  const visible = rows.filter(
    (row) =>
      row.lit &&
      row.world.scene === 's004' &&
      (actor(row, 'e84') || overlaps(xiulanRect, [...row.world.camera, 320, 200])),
  )
  const xiulan = source.objects[84]
  assert.deepEqual(source.commands[4896].operands, [85, 0, 0])
  const incorrect = visible.find((row) => {
    const body = actor(row, 'e84')
    return !equal(body && [body.asset, body.position, body.facing, body.frame, body.rect], [
      xiulan.spriteNum,
      [1376, 944],
      'down',
      0,
      xiulanRect,
    ])
  })
  if (!visible.length || incorrect)
    issue('wrong-xiulan-native-facing-or-frame', incorrect ?? visible[0], {
      id: 'e84',
      actual: witness(incorrect),
      first: witness(visible[0]),
    })
  const standingWang = (row) => {
    const wang = actor(row, 'e76')
    return (
      wang?.asset === source.objects[76].spriteNum &&
      equal([wang.position, wang.facing, wang.frame], [[1360, 952], 'down', 0])
    )
  }
  const misposedWang = rows.find(
    (row) => row.lit && row.world.scene === 's004' && hasInk(row) && !standingWang(row),
  )
  if (misposedWang)
    issue('wrong-wang-first-visible-speaking-pose', misposedWang, {
      id: 'e76',
      actual: witness(misposedWang),
    })
  for (const page of pages.filter(({ id }) => id === 'wang-warning')) {
    const row = rows.find(({ id }) => id === page.frame)
    if (!actor(row, 'e84') || !standingWang(row))
      issue('missing-or-misplaced-return-dialogue-actor', row, {
        id: page.ids[0],
        actual: witness(row),
      })
  }
  return witness(visible[0])
}

/** The first clear frame and the declared control frame must expose the same clean approach. */
export function inspectInnDoorReturnClearance(rows, finalPage, marker, target, releaseAtMs, issue) {
  const terminal = rows.find(({ id }) => id === marker?.frameId)
  const source = rows.find(({ id }) => id === finalPage?.frame)
  if (!source || !terminal || !Number.isFinite(finalPage?.confirmedAtMs)) {
    issue('missing-native-final-warning-or-control', terminal, { id: 'wang-warning' })
    return null
  }
  const after = rows.filter(
    (row) =>
      row.id > source.id && row.atMs >= finalPage.confirmedAtMs && row.id <= terminal.id && row.lit,
  )
  const firstClean = after.find((row) => !hasInk(row))
  const retained = after.find(
    (row) => (row.id >= firstClean?.id || row.atMs >= releaseAtMs) && hasInk(row),
  )
  const leader = actor(terminal)
  const expected = foot(target.position)
  if (
    !terminal.lit ||
    terminal.fading ||
    terminal.atMs !== marker.atMs ||
    terminal.world?.scene !== target.scene ||
    !equal(leader?.position, expected) ||
    leader.facing !== target.facing ||
    !equal(terminal.world.camera, cameraAt(expected)) ||
    marker.facing !== target.facing ||
    !equal(marker.position, expected) ||
    hasInk(terminal) ||
    !firstClean ||
    retained
  )
    issue('dialogue-not-clean-at-inn-door-control', retained ?? terminal, {
      id: 'wang-warning',
      firstClean: witness(firstClean),
      terminal: witness(terminal),
    })
  return { firstClear: witness(firstClean), terminal: witness(terminal) }
}
