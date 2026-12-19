import { isDeepStrictEqual as equal } from 'node:util'
import { compareRenderedDialogue, dialogueLineWidth } from '../rendered-dialogue-comparison.mjs'
import { SUZHOU_ROUTE } from '../suzhou-arrival-route.mjs'
import {
  assetId,
  compactText,
  normalizeInk,
  occlusion,
  orderedCast,
  speakerName,
  visibleWorld,
} from './world-paint.mjs'

const expectedGamePageIp = [
  39619, 39631, 39840, 39846, 39847, 39853, 3201, 3204, 3542, 3487, 3492, 3497, 3500, 7009,
]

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

export function inspectPages(report, rows, trace, keys, groups, locale, resources, issue) {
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
    const cursors = painted.ink.filter(([kind]) => kind === 'cursor')
    const cursorValid = (mark, slot) => {
      if (!slot || slot.slot === 'center') return false
      const last = slot.lines.at(-1)
      const x = slot.portraitLayout ? (slot.slot === 'top' ? 96 : 20) : 44
      const y = (slot.slot === 'top' ? 26 : 126) + (slot.lines.length - 1) * 18
      return mark[2] === x + dialogueLineWidth(last) && mark[3] === y && mark[1] === 0
    }
    if (
      cursors.length !== Number(group.slot !== 'center') ||
      cursors.some((mark) => !cursorValid(mark, active))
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
      ink: normalizeInk(painted.ink, locale),
      cast: orderedCast(painted, engine, issue),
      occlusion: occlusion(painted, resources),
    }
    previousPage = witness
    return [witness]
  })
}

export function inspectClearWindows(rows, pages, keys, draws, trace, engine, issue) {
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
