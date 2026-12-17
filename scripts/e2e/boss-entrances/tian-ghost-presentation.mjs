import { isDeepStrictEqual } from 'node:util'
import { sourceDialogueText } from '../causal-recording-contract.mjs'
import { expectedDialoguePages, speaker, subtitle } from './dialogue.mjs'
import { returnedPosition } from './scenarios.mjs'
import { cameraAt, worldPosition } from './scene-geometry.mjs'

export function checkTianPresentation(
  spec,
  source,
  events,
  draws,
  { trigger, launch, entry, menu, won, control },
  game,
) {
  const issues = []
  const check = (rule, expected, actual) => {
    if (!isDeepStrictEqual(expected, actual)) issues.push({ rule, expected, actual })
  }
  const first = (kind) => events.find((event) => event.kind === kind)
  const choices = events.filter(({ kind }) => kind === 'jar-choice-drawn')
  const black = first('jar-black-drawn')
  const reveal = first('jar-reveal-drawn')
  const returned = first('tian-first-return-drawn')
  check(
    'default No and deliberate Yes',
    [false, true],
    choices.map(({ yes }) => yes),
  )
  const route = [trigger, ...choices, black, reveal, launch, won, returned, control]
  check(
    'opening, fully covered map, entry and first return order',
    true,
    route.every((event, i) => event && (!i || route[i - 1]?.order < event.order)),
  )
  const leader = worldPosition(returnedPosition(spec))
  const camera = cameraAt(leader)
  const y = game ? 4 : 7
  const party = [
    ['li-xiaoyao', game ? 2 : 'li-xiaoyao', 3, leader, [160, 112 + y]],
    ['lin-yueru', game ? 7 : 'lin-yueru', 0, [leader[0] + 16, leader[1] - 8], [176, 104 + y]],
  ]
  for (const [phase, frame] of [
    ['jar revealed', reveal],
    ['first return', returned],
  ]) {
    check(
      `${phase} scene, world position and camera`,
      [spec.scene, leader, camera],
      [frame?.scene, frame?.leader, frame?.camera],
    )
    check(
      `${phase} actual party sprites, frames and foot positions`,
      party,
      frame?.party
        ?.toSorted((a, b) => a.slot - b.slot)
        .map(({ id, spriteId, frame, world, foot }) => [id, spriteId, frame, world, foot]),
    )
    for (const [id, actor, facing, expectedFrame] of [
      ['e2432', source.tian.target, 'right', 9],
      ['e2433', source.tian.jar, 'down', 1],
    ]) {
      const actual = frame?.actors?.[id]
      check(
        `${phase} drawn ${id}`,
        [actor.asset, actor.position, facing, expectedFrame],
        actual && [actual.asset, actual.position, actual.facing, actual.frame],
      )
    }
  }
  const revival = events.filter(
    ({ kind, ip, op }) =>
      kind === 'script-op' && (game ? ip === source.tian.revive.ip : op === 'revivePartyAll'),
  )
  check(
    'one scripted revival before the first field draw',
    true,
    revival.length === 1 && won.order < revival[0].order && revival[0].order < returned?.order,
  )
  const fallenHp = won.party.map(({ hp }) => hp)
  const revivedHp = won.party.map(({ maxHP }, i) => {
    const hp = [0, 336][i]
    return hp === 0 ? Math.trunc((maxHP * source.tian.revive.tenths) / 10) : hp
  })
  const firstPaint = events.find(
    ({ kind, surface, order }) => kind === 'paint' && surface === 'world' && order > won.order,
  )
  check('terminal half-revival sees the actual casualty', [0, 336], fallenHp)
  check(
    'half-revival reaches the first drawn field and world control',
    [revivedHp, revivedHp],
    [firstPaint?.party.map(({ hp }) => hp), control.party.map(({ hp }) => hp)],
  )
  const finalField = events.find(
    ({ kind, order, actors }) =>
      kind === 'world-drawn' &&
      order > (returned?.order ?? won.order) &&
      actors.e2433?.frame === 1 &&
      !actors.e2432,
  )
  check('Tian disappears on the map while the open jar stays visible', true, Boolean(finalField))

  const lastAction = events.findLast(({ kind }) => kind === 'action')
  const pageState = ({ slot, speaker: name, portrait, portraitLayout, lines }) => ({
    slot,
    speaker: speaker(name),
    portrait,
    portraitLayout,
    lines: lines.map(subtitle).filter(Boolean),
  })
  const dialogue = [
    [
      'opening',
      source.pre,
      trigger,
      events.find(({ kind, band }) => kind === 'entry-band' && band === 1),
      'top',
    ],
    ['battle challenge', source.tian.hookIntro, entry, menu],
    ['battle termination', source.tian.hookEnd, lastAction, won],
    ['returned field', source.post, won, control],
  ].map(([phase, commands, from, until, initialSlot]) => {
    let at = from.atMs
    let earlier = []
    let group = []
    const pages = []
    const flush = () => {
      for (const page of expectedDialoguePages(group, initialSlot)) {
        const center = page.slot === 'center'
        const caption = {
          ...page,
          portraitLayout: page.portrait !== null,
          ...(center &&
            page.speaker && {
              speaker: null,
              lines: [`${page.speaker}∶`, ...page.lines],
            }),
        }
        earlier = [...earlier.filter(({ slot }) => slot !== page.slot), caption]
        pages.push(earlier)
      }
      group = []
      earlier = []
    }
    for (const command of commands) {
      if ([0x05, 0x0a].includes(command.opcode)) flush()
      else
        group.push(
          command.op === 'showDialog'
            ? { ...command, text: sourceDialogueText(command.text) }
            : command,
        )
    }
    flush()
    return {
      phase,
      pages: pages.map((expected, i) => {
        const witness = draws.find(
          ({ scene, atMs, slots }) =>
            scene === spec.scene &&
            atMs >= at &&
            atMs < until.atMs &&
            slots.length === expected.length &&
            expected.every((page) =>
              slots.some((slot) => isDeepStrictEqual(pageState(slot), page)),
            ),
        )
        if (witness) at = witness.atMs
        else issues.push({ rule: `${phase} draw ${i + 1} and retained slots`, expected })
        return { slots: expected, atMs: witness?.atMs }
      }),
    }
  })
  const lastWorldPage = dialogue[0].pages.at(-1).slots[0]
  const battleHandoff = events.find(
    ({ kind, atMs, surface, box }) =>
      kind === 'paint' &&
      surface === 'battle' &&
      atMs >= entry.atMs &&
      atMs < dialogue[1].pages[0].atMs &&
      box?.phase.startsWith('waiting') &&
      speaker(box.speaker) === lastWorldPage.speaker &&
      subtitle(box.text) === lastWorldPage.lines.join(''),
  )
  check(
    'the last field page is acknowledged after the native entry reveal',
    true,
    Boolean(battleHandoff),
  )
  return { issues, choices, black, reveal, returned, revival, dialogue, finalField, battleHandoff }
}
