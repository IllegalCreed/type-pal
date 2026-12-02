// @vitest-environment jsdom
import type { StartWorld } from '@type-pal/content'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import {
  AddItemCommand,
  AddPoisonCommand,
  CopyActorCommand,
  SetStartupEntriesCommand,
  UpdateLocaleCommand,
} from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid, collectProjectIssues } from '../core/project-diagnostics.js'
import {
  type AuthoringSessionFixture,
  createAuthoringSession,
} from './__tests__/authoring-session-fixture.js'
import {
  clickButton,
  clickCheckboxByLabel,
  fieldControlByLabel,
  inputByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { ProjectWorkbenchTab } from './ProjectWorkbenchTab.js'

function StartupWorkbench({ session, reader }: AuthoringSessionFixture) {
  useSyncExternalStore(
    (listener) => session.subscribe(listener),
    () => session.getVersion(),
  )
  const state = session.getState()
  return (
    <ProjectWorkbenchTab
      page="entrypoint"
      manifest={state.manifest}
      scenes={state.scenes}
      sceneIndex={state.sceneIndex}
      actors={state.actors}
      items={state.items}
      poisons={state.poisons ?? []}
      locale={state.locale}
      assetCatalog={state.assetCatalog}
      assetReader={reader}
      session={session}
      issues={collectProjectIssues(state)}
      diagnosticsStatus="current"
    />
  )
}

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

let host: HTMLDivElement
let root: Root
let restoreAct: () => void

beforeEach(() => {
  installBrowserHardwarePorts()
  restoreAct = installReactActEnvironment()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    vi.unstubAllGlobals()
    restoreAct()
  }
})

async function mount(fixture: AuthoringSessionFixture): Promise<void> {
  assertProjectSaveValid(fixture.session.getState())
  await act(async () => root.render(<StartupWorkbench {...fixture} />))
}

const resistanceLabel = '带入下一场战斗的临时毒抗'

async function openConditions(actorName: string): Promise<HTMLElement> {
  await clickButton(host, `编辑${actorName}开局当前状态`)
  const dialog = host.querySelector<HTMLElement>('.actor-condition-dialog')
  if (!dialog) throw new Error(`No startup conditions dialog for ${actorName}`)
  return dialog
}

test('setting temporary poison resistance commits one author edit and restores its value when reopened', async () => {
  const fixture = await createAuthoringSession('startup-resistance')
  const { session } = fixture
  const history = session.getHistoryVersion()
  await mount(fixture)

  const dialog = await openConditions('主角')
  await clickCheckboxByLabel(dialog, resistanceLabel)
  const bonus = fieldControlByLabel<HTMLInputElement>(dialog, '加值')
  expect(bonus.value).toBe('1')
  await setInputValue(bonus, '3')
  await clickButton(dialog, '保存当前状态')

  expect(session.getHistoryVersion()).toBe(history + 1)
  expect(defaultWorld(session).seedConditions).toEqual({ hero: { poisonResistance: 3 } })
  expect(host.querySelector('.project-party-condition-summary')?.textContent).toContain(
    '临时毒抗 +3',
  )
  const reopened = await openConditions('主角')
  expect(fieldControlByLabel<HTMLInputElement>(reopened, resistanceLabel).checked).toBe(true)
  expect(fieldControlByLabel<HTMLInputElement>(reopened, '加值').value).toBe('3')
  await clickButton(reopened, '取消')
  assertProjectSaveValid(session.getState())
})

test('clearing temporary poison resistance removes only that field and undo restores it', async () => {
  const fixture = await createAuthoringSession('clear-startup-resistance')
  const { session } = fixture
  const conditions = {
    hero: { statuses: [{ status: 'confused' as const, turns: 3 }], poisonResistance: 3 },
  }
  seedStartup(session, { seedConditions: conditions })
  const history = session.getHistoryVersion()
  await mount(fixture)

  const dialog = await openConditions('主角')
  expect(fieldControlByLabel<HTMLInputElement>(dialog, resistanceLabel).checked).toBe(true)
  await clickCheckboxByLabel(dialog, resistanceLabel)
  await clickButton(dialog, '保存当前状态')
  expect(defaultWorld(session).seedConditions).toEqual({
    hero: { statuses: [{ status: 'confused', turns: 3 }] },
  })
  expect(host.textContent).not.toContain('临时毒抗 +')
  expect(session.getHistoryVersion()).toBe(history + 1)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(defaultWorld(session).seedConditions).toEqual(conditions)
  assertProjectSaveValid(session.getState())
})

test('clearing every initial condition removes the empty seed and can be undone as one edit', async () => {
  const fixture = await createAuthoringSession('clear-startup-conditions')
  const { session } = fixture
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
  await mount(fixture)

  const dialog = await openConditions('主角')
  await clickCheckboxByLabel(dialog, '赤蝎粉（1）')
  const confusion = [...dialog.querySelectorAll('label')]
    .find((label) => label.textContent?.startsWith('混乱 ·'))
    ?.querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (!confusion) throw new Error('No confusion control in startup conditions')
  await act(async () => confusion.click())
  await clickCheckboxByLabel(dialog, resistanceLabel)
  await clickButton(dialog, '保存当前状态')

  expect(defaultWorld(session).seedConditions).toBeUndefined()
  expect(session.getHistoryVersion()).toBe(history + 1)
  expect(host.querySelector('.project-party-condition-summary')?.textContent).toContain(
    '无临时状态',
  )
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(defaultWorld(session).seedConditions).toEqual(conditions)
  assertProjectSaveValid(session.getState())
})

test('saving an unchanged initial condition keeps its original state and history version', async () => {
  const fixture = await createAuthoringSession('unchanged-startup-conditions')
  const { session } = fixture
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
  await mount(fixture)

  const dialog = await openConditions('主角')
  await clickButton(dialog, '保存当前状态')
  expect(host.querySelector('.actor-condition-dialog')).toBeNull()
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
  const fixture = await createAuthoringSession('startup-constructor-actor')
  const { session } = fixture
  addPartyActor(session, 'constructor')
  const history = session.getHistoryVersion()
  await mount(fixture)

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
  const fixture = await createAuthoringSession('startup-proto-actor')
  const { session } = fixture
  addPartyActor(session, '__proto__')
  const history = session.getHistoryVersion()
  await mount(fixture)

  const hp = inputByAriaLabel<HTMLInputElement>(host, '__proto__ 开局当前 HP，留空继承 100')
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
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(defaultWorld(session).seedConditions).toEqual({ hero: { poisonResistance: 2 } })
  await act(async () => {
    expect(session.redo()).toBe(true)
  })
  expect(Object.hasOwn(defaultWorld(session).seedConditions ?? {}, '__proto__')).toBe(true)
  assertProjectSaveValid(session.getState())
})

test('initial custom resources retain a legal __proto__ key as author data', async () => {
  const fixture = await createAuthoringSession('startup-resource-key')
  const { session } = fixture
  session.dispatch(
    new AddItemCommand({
      id: 'lamp',
      name: '资源灯',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      use: {
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'drawFromResourcePool',
            resource: '__proto__',
            maxRoll: 1,
            rewards: [{ itemId: 'lamp', count: 1 }],
          },
        ],
      },
    }),
  )
  await mount(fixture)

  await clickButton(host, '添加资源')
  const dialog = host.querySelector<HTMLElement>('dialog[open]')
  if (!dialog) throw new Error('No startup resource picker')
  const findOption = () =>
    [...dialog.querySelectorAll<HTMLElement>('[role="option"]')].find((candidate) =>
      candidate.textContent?.includes('资源灯使用的资源'),
    )
  await waitForReact(() => expect(findOption()).toBeDefined())
  const option = findOption()
  if (!option) throw new Error('No matching startup resource')
  await act(async () => option.click())
  await clickButton(dialog, '添加资源')
  expect(defaultWorld(session).resources).toEqual({ ['__proto__']: 0 })
  const value = inputByAriaLabel<HTMLInputElement>(host, '资源灯（资源 __proto__）初始值')
  await setInputValue(value, '12')
  expect(defaultWorld(session).resources).toEqual({ ['__proto__']: 12 })
  assertProjectSaveValid(session.getState())
})
