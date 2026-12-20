// @vitest-environment jsdom
import { type ActorConditionSeed, type StartWorld, validateStartWorld } from '@type-pal/content'
import { act } from 'react'
import { expect, test } from 'vitest'
import {
  applyHistoryAction,
  buttonByText as button,
  typeDraft as input,
} from '../__tests__/form-gestures.js'
import {
  AddPoisonCommand,
  CopyActorCommand,
  SetStartupEntriesCommand,
  UpdateLocaleCommand,
} from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  clickButton,
  clickCheckboxByLabel,
  fieldControlByLabel,
  inputByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import {
  conditionCheckbox,
  installProjectWorkbench,
  nextAnimationFrame,
} from './__tests__/project-workbench-fixture.js'

const ui = installProjectWorkbench()

function defaultWorld(session: EditSession): StartWorld {
  const { defaultEntryId, entryPoints } = session.getState().manifest
  const entry = entryPoints.find(({ id }) => id === defaultEntryId)
  if (!entry) throw new Error('seed project has no startup entry')
  return entry.startWorld
}

function seedStartup(session: EditSession, patch: Partial<StartWorld>): void {
  const { defaultEntryId, entryPoints } = session.getState().manifest
  session.dispatch(
    new SetStartupEntriesCommand({
      defaultEntryId,
      entryPoints: entryPoints.map((entry) =>
        entry.id === defaultEntryId
          ? { ...entry, startWorld: { ...entry.startWorld, ...patch } }
          : entry,
      ),
    }),
  )
}

async function mount(session: EditSession) {
  assertProjectSaveValid(session.getState())
  await ui.render('entrypoint', session)
}

const resistanceLabel = '带入下一场战斗的临时毒抗'

async function openConditions(actorName: string): Promise<HTMLElement> {
  await clickButton(ui.host, `编辑${actorName}开局当前状态`)
  const dialog = ui.host.querySelector<HTMLElement>('.actor-condition-dialog')
  if (!dialog) throw new Error(`No startup conditions dialog for ${actorName}`)
  return dialog
}

test('setting temporary poison resistance commits one author edit and restores its value when reopened', async () => {
  const session = new EditSession(ui.state())
  const history = session.getHistoryVersion()
  await mount(session)

  const dialog = await openConditions('主角')
  await clickCheckboxByLabel(dialog, resistanceLabel)
  const bonus = fieldControlByLabel<HTMLInputElement>(dialog, '加值')
  expect(bonus.value).toBe('1')
  await setInputValue(bonus, '3')
  await clickButton(dialog, '保存当前状态')

  expect(session.getHistoryVersion()).toBe(history + 1)
  expect(defaultWorld(session).seedConditions).toEqual({ hero: { poisonResistance: 3 } })
  expect(ui.host.querySelector('.project-party-condition-summary')?.textContent).toContain(
    '临时毒抗 +3',
  )
  const reopened = await openConditions('主角')
  expect(fieldControlByLabel<HTMLInputElement>(reopened, resistanceLabel).checked).toBe(true)
  expect(fieldControlByLabel<HTMLInputElement>(reopened, '加值').value).toBe('3')
  await clickButton(reopened, '取消')
  assertProjectSaveValid(session.getState())
})

test('clearing temporary poison resistance removes only that field and undo restores it', async () => {
  const session = new EditSession(ui.state())
  const conditions = {
    hero: { statuses: [{ status: 'confused' as const, turns: 3 }], poisonResistance: 3 },
  }
  seedStartup(session, { seedConditions: conditions })
  const history = session.getHistoryVersion()
  await mount(session)

  const dialog = await openConditions('主角')
  expect(fieldControlByLabel<HTMLInputElement>(dialog, resistanceLabel).checked).toBe(true)
  await clickCheckboxByLabel(dialog, resistanceLabel)
  await clickButton(dialog, '保存当前状态')
  expect(defaultWorld(session).seedConditions).toEqual({
    hero: { statuses: [{ status: 'confused', turns: 3 }] },
  })
  expect(ui.host.textContent).not.toContain('临时毒抗 +')
  expect(session.getHistoryVersion()).toBe(history + 1)
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(defaultWorld(session).seedConditions).toEqual(conditions)
  assertProjectSaveValid(session.getState())
})

test('clearing every initial condition removes the empty seed and can be undone as one edit', async () => {
  const session = new EditSession(ui.state())
  session.dispatch(new AddPoisonCommand(1, '赤蝎粉'))
  const conditions = {
    hero: {
      poisonIds: [1],
      statuses: [{ status: 'confused' as const, turns: 5 }],
      poisonResistance: 2,
    },
  }
  seedStartup(session, { seedConditions: conditions })
  const history = session.getHistoryVersion()
  await mount(session)

  const dialog = await openConditions('主角')
  await clickCheckboxByLabel(dialog, '赤蝎粉（1）')
  const confusion = conditionCheckbox(dialog, '混乱 ·')
  await act(async () => confusion.click())
  await clickCheckboxByLabel(dialog, resistanceLabel)
  await clickButton(dialog, '保存当前状态')

  expect(defaultWorld(session).seedConditions).toBeUndefined()
  expect(session.getHistoryVersion()).toBe(history + 1)
  expect(ui.host.querySelector('.project-party-condition-summary')?.textContent).toContain(
    '无临时状态',
  )
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(defaultWorld(session).seedConditions).toEqual(conditions)
  assertProjectSaveValid(session.getState())
})

test('saving an unchanged initial condition keeps its original state and history version', async () => {
  const session = new EditSession(ui.state())
  session.dispatch(new AddPoisonCommand(1, '赤蝎粉'))
  seedStartup(session, {
    seedConditions: {
      hero: {
        poisonIds: [1],
        statuses: [{ status: 'confused', turns: 5 }],
        poisonResistance: 2,
      },
    },
  })
  const before = session.getState()
  const history = session.getHistoryVersion()
  await mount(session)

  const dialog = await openConditions('主角')
  await clickButton(dialog, '保存当前状态')
  expect(ui.host.querySelector('.actor-condition-dialog')).toBeNull()
  expect(session.getState()).toBe(before)
  expect(session.getHistoryVersion()).toBe(history)
})

function addPartyActor(session: EditSession, id: string): void {
  session.dispatch(new UpdateLocaleCommand('name.guard', '护卫'))
  session.dispatch(new CopyActorCommand('hero', id, 'name.guard'))
  seedStartup(session, {
    party: ['hero', id],
    seedConditions: { hero: { poisonResistance: 2 } },
  })
}

test('an actor with a legal constructor ID opens an empty condition editor before they have a seed', async () => {
  const session = new EditSession(ui.state())
  addPartyActor(session, 'constructor')
  const history = session.getHistoryVersion()
  await mount(session)

  const dialog = await openConditions('护卫')
  expect(fieldControlByLabel<HTMLInputElement>(dialog, resistanceLabel).checked).toBe(false)
  await clickCheckboxByLabel(dialog, resistanceLabel)
  await clickButton(dialog, '保存当前状态')
  expect(defaultWorld(session).seedConditions).toEqual({
    hero: { poisonResistance: 2 },
    constructor: { poisonResistance: 1 },
  })
  expect(session.getHistoryVersion()).toBe(history + 1)
  assertProjectSaveValid(session.getState())
})

test('a legal __proto__ actor ID retains their own HP and conditions through undo and redo', async () => {
  const session = new EditSession(ui.state())
  addPartyActor(session, '__proto__')
  const history = session.getHistoryVersion()
  await mount(session)

  const hp = inputByAriaLabel<HTMLInputElement>(ui.host, '__proto__ 开局当前 HP，留空继承 100')
  await setInputValue(hp, '67')
  expect(defaultWorld(session).seedStats).toEqual({ ['__proto__']: { hp: 67 } })
  const dialog = await openConditions('护卫')
  await clickCheckboxByLabel(dialog, resistanceLabel)
  await clickButton(dialog, '保存当前状态')
  expect(defaultWorld(session).seedConditions).toEqual({
    hero: { poisonResistance: 2 },
    ['__proto__']: { poisonResistance: 1 },
  })
  expect(session.getHistoryVersion()).toBe(history + 2)
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(defaultWorld(session).seedConditions).toEqual({ hero: { poisonResistance: 2 } })
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(Object.hasOwn(defaultWorld(session).seedConditions ?? {}, '__proto__')).toBe(true)
  assertProjectSaveValid(session.getState())
})

test('开局状态在聚合弹窗内编辑，取消零命令、保存单命令并可 undo/redo', async () => {
  const state = ui.state()
  state.poisons = [{ id: 7, name: '赤毒', curability: 'common', color: 0 }]
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  const trigger = ui.host.querySelector<HTMLButtonElement>('[aria-label="编辑主角开局当前状态"]')!
  await act(async () => trigger.focus())
  await act(async () => trigger.click())
  await nextAnimationFrame()
  let dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  expect(dialog.textContent).toContain('赤毒（7）')
  expect(dialog.textContent).toContain('护体 · 受到的物理与法术伤害减半。')
  expect(dialog.textContent).not.toContain('傀儡')

  await act(async () => conditionCheckbox(dialog, '赤毒').click())
  await act(async () => conditionCheckbox(dialog, '护体').click())
  expect(session.getHistoryVersion()).toBe(0)
  const turns = dialog.querySelector<HTMLInputElement>(
    '.actor-condition-status-row input[type="number"]',
  )!
  await input(turns, '9')
  await act(async () =>
    turns.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  await act(async () => turns.blur())
  expect(session.getHistoryVersion()).toBe(0)
  await act(async () => button(dialog, '取消').click())
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(0)
  expect(document.activeElement).toBe(trigger)

  await act(async () => trigger.click())
  await nextAnimationFrame()
  dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  expect(conditionCheckbox(dialog, '赤毒').checked).toBe(false)
  expect(conditionCheckbox(dialog, '护体').checked).toBe(false)
  await act(async () => conditionCheckbox(dialog, '赤毒').click())
  await act(async () => conditionCheckbox(dialog, '护体').click())
  const savedTurns = dialog.querySelector<HTMLInputElement>(
    '.actor-condition-status-row input[type="number"]',
  )!
  await input(savedTurns, '9')
  await act(async () =>
    savedTurns.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  await act(async () => savedTurns.blur())
  await act(async () => button(dialog, '保存当前状态').click())
  expect(session.getHistoryVersion()).toBe(1)
  expect(defaultWorld(session).seedConditions).toEqual({
    hero: {
      poisonIds: [7],
      statuses: [{ status: 'protect', turns: 9 }],
    },
  })

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(defaultWorld(session).seedConditions).toBeUndefined()
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(defaultWorld(session).seedConditions).toEqual({
    hero: {
      poisonIds: [7],
      statuses: [{ status: 'protect', turns: 9 }],
    },
  })

  expect(ui.host.textContent).toContain('赤毒')
  expect(ui.host.textContent).toContain('护体 9 回合')
})

test('未知当前状态必须显式清理，保存以一条命令修复原始值', async () => {
  const state = ui.state()

  // 这是修复入口的损坏内存数据，不能作为合法的工程夹具加载。
  const world = state.manifest.entryPoints[0]!.startWorld
  const heroSeed: ActorConditionSeed = {}
  Reflect.set(heroSeed, 'statuses', [{ status: 'legacy-status', turns: 3 }])
  world.seedConditions = { hero: heroSeed }
  expect(() => validateStartWorld(world)).toThrow(/status|状态/i)
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  expect(ui.host.textContent).toContain('未知状态 legacy-status')
  await act(async () =>
    ui.host.querySelector<HTMLButtonElement>('[aria-label="编辑主角开局当前状态"]')!.click(),
  )
  await nextAnimationFrame()
  const dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  const save = button(dialog, '保存当前状态')
  expect(save.disabled).toBe(true)
  expect(dialog.textContent).toContain('保存前请移除')
  await act(async () => button(dialog, '移除').click())
  expect(save.disabled).toBe(false)

  await act(async () => save.click())
  expect(session.getHistoryVersion()).toBe(1)
  expect(defaultWorld(session).seedConditions).toBeUndefined()
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(defaultWorld(session).seedConditions?.hero?.statuses).toEqual([
    { status: 'legacy-status', turns: 3 },
  ])
})

test('当前 HP 为 0 时不能新增好状态，并可显式清理已有非法好状态', async () => {
  const state = ui.state()
  state.manifest.entryPoints[0]!.startWorld.seedStats = { hero: { hp: 0 } }
  state.manifest.entryPoints[0]!.startWorld.seedConditions = {
    hero: { statuses: [{ status: 'protect', turns: 7 }] },
  }
  const session = new EditSession(state)
  await ui.render('entrypoint', session)
  await act(async () =>
    ui.host.querySelector<HTMLButtonElement>('[aria-label="编辑主角开局当前状态"]')!.click(),
  )
  await nextAnimationFrame()

  const dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  const protect = conditionCheckbox(dialog, '护体')
  const bravery = conditionCheckbox(dialog, '神勇')
  const confused = conditionCheckbox(dialog, '混乱')
  const save = button(dialog, '保存当前状态')
  expect(dialog.textContent).toContain('当前 HP 为 0 时不能携带好状态')
  expect(protect.checked).toBe(true)
  expect(protect.disabled).toBe(false)
  expect(bravery.disabled).toBe(true)
  expect(confused.disabled).toBe(false)
  expect(save.disabled).toBe(true)

  await act(async () => protect.click())
  expect(save.disabled).toBe(false)
  await act(async () => save.click())
  expect(defaultWorld(session).seedConditions).toBeUndefined()
})
