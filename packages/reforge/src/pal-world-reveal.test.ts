import type { RuntimeCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import rows from './__tests__/pal-world-reveal.json' with { type: 'json' }
import { palPresentationHost } from './pal-presentation-host.js'
import { palStageBody } from './pal-scene-fixture.js'

// PAL opcode 0x50 holds each unit for 600 ms (zero means one). The fixture
// pairs the original addresses with the corresponding authored branch, so
// a move into another arm cannot be mistaken for the same recovery.
type RecoveryRow = (typeof rows)[number]
function locateFade(body: RuntimeCommand[], row: RecoveryRow) {
  if (!/^(?:\d+\/(?:then|else)\/)*\d+$/.test(row.path))
    throw new Error(`invalid recovery address ${row.path}`)
  const parts = row.path.split('/')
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
  const commands = parent.slice(start, recovery + (redraw ? 3 : 2))
  return { scene, commands, cellar, overnight }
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
  if (row.key === revivalRecoveryKey) {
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

test('药材失败与跟随对象仍在场分支不执行成功fade/recovery，恢复仍留在各自条件臂', async () => {
  const medicine = palPresentationHost('s052', { eligible: false })
  await medicine.install('e897', 'legacy-001')
  await medicine.activate('e897')
  for (let i = 0; i < 2; i++) {
    medicine.effects.length = 0
    await medicine.activate('e897')
    expect(medicine.effects.some((effect) => effect.command.kind === 'fade')).toBe(false)
  }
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
