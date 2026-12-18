import type { RuntimeCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import { gov3Body, gov3Runtime, gov3SubBody } from './pal-gov3-content-harness.js'
import receipts from './pal-gov3-content-world-recovery-receipt.json' with { type: 'json' }

interface RecoveryRow {
  key: string
  beforePath: string
  sourceFadeIp: number
  sourceFirstPresentationIp: number
  recoveryBeforeIndex: number
  anchor: unknown
}
const rows: RecoveryRow[] = []
for (const file of receipts.receipts) for (const row of file.rows) rows.push(row)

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

type RecoveryLocator = RecoveryRow & { pageRows?: { text: string }[] }

// A second fade-out supersedes the first curtain before the eventual reveal.
function matchesRecovery(body: RuntimeCommand[], out: number, locator: RecoveryLocator): boolean {
  const next = body.findIndex((cmd, index) => index > out && cmd.kind === 'fade')
  const fade = body[next]
  const page = body[next + 2]
  return (
    fade?.kind === 'fade' &&
    fade.dir === 'in' &&
    JSON.stringify(body[next + 1]) === JSON.stringify(locator.anchor) &&
    (locator.pageRows === undefined ||
      (page?.kind === 'dialog' &&
        JSON.stringify(page.cue.rows) === JSON.stringify(locator.pageRows)))
  )
}

function locateRecoveryParent(body: RuntimeCommand[], row: RecoveryLocator) {
  try {
    return gov3SubBody(body, row.beforePath)
  } catch {
    // Author fixes can move the enclosing branch. Preserve the historical receipt;
    // recover only a unique out/in pair with its independently recorded next action.
    const candidates: { body: RuntimeCommand[]; index: number }[] = []
    function visit(commands: RuntimeCommand[]) {
      for (const [index, command] of commands.entries()) {
        if (command.kind === 'fade' && command.dir === 'out') {
          if (matchesRecovery(commands, index, row)) candidates.push({ body: commands, index })
        }
        if (command.kind === 'branch') {
          visit(command.then)
          visit(command.else ?? [])
        }
        if (command.kind === 'confirm') {
          visit(command.onYes)
          visit(command.onNo)
        }
        if (command.kind === 'loop' || command.kind === 'repeat') visit(command.body)
      }
    }
    visit(body)
    expect(candidates, `unique relocated recovery parent ${row.key}`).toHaveLength(1)
    return candidates[0]!
  }
}

function segment(row: (typeof rows)[number]) {
  const [scene, entity, behavior, stage] = row.key.split('/')
  if (!scene || !entity || !behavior || !stage) throw new Error('invalid receipt key')
  const cellar = cellarRecoveryKeys.has(row.key)
  const overnight = overnightRecovery(row)
  const redraw = row.key === revivalRecoveryKey || overnight !== undefined
  const locator = {
    ...row,
    anchor: cellar ? cellarCover : redraw ? redrawHold : row.anchor,
    pageRows: overnight?.cue.rows,
  }
  const point = locateRecoveryParent(gov3Body(scene, entity, behavior, stage), locator)
  // Choreography can insert commands before an old receipt's offset. A stale
  // locator must resolve to one out/in pair with the independently recorded anchor.
  const parent = point.body
  const peers =
    receipts.receipts
      .find((file) => file.scene === scene)
      ?.rows.filter(
        (other) =>
          other.key === row.key &&
          other.beforePath.split('/').slice(0, -1).join('/') ===
            row.beforePath.split('/').slice(0, -1).join('/'),
      ) ?? []
  const before = peers.filter(
    (other) => Number(other.beforePath.split('/').at(-1)) < point.index,
  ).length
  let start = point.index + before
  const located = parent[start]
  if (cellar || redraw || located?.kind !== 'fade' || located.dir !== 'out') {
    const candidates = parent.flatMap((command, index) => {
      if (command.kind !== 'fade' || command.dir !== 'out') return []
      return matchesRecovery(parent, index, locator) ? [index] : []
    })
    expect(candidates, `unique recorded recovery anchor ${row.key}`).toHaveLength(1)
    start = candidates[0]!
  }
  const fade = parent[start]
  if (fade?.kind !== 'fade' || fade.dir !== 'out')
    throw new Error(`source out shifted ${row.key}/${row.beforePath}`)
  const recovery = parent.findIndex(
    (command, index) => index > start && command.kind === 'fade' && command.dir === 'in',
  )
  const end = recovery >= 0 ? recovery + (redraw ? 3 : 2) : row.recoveryBeforeIndex + 1
  return { scene, commands: parent.slice(start, end), recovery, cellar, overnight }
}

test('Content接收的恢复点为三十五条，Motion四条和RNG首帧依赖不计为本包通过', () =>
  expect(rows).toHaveLength(35))

test.each(
  rows,
)('$key/$beforePath actual compiler and fade driver uncover before its specific next action', async (row) => {
  if (row.key === boardingRecoveryKey) {
    const run = gov3Runtime('s005')
    await run.install('e125', 'legacy-001')
    await run.activate('e125')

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
  expect(source.recovery).toBeGreaterThanOrEqual(0)
  const run = gov3Runtime(source.scene)
  await run.runtime.runCommands(source.commands, { signal: run.controller.signal })
  expect(
    run.effects.filter((effect) => effect.command.kind === 'fade').map((effect) => effect.command),
  ).toEqual([
    {
      kind: 'fade',
      dir: 'out',
      ms: source.commands[0]?.kind === 'fade' ? source.commands[0].ms : undefined,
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
  } else if (
    row.anchor !== null &&
    typeof row.anchor === 'object' &&
    Reflect.get(row.anchor, 'kind') !== 'repeat'
  )
    expect(run.effects[after + 1]?.command).toEqual(row.anchor)
  for (const effect of revealed) expect(effect.opacity).toBe(0)
  expect(run.fade.value).toBe(0)
})

test.each(
  rows,
)('$key/$beforePath aborted blackout cannot execute success recovery or subsequent scene actions', async (row) => {
  if (row.key === boardingRecoveryKey) {
    const run = gov3Runtime('s005', {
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
  const run = gov3Runtime(source.scene, {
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
  const medicine = gov3Runtime('s052', { eligible: false })
  await medicine.install('e897', 'legacy-001')
  await medicine.activate('e897')
  for (let i = 0; i < 2; i++) {
    medicine.effects.length = 0
    await medicine.activate('e897')
    expect(medicine.effects.some((effect) => effect.command.kind === 'fade')).toBe(false)
  }
  const followerPresent = gov3Runtime('s102')
  await followerPresent.runtime.runCommands(
    [{ kind: 'setEntityState', target: { scene: 's102', entity: 'e1882' }, state: 1 }],
    { signal: followerPresent.controller.signal },
  )
  followerPresent.effects.length = 0
  // This test isolates fade recovery; the complete hired/unhired route is covered
  // by pal-story-corrections.test.ts. Locate the source condition semantically.
  const condition = gov3Body('s102', 'e1883', 'default', 'initial').find(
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
