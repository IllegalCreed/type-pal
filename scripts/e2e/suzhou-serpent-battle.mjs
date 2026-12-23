import assert from 'node:assert/strict'
import { checkEscapeDialogue, checkEscapeFlight } from './battle-enemy-escape-presentation.mjs'
import { dialogueCursorIssue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { battleEvents, stock } from './suzhou-battle-contract.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'

function flightSource(commands) {
  const original = commands.slice(41060, 41073)
  assert.deepEqual(
    original.filter(({ opcode }) => opcode === 105).map(({ operands }) => operands),
    [[0, 0, 0]],
  )
  assert.deepEqual(
    original
      .filter(({ op }) => op.startsWith('setDialogStyle'))
      .map(({ op, arg0 }) => [op, arg0 ?? null]),
    [
      ['setDialogStyleBottom', 5],
      ['setDialogStyleTop', 24],
      ['setDialogStyleTop', 90],
      ['setDialogStyleNarration', null],
    ],
  )
  assert.deepEqual(commands[8852].operands, [25, 0, 0])
  assert.deepEqual(
    commands.slice(8853, 8856).map(({ op, opcode, sceneId }) => [op, opcode ?? sceneId]),
    [
      ['raw', 119],
      ['raw', 109],
      ['loadScene', 38],
    ],
  )
  assert.deepEqual(
    [8861, 8863, 8864].map((index) => [commands[index].opcode, commands[index].operands[0]]),
    [
      [9, 16],
      [128, 0],
      [9, 6],
    ],
  )
  const lines = original.filter(({ op }) => op === 'showDialog').map(({ text }) => text)
  const next = commands
    .slice(8867, 8869)
    .map(({ text }) => text)
    .join('\n')
  assert.equal(lines.length, 5)
  return { pages: [lines.slice(0, 2).join('\n'), ...lines.slice(2)], next }
}

export function verifySerpentBattle(ctx, { commands }) {
  const { recording, steps, original, r, rows, save } = ctx
  const { one, of } = battleEvents(recording, r.engine)
  const prep = one('prepared'),
    isGame = r.engine === 'game'
  assert.deepEqual([prep.boss, prep.auto, prep.music], [true, false, isGame ? 47 : 'music.pal.047'])
  assert.deepEqual(of('rng'), [])
  const rendered = of('paint').filter((p) => p.surface === 'battle')
  const opening = rendered.find((p) => p.box)
  assert(opening && rendered.every((p) => p.ready === false), 'unexpected player command window')
  verifyEntryBands(of, one, opening)
  const trace = recording.flight
  battleEvents(trace, r.engine)
  const check = (name, actual, expected = true) => assert.deepEqual(actual, expected, name)
  const source = flightSource(commands),
    timing = {}
  const group = (k) => trace.events.filter((e) => e.kind === k)
  assert.deepEqual(
    group('contact').map((f) => [f.scene, f.owner, f.position]),
    [['s036', 'e602', [77, 6, 0]]],
  )
  const starts = group('battle-start')
  check(
    'actual team 25 and field 24',
    isGame
      ? starts.map(({ team, field, boss }) => [team, field, boss])
      : [starts.map(({ team }) => team), group('field').map(({ field }) => field)],
    isGame ? [[25, 24, true]] : [['team-25'], [24]],
  )
  check('no rule random draw before scripted exit', group('rng'), [])
  const paints = group('paint')
  const battle = paints.filter((frame) => frame.battle && frame.scene === 's036')
  const { pages, uniquePages } = checkEscapeDialogue({ battle, source, timing, check, isGame })
  const finalizations = group('finalize')
  const end = finalizations[0]
  check(
    'terminating outcome with no cash or experience',
    finalizations.map((event) =>
      isGame ? [event.outcome, event.resume, event.owner] : [event.outcome, event.rewards],
    ),
    isGame ? [['terminated', 8853, 602]] : [['enemyFled', { exp: 0, cash: 0 }]],
  )
  checkEscapeFlight({ battle, source, timing, check, group, uniquePages, end, isGame })
  const target = paints.find(
    ({ scene, box }) =>
      scene === 's037' &&
      box?.phase === (isGame ? 'waiting-page-key' : 'waiting-input') &&
      box.text === source.next,
  )
  const start = JSON.parse(original)
  const items = stock(start).map(({ itemId, count }) => [itemId, count])
  const party = [
    ['li-xiaoyao', ...(isGame ? [223, 163] : [222, 167]), 166],
    ['lin-yueru', 220, 80, 0],
  ]
  for (const f of [...battle, target]) {
    assert.deepEqual(
      [f.cash, f.items, f.party],
      [2196, items, f.battle ? party : party.slice(0, 1)],
    )
  }
  assert.deepEqual([target.battle, target.position, target.retained], [false, [76, 10, 0], []])
  assert.deepEqual(stock(save), stock(start))
  const keys = presses(
    { ...r, actions: r.actions.filter((a) => a.phase === 'serpent-flight') },
    steps.delivered,
    'confirm the fully drawn story page',
  )
  const prompts = r.pages.filter((p) => p.id === 'serpent-flight')
  assert.equal(keys.length, 3, 'exactly three player confirmations before the automatic exit')
  assert.deepEqual(
    prompts.map((p) => p.text),
    source.pages.slice(0, 3),
  )
  const groups = sourceDialogueGroups(commands, [{ scene: 's036', first: 41060, last: 41069 }])
  const frames = rows.filter((f) => f.effects.battle)
  const witnesses = []
  const captions = frames.filter((f) => f.slots[0]?.slot === 'narration')
  assert(
    captions.length && captions.at(-1).atMs - captions[0].atMs >= 1300,
    'short automatic escape notice',
  )
  witnesses.push({ id: 'escape-notice', frame: captions[0].id })
  for (const [i, p] of prompts.entries()) {
    const frame = frames.find((f) => f.id === p.readyFrame)
    const active = i === 1 ? groups.slice(0, 2) : [groups[i]]
    assert.equal(frame.dialogueWait, groups[i].slot)
    assert.deepEqual(frame.slots.find((s) => s.slot === groups[i].slot).lines.join('\n'), p.text)
    assert(
      frame.atMs <= keys[i].atMs &&
        keys[i].atMs < (uniquePages[i + 1] ?? group('sound').find((s) => s.id === 45)).atMs,
    )
    checkSlotInk(frame, active, isGame)
    witnesses.push({ id: `flight-${i}`, frame: frame.id })
  }
  for (const frame of frames) {
    assert.equal(dialogueCursorIssue(frame, frame.marks), null)
    if (frame.slots.length === 0) assert.equal(frame.marks.length, 0)
    else if (frame.slots[0].slot === 'narration') {
      assert.deepEqual(
        frame.slots.map((s) => s.lines),
        [[source.pages[3]]],
      )
      assert.equal(frame.dialogueWait, null)
      assert.deepEqual(frame.marks, [['text', source.pages[3], 72, 50]])
      if (!isGame) assert.deepEqual(frame.slots[0].ids, ['dlg.13134'])
    } else {
      const active =
        frame.slots.length === 2
          ? groups.slice(0, 2)
          : [groups[frame.slots[0].slot === 'bottom' ? 0 : 2]]
      checkSlotInk(frame, active, isGame)
    }
  }
  return {
    speech: pages,
    pages: groups.map((g, i) => ({ ids: g.rows.map((x) => x.id), atMs: prompts[i].atMs })),
    timing,
    witnesses,
  }
}
