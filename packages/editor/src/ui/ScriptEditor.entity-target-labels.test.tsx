// @vitest-environment jsdom
import {
  type AuthorCommand,
  type AuthorSceneDef,
  checkAuthorCommands,
  validateAuthorScenes,
} from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { loadBlankCommandProject } from '../core/__tests__/blank-command-project.js'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import { CanonicalScriptBodyEditor, type CanonicalScriptEditorContext } from './ScriptEditor.js'

const reader: EditorAssetReader = {
  projectId: 'entity-targets',
  record: () => {
    throw new Error('target picker must not read assets')
  },
  readBytes: async () => {
    throw new Error('target picker must not read assets')
  },
  readRoleBytes: async () => {
    throw new Error('target picker must not read assets')
  },
}
const scene: AuthorSceneDef = {
  id: 's003',
  mapId: 'inn',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
  entities: [
    { id: 'e59', label: '旧名称一', sprite: 'npc', pos: { col: 1, row: 2, height: 0 } },
    { id: 'e60', label: '旧名称二', sprite: 'npc', pos: { col: 1, row: 3, height: 0 } },
  ],
}
const context: CanonicalScriptEditorContext = {
  state: { scenes: [scene], items: [], sharedScripts: {} },
  currentSceneId: 's003',
  shellScenes: [
    {
      ...scene,
      entities: scene.entities.map((entity) => ({
        id: entity.id,
        sprite: 'npc',
        pos: entity.pos,
        label: '苗人随从',
      })),
    },
  ],
  locale: {},
  assetCatalog: { version: 1, assets: {} },
  audioResolver: reader,
  assetReader: reader,
  references: { choices: () => [], has: () => false, label: (_kind, id) => id },
  battleSprites: [],
}
let host: HTMLDivElement
let root: Root
let restoreAct: () => void
beforeEach(() => {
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
    restoreAct()
    vi.unstubAllGlobals()
  }
})

test('unsaved equal names remain separately selectable and commit the stable target ID', async () => {
  const changed = vi.fn<(next: AuthorCommand[]) => void>()
  const body: AuthorCommand[] = [
    {
      kind: 'moveEntity',
      target: { scene: 's003', entity: 'e59' },
      to: { col: 2, row: 2, height: 0 },
      speed: 'normal',
    },
  ]
  checkAuthorCommands(body, 'entity target picker input')
  const before = structuredClone(body)
  await act(async () =>
    root.render(<CanonicalScriptBodyEditor body={body} context={context} onChange={changed} />),
  )
  const row = host.querySelector('.cmd-row')!
  expect(row.textContent).toContain('苗人随从 · e59')
  expect(row.textContent).not.toContain('旧名称一')
  await act(async () => row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  const picker = document.querySelector<HTMLButtonElement>(
    'button[role="combobox"][aria-label="实体"]',
  )!
  expect(picker.textContent).toContain('苗人随从 · e59')
  await act(async () => picker.click())
  const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
  expect(options.map((option) => option.textContent)).toEqual(['苗人随从 · e59', '苗人随从 · e60'])
  await act(async () => options[1]!.click())
  expect(changed).not.toHaveBeenCalled()
  await act(async () =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
      .find((button) => button.textContent === '完成')!
      .click(),
  )
  expect(changed).toHaveBeenCalledExactlyOnceWith([
    { ...before[0], target: { scene: 's003', entity: 'e60' } },
  ])
  checkAuthorCommands(changed.mock.calls[0]?.[0], 'entity target picker output')
  expect(body).toEqual(before)
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

test('entity labels follow unsaved names and locale changes while the command draft stays open', async () => {
  vi.stubGlobal('Blob', (await new Response().blob()).constructor)
  const { state } = await loadBlankCommandProject('script-entity-labels')
  const actor = state.actors.find(({ id }) => id === 'hero')
  if (!actor) throw new Error('blank project is missing its lead actor')
  const entity = {
    id: 'aunt',
    actor: actor.id,
    pos: { col: 1, row: 2, height: 0 },
  }
  const authoredScene: AuthorSceneDef = { ...scene, entities: [entity] }
  validateAuthorScenes([authoredScene])
  const body: AuthorCommand[] = [
    { kind: 'takeEntity', target: { scene: authoredScene.id, entity: entity.id } },
  ]
  checkAuthorCommands(body, 'live entity label input')
  const onChange = vi.fn<(next: AuthorCommand[]) => void>()
  const render = async (label: string | undefined, actorName: string) => {
    const currentContext: CanonicalScriptEditorContext = {
      ...context,
      actors: { [actor.id]: actor },
      state: { ...context.state, scenes: [authoredScene] },
      shellScenes: [{ ...authoredScene, entities: [{ ...entity, label }] }],
      locale: { ...state.locale, [actor.name]: actorName },
    }
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor body={body} context={currentContext} onChange={onChange} />,
      ),
    )
  }
  const visibleName = () =>
    document.querySelector('button[role="combobox"][aria-label="实体"]')?.textContent

  await render('大厅李大娘', '李大娘')
  await act(async () =>
    host.querySelector('.cmd-row')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })),
  )
  expect(visibleName()).toBe('大厅李大娘 · aunt')
  await render('厨房李大娘', '李大娘')
  expect(visibleName()).toBe('厨房李大娘 · aunt')
  await render(undefined, '李大娘')
  expect(visibleName()).toBe('李大娘 · aunt')
  await render(undefined, '婶婶')
  expect(visibleName()).toBe('婶婶 · aunt')
  expect(onChange).not.toHaveBeenCalled()
})
