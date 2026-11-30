// @vitest-environment jsdom
import { act, type ComponentProps } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import {
  type AlchemyWorkbenchHost,
  craftVessel,
  createAlchemyWorkbenchHost,
  destroyAlchemyWorkbenchHost,
  plainItem,
  seedAlchemyProject,
  spiritGourd,
} from './__tests__/alchemy-workbench-fixture.js'
import { DataMode } from './DataMode.js'

let workbench: AlchemyWorkbenchHost

beforeEach(async () => {
  workbench = await createAlchemyWorkbenchHost()
})

afterEach(async () => {
  await destroyAlchemyWorkbenchHost(workbench)
})

test('DataMode selects the actual alchemy owner and forwards its item navigation from each route', async () => {
  const { session, assetBase, source } = await seedAlchemyProject([
    plainItem('material', '虫卵'),
    plainItem('product', '蛊'),
    craftVessel('vessel', '炼蛊皿', [
      {
        ingredients: [{ itemId: 'material', count: 1 }],
        products: [{ itemId: 'product', count: 1 }],
      },
    ]),
    spiritGourd('gourd', '紫金葫芦', 1, [{ itemId: 'product', count: 1 }]),
  ])
  const state = session.getState()
  assertProjectSaveValid(state)
  const assetReader = createEditorAssetReader(source, () => session.getState())
  const opened: string[] = []
  const base: Omit<ComponentProps<typeof DataMode>, 'tab' | 'focusObjectId'> = {
    playIdentity: {
      projectId: state.manifest.id,
      workspaceId: '11111111-1111-4111-8111-111111111111',
      source: 'local',
    },
    sprites: state.sprites,
    battleSprites: state.battleSprites,
    skills: {},
    itemList: state.items,
    locale: state.locale,
    assetBase,
    session,
    enemies: state.enemies ?? [],
    enemyTeams: state.enemyTeams ?? [],
    assetCatalog: state.assetCatalog,
    assetReader,
    audioResolver: assetReader,
    tilesets: state.tilesets ?? [],
    tilesetBlobs: state.tilesetBlobs,
    stamps: state.stamps,
    mapIndex: state.mapIndex,
    sceneIndex: state.sceneIndex,
    battleFields: state.battleFields ?? [],
    poisons: state.poisons ?? [],
    ambiences: state.ambiences ?? [],
    shops: state.shops ?? [],
    skillList: state.skills,
    scenes: state.scenes,
    manifest: state.manifest,
    projectIssues: [],
    projectDiagnosticsStatus: 'current',
    projectReferenceStatus: 'current',
    projectReferenceIndex: collectCurrentProjectReferenceIndex(state),
    getCurrentProjectReferenceIndex: collectCurrentProjectReferenceIndex,
    onOpenProjectReference: vi.fn(),
    actors: state.actors,
    onJumpToEvent: vi.fn(),
    onOpenItem: (id) => opened.push(id),
    tabBar: null,
  }

  for (const [tab, focusObjectId, label, row] of [
    ['crafting', 'vessel', '炼蛊皿机制工作区', '.item-alchemy-recipe-row'],
    ['spirit-gourd', 'gourd', '紫金葫芦机制工作区', '.item-alchemy-reward-row'],
  ] as const) {
    await act(async () =>
      workbench.root.render(<DataMode {...base} tab={tab} focusObjectId={focusObjectId} />),
    )
    expect(workbench.host.querySelector('main')?.getAttribute('aria-label')).toBe(label)
    expect(workbench.host.querySelectorAll(row)).toHaveLength(1)
    const open = [...workbench.host.querySelectorAll('button')].find(
      (button) => button.textContent === '打开承载物品',
    )
    if (!open) throw new Error('Missing open item action')
    await act(async () => open.click())
  }
  expect(opened).toEqual(['vessel', 'gourd'])
  expect(session.canUndo()).toBe(false)
})
