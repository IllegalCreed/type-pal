import type { RuntimeCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import rows from './__tests__/pal-world-reveal.json' with { type: 'json' }
import { palPresentationHost } from './pal-presentation-host.js'
import { palStageBody } from './pal-scene-fixture.js'

// PAL opcode 0x50 holds each unit for 600 ms (zero means one). The fixture
// pairs the original addresses with the corresponding authored branch, so
// a move into another arm cannot be mistaken for the same recovery.
type RecoveryRow = (typeof rows)[number]
const clinicRecoveryKey = 's053/e904/c8-a962aeca50ea/main'
const river = 's100/e1837/default/initial'
const sickroom = 's124/e2208/default/initial'
const revisedPaths = new Map([
  [`${sickroom}/15`, { ip: 17380, path: '9' }],
  ['s081/hook/legacy-001/initial/54', { ip: 14869, path: '76' }],
  ['s081/hook/legacy-001/initial/89', { ip: 14935, path: '121' }],
  ['s097/e1785/default/initial/61', { ip: 13679, path: '65' }],
  ['s102/e1883/default/initial/40/then/14', { ip: 16503, path: '41/then/14' }],
])
function locateFade(body: RuntimeCommand[], row: RecoveryRow) {
  // 040 added redraws before both fades. Keep the receipt addresses, but
  // locate the two distinct blackouts in the actual foreground stage.
  if (row.key === clinicRecoveryKey) {
    const blackouts = body.flatMap((command, i) =>
      command.kind === 'fade' && command.dir === 'out' ? [{ i, ms: command.ms }] : [],
    )
    expect(blackouts.map(({ ms }) => ms)).toEqual([1800, 600])
    const wake = row.sourceFadeIp === 10461
    expect([row.path, row.sourceFadeIp, row.sourceFirstPresentationIp, row.anchor]).toEqual(
      wake
        ? ['3', 10461, 10465, { kind: 'clearDialog' }]
        : ['26', 10487, 10488, { kind: 'wait', ms: 40 }],
    )
    const fade = blackouts[wake ? 0 : 1]
    if (!fade) throw new Error('missing clinic blackout')
    return { parent: body, start: fade.i }
  }
  if (!/^(?:\d+\/(?:then|else)\/)*\d+$/.test(row.path))
    throw new Error(`invalid recovery address ${row.path}`)
  // Redraws and moving a handover behind the blackout change its index.
  // Keep the original source and branch as the key.
  const path = revisedPaths.get(`${row.key}/${row.path}`)
  if (path) expect(row.sourceFadeIp).toBe(path.ip)
  const parts = (path?.path ?? row.path).split('/')
  const index = Number(parts.pop())
  let current = body
  while (parts.length) {
    const command = current[Number(parts.shift())]
    const arm = parts.shift()
    if (command?.kind !== 'branch' || (arm !== 'then' && arm !== 'else') || !command[arm])
      throw new Error(`invalid arm ${row.key}/${row.path}`)
    current = command[arm]
  }
  return { parent: current, start: index }
}

const boardingRecoveryKey = 's005/e125/legacy-001/initial'
const revivalRecoveryKey = 's021/e396/default/initial'
const redrawHold = { kind: 'wait', ms: 100 }
const deer = { scene: 's048', entity: 'e796' }
const apprentice = { scene: 's052', entity: 'e897' }
const herbs = ['281', '283', '282']

// L10442 gives the escaping deer twelve world beats. The first L10448
// displacement is already visible on the first light frame.
function releaseBeats() {
  const step = (dx: number, dy: number) => [
    { kind: 'nudgeEntity', target: deer, dx, dy },
    { kind: 'animEntity', target: deer },
  ]
  return {
    covered: [
      { kind: 'clearDialog' },
      { kind: 'takeEntity', target: deer },
      { kind: 'setEntityFacing', target: deer, facing: 'left' },
      { kind: 'setEntityFrame', target: deer, frame: 0 },
      redrawHold,
      ...step(-8, -4),
    ],
    visible: [
      redrawHold,
      ...step(-11, -5),
      redrawHold,
      ...step(-13, -7),
      ...Array.from({ length: 9 }, () => [redrawHold, ...step(-16, -8)]).flat(),
      { kind: 'setEntityState', target: deer, state: 0 },
      { kind: 'releaseEntity', target: deer },
      {
        kind: 'dialog',
        cue: { rows: [{ text: 'dlg.3670' }], autoAdvance: 1400, slot: 'narration' },
      },
      { kind: 'setEntityState', target: { scene: 's052', entity: 'e887' }, state: 2 },
    ],
  }
}

// L10292 is one redraw even with a zero operand. L10293–10298 then
// exchange the ingredients in order and show the hot medicine reminder.
const brewing = {
  covered: [{ kind: 'clearDialog' }],
  visible: [
    redrawHold,
    ...herbs.map((itemId) => ({ kind: 'loseItem', itemId })),
    { kind: 'giveItem', itemId: '286' },
    { kind: 'dialog', cue: { rows: [{ text: 'dlg.3643' }, { text: 'dlg.3644' }], slot: 'top' } },
  ],
}

function baiheRecovery(row: RecoveryRow) {
  if (row.sourceFadeIp === 10439 || row.sourceFadeIp === 10291) {
    expect(row.anchor).toEqual(redrawHold)
    expect(row.outMs).toBe(600)
    expect(row.sourceFirstPresentationIp).toBe(row.sourceFadeIp === 10439 ? 10442 : 10292)
    return row.sourceFadeIp === 10439 ? releaseBeats() : brewing
  }
  if (row.key !== clinicRecoveryKey) return
  // L10465 clears on reveal. L10488 (0x09 with a zero operand) now
  // holds a full world beat before the second line, formerly 40 ms.
  const wake = row.sourceFadeIp === 10461
  const target = { scene: 's053', entity: 'e904' }
  const covered = wake
    ? [
        { kind: 'playMusic', asset: 'music.pal.055' },
        {
          kind: 'selectSceneHooks',
          scene: 's049',
          selection: { onEnter: { kind: 'use', value: 'c8-9d186873b205' } },
        },
        { kind: 'setEntityFacing', facing: 'down', target },
        { kind: 'setEntityFrame', frame: 1, target },
      ]
    : []
  const cue = wake
    ? {
        slot: 'top',
        portrait: { asset: 'portrait.pal.019', side: 'left' },
        rows: [{ text: 'dlg.3674' }],
      }
    : {
        portrait: { asset: 'portrait.pal.011', side: 'right' },
        rows: [{ text: 'dlg.3682' }, { text: 'dlg.3683' }],
      }
  return {
    covered,
    visible: [
      wake ? row.anchor : redrawHold,
      { kind: 'dialog', cue: { ...cue, speaker: 'spk.赵灵儿' } },
    ],
  }
}

// Both 027 receipts used clearDialog. It now runs under black, and a redraw
// separates each reveal from its own page. Keep the original PAL addresses.
function overnightRecovery(row: RecoveryRow) {
  if (row.key !== 's026/hook/legacy-001/initial') return
  expect(row.anchor).toEqual({ kind: 'clearDialog' })
  const night = row.sourceFadeIp === 6811
  expect([row.sourceFadeIp, row.sourceFirstPresentationIp]).toEqual(
    night ? [6811, 6815] : [6821, 6839],
  )
  return night
    ? {
        outMs: 1200,
        ambience: 'night',
        cue: {
          slot: 'center',
          rows: [2484, 2485, 2486, 2487].map((id) => ({ text: `dlg.${id}` })),
        },
      }
    : {
        outMs: 600,
        ambience: 'day',
        cue: {
          speaker: 'spk.刘晋元',
          portrait: { asset: 'portrait.pal.040', side: 'right' },
          rows: [{ text: 'dlg.2489' }],
        },
      }
}

// Fragment 018 gives each visible hatch step its own hold after the reveal.
const cellarRecoveryKeys = new Set(['s001/e7/default/initial', 's001/e7/legacy-001/initial'])
const cellarCover: Extract<RuntimeCommand, { kind: 'repeat' }> = {
  kind: 'repeat',
  count: 4,
  body: [
    { dx: -4, dy: -2, kind: 'nudgeEntity', target: { scene: 's001', entity: 'e8' } },
    { kind: 'animEntity', target: { scene: 's001', entity: 'e8' } },
    { kind: 'wait', ms: 100 },
  ],
}

function segment(row: RecoveryRow) {
  const [scene, entity, behavior, stage] = row.key.split('/')
  if (!scene || !entity || !behavior || !stage) throw new Error('invalid receipt key')
  const cellar = cellarRecoveryKeys.has(row.key)
  const overnight = overnightRecovery(row)
  const redraw = row.key === revivalRecoveryKey || overnight !== undefined
  const { parent, start } = locateFade(palStageBody(scene, entity, behavior, stage), row)
  const fade = parent[start]
  if (fade?.kind !== 'fade' || fade.dir !== 'out')
    throw new Error(`source out shifted ${row.key}/${row.path}`)
  const recovery = parent.findIndex((command, index) => index > start && command.kind === 'fade')
  expect(parent[recovery], row.key).toEqual({ kind: 'fade', dir: 'in', ms: 600 })
  if (row.anchor === null) expect(parent).toHaveLength(recovery + 1)
  else if (cellar) expect(parent[recovery + 1]).toEqual(cellarCover)
  const baihe = baiheRecovery(row)
  const tail = baihe?.visible.length ?? (row.key === river ? 3 : redraw ? 2 : 1)
  const commands = parent.slice(start, recovery + 1 + tail)
  return { scene, commands, cellar, overnight, baihe }
}

test('35 个恢复位置各有独立的场景步骤与条件臂地址', () => {
  expect(new Set(rows.map((row) => `${row.key}/${row.path}`)).size).toBe(35)
  expect(rows).toHaveLength(35)
})

test.each(
  rows,
)('$key/$path actual compiler and fade driver uncover before its specific next action', async (row) => {
  if (row.key === boardingRecoveryKey) {
    const run = palPresentationHost('s005')
    await run.install('e125', 'legacy-001')
    expect(await run.activate('e125')).toBe(true)

    const firstDialogue = run.effects.findIndex(({ command }) => command.kind === 'dialog')
    expect(firstDialogue).toBeGreaterThan(0)
    expect(run.effects[firstDialogue - 1]).toEqual({
      command: { kind: 'wait', ms: 100 },
      opacity: 0,
    })
    const firstRide = run.effects.findIndex(({ command }) => command.kind === 'ride')
    expect(firstRide).toBeGreaterThan(firstDialogue)
    expect(run.effects[firstRide - 1]).toEqual({ command: { kind: 'wait', ms: 300 }, opacity: 0 })
    // Fragment 024 clears the farewell during blackout and then sails with the deck visible.
    const sequence = run.effects.filter(({ command }) =>
      ['fade', 'clearDialog', 'ride', 'loadScene'].includes(command.kind),
    )
    expect(sequence).toEqual([
      { command: { kind: 'clearDialog' }, opacity: 0 },
      { command: { kind: 'clearDialog' }, opacity: 0 },
      { command: { kind: 'fade', dir: 'out', ms: 600 }, opacity: 0 },
      { command: { kind: 'clearDialog' }, opacity: 1 },
      { command: { kind: 'fade', dir: 'in', ms: 700 }, opacity: 1 },
      {
        command: {
          kind: 'ride',
          speed: 'slow',
          target: { scene: 's005', entity: 'e126' },
          to: { col: 96.25, row: 36, height: 0 },
        },
        opacity: 0,
      },
      { command: { kind: 'fade', dir: 'out', ms: 600 }, opacity: 0 },
      { command: { kind: 'loadScene', scene: 's021' }, opacity: 1 },
    ])
    return
  }
  const source = segment(row)
  const run = palPresentationHost(source.scene)
  await run.runtime.runCommands(source.commands, { signal: run.controller.signal })
  expect(
    run.effects.filter((effect) => effect.command.kind === 'fade').map((effect) => effect.command),
  ).toEqual([
    {
      kind: 'fade',
      dir: 'out',
      ms: row.outMs,
    },
    { kind: 'fade', dir: 'in', ms: 600 },
  ])
  const after = run.effects.findIndex(
    (effect) => effect.command.kind === 'fade' && effect.command.dir === 'in',
  )
  const revealed = run.effects.slice(after + 1)
  if (source.baihe) {
    expect(run.effects).toEqual([
      { command: { kind: 'fade', dir: 'out', ms: row.outMs }, opacity: 0 },
      ...source.baihe.covered.map((command) => ({ command, opacity: 1 })),
      { command: { kind: 'fade', dir: 'in', ms: 600 }, opacity: 1 },
      ...source.baihe.visible.map((command) => ({ command, opacity: 0 })),
    ])
  } else if (row.key === revivalRecoveryKey) {
    // L_6105–6110: set pose 16 and clear the fainting line under black. Reveal
    // the scene for one redraw beat before the two-line waking narration.
    expect(row.anchor).toEqual({ kind: 'clearDialog' })
    expect(run.effects).toEqual([
      { command: { kind: 'fade', dir: 'out', ms: 1800 }, opacity: 0 },
      { command: { kind: 'setPartyFacing', facing: 'down', gesture: 16 }, opacity: 1 },
      { command: row.anchor, opacity: 1 },
      { command: { kind: 'fade', dir: 'in', ms: 600 }, opacity: 1 },
      { command: redrawHold, opacity: 0 },
      {
        command: {
          kind: 'dialog',
          cue: { slot: 'top', rows: [{ text: 'dlg.2135' }, { text: 'dlg.2136' }] },
        },
        opacity: 0,
      },
    ])
  } else if (source.overnight) {
    const { outMs, ambience, cue } = source.overnight
    expect(run.effects[0]).toEqual({ command: { kind: 'fade', dir: 'out', ms: outMs }, opacity: 0 })
    expect(run.effects[1]).toEqual({ command: row.anchor, opacity: 1 })
    expect(run.effects[after - 1]?.command).toEqual({ kind: 'setAmbience', ambience })
    for (const effect of run.effects.slice(1, after + 1)) expect(effect.opacity).toBe(1)
    expect(revealed).toEqual([
      { command: redrawHold, opacity: 0 },
      { command: { kind: 'dialog', cue }, opacity: 0 },
    ])
  } else if (source.cellar) {
    expect(revealed.map((effect) => effect.command)).toEqual(
      Array.from({ length: cellarCover.count }).flatMap(() => cellarCover.body),
    )
  } else if (row.key === river || row.key === sickroom) {
    const target = (id: number) => ({ scene: source.scene, entity: `e${id}` })
    const state = (id: number, value: number) => ({
      kind: 'setEntityState',
      state: value,
      target: target(id),
    })
    // L17372–79 set up the bedside actors before the old image fades.
    // L20370–78 move the river party to shore. Show neither move under light.
    const covered =
      row.key === river
        ? [
            { kind: 'nudgeEntity', dx: 0, dy: -48, target: target(1834) },
            { kind: 'nudgeEntity', dx: 16, dy: -56, target: target(1837) },
            state(1835, 0),
            state(1836, 0),
            state(1814, 2),
            state(1815, 2),
            { kind: 'setParty', members: ['li-xiaoyao', 'lin-yueru'] },
            { kind: 'teleportParty', pos: { col: 35, row: 11, height: 0 } },
            { kind: 'setPartyFacing', facing: 'down' },
          ]
        : [
            state(2208, 0),
            state(2206, 0),
            state(2209, 1),
            { kind: 'setEntityFrame', frame: 2, target: target(2209) },
            state(2210, 1),
            state(2211, 1),
            { kind: 'teleportParty', pos: { col: 64, row: 9, height: 0 } },
            { kind: 'setPartyFacing', facing: 'up' },
            { kind: 'setParty', members: ['lin-yueru'] },
          ]
    expect(run.effects.slice(1, after)).toEqual(covered.map((command) => ({ command, opacity: 1 })))
    expect(row.anchor).toEqual({ kind: 'wait', ms: 400 })
    if (row.key === river) {
      // L20379 redraws the shore on the first of ten ticks. The remaining
      // nine precede the switch from the floating to the standing swordsman.
      expect([row.sourceFadeIp, row.sourceFirstPresentationIp]).toEqual([20369, 20379])
      expect(revealed).toEqual([
        { command: { kind: 'wait', ms: 900 }, opacity: 0 },
        { command: state(1837, 0), opacity: 0 },
        { command: state(1838, 2), opacity: 0 },
      ])
    } else {
      expect(row.sourceFirstPresentationIp).toBe(17381)
      expect(revealed).toEqual([{ command: row.anchor, opacity: 0 }])
    }
  } else if (row.sourceFadeIp === 14935) {
    // L14942 waits twelve world beats.
    expect(row.anchor).toEqual({ kind: 'wait', ms: 480 })
    expect(revealed).toEqual([{ command: { kind: 'wait', ms: 1200 }, opacity: 0 }])
  } else if (row.anchor !== null) expect(run.effects[after + 1]?.command).toEqual(row.anchor)
  for (const effect of revealed) expect(effect.opacity).toBe(0)
  expect(run.fade.value).toBe(0)
})

test.each(
  rows,
)('$key/$path aborted blackout cannot execute success recovery or subsequent scene actions', async (row) => {
  if (row.key === boardingRecoveryKey) {
    const run = palPresentationHost('s005', {
      beforeEffect: (command, _opacity, controller) => {
        if (command.kind === 'fade' && command.dir === 'out') controller.abort()
      },
    })
    await run.install('e125', 'legacy-001')
    await expect(run.activate('e125')).rejects.toMatchObject({ name: 'AbortError' })
    expect(run.effects.filter(({ command }) => command.kind === 'dialog')).toHaveLength(4)
    expect(
      run.effects.filter(({ command }) =>
        ['fade', 'clearDialog', 'teleportParty', 'ride', 'loadScene'].includes(command.kind),
      ),
    ).toEqual([
      { command: { kind: 'clearDialog' }, opacity: 0 },
      { command: { kind: 'clearDialog' }, opacity: 0 },
    ])
    expect(run.fade.value).toBe(0)
    return
  }
  const source = segment(row)
  const run = palPresentationHost(source.scene, {
    beforeEffect: (command, _opacity, controller) => {
      if (command.kind === 'fade' && command.dir === 'out') controller.abort()
    },
  })
  await expect(
    run.runtime.runCommands(source.commands, { signal: run.controller.signal }),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(run.effects).toEqual([])
})

test('药材不足时每次重新核对，补齐后才煎药还权', async () => {
  const first = palPresentationHost('s052')
  await first.install('e897', 'legacy-001')
  await first.activate('e897')
  // The prescription ends in another room. Return to the courtyard with
  // the same saved script cursor and a fresh presentation driver.
  const checked: string[] = []
  const run = palPresentationHost('s052', {
    restoredWorld: first.world,
    hasItem(itemId, count) {
      checked.push(itemId)
      return first.world.inventory.some((item) => item.itemId === itemId && item.count >= count)
    },
  })
  const say = (id: number) => ({
    kind: 'dialog',
    cue: {
      speaker: 'spk.煎药童子',
      slot: 'top',
      rows: [{ text: `dlg.${id}` }, { text: `dlg.${id + 1}` }],
    },
  })
  const release = { kind: 'releaseEntity', target: apprentice }
  // Both L10326 and L10331 restart at L10281, including repeated failures.
  for (const available of [0, 0, 1, 2, 3]) {
    run.world.inventory = herbs.slice(0, available).map((itemId) => ({ itemId, count: 1 }))
    checked.length = 0
    run.effects.length = 0
    expect(await run.activate('e897')).toBe(true)
    expect(checked).toEqual(herbs.slice(0, available + 1))
    if (available < herbs.length) {
      expect(run.effects).toEqual(
        [
          { kind: 'takeEntity', target: apprentice },
          say(3639),
          { kind: 'clearDialog' },
          redrawHold,
          say(available === 0 ? 3655 : 3658),
          release,
        ].map((command) => ({ command, opacity: 0 })),
      )
    }
  }
  const commands = run.effects.map((e) => e.command)
  expect(commands.slice(5, 8)).toEqual([
    { kind: 'fade', dir: 'out', ms: 600 },
    ...brewing.covered,
    { kind: 'fade', dir: 'in', ms: 600 },
  ])
  expect(commands.slice(8, 8 + brewing.visible.length)).toEqual(brewing.visible)
  expect(commands.slice(-2)).toEqual([
    { kind: 'setParty', members: ['li-xiaoyao', 'lin-yueru'] },
    release,
  ])
  expect(run.fade.value).toBe(0)
})

test('跟随对象仍在场分支不执行成功fade/recovery，恢复仍留在各自条件臂', async () => {
  const followerPresent = palPresentationHost('s102')
  await followerPresent.runtime.runCommands(
    [{ kind: 'setEntityState', target: { scene: 's102', entity: 'e1882' }, state: 1 }],
    { signal: followerPresent.controller.signal },
  )
  followerPresent.effects.length = 0
  // This test isolates fade recovery; the complete hired/unhired route is covered
  // by pal-story-corrections.test.ts. Locate the source condition semantically.
  const condition = palStageBody('s102', 'e1883', 'default', 'initial').find(
    (command) =>
      command.kind === 'branch' &&
      command.cond.kind === 'entityState' &&
      command.cond.target.entity === 'e1882',
  )
  if (!condition || condition.kind !== 'branch') throw new Error('conditional root shifted')
  await followerPresent.runtime.runCommands([condition], {
    signal: followerPresent.controller.signal,
  })
  expect(followerPresent.effects.some((effect) => effect.command.kind === 'fade')).toBe(false)
})
