// @vitest-environment jsdom

import { validateCurrentManifestStartup, validateSprites } from '@type-pal/content'
import { act, type ComponentProps } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { encodeWavPcm16, SINGLE_NOTE_MIDI } from '../__tests__/audio-fixtures.js'
import { readPackagedSoundfont } from '../__tests__/packaged-soundfont.js'
import { pngRgba } from '../__tests__/png-fixtures.js'
import { mp4SilentBytes } from '../__tests__/video-fixtures.js'
import type { ProjectReferenceEdge, ProjectReferenceTarget } from '../core/project-reference.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import {
  DeleteEntityBehaviorCommand,
  SetEntityPageBehaviorCommand,
  UpdateEntityBehaviorCommand,
} from '../core/script-editor.js'
import {
  collectAutomaticScriptSpriteInstanceSites,
  projectCanonicalSpritePreviewState,
} from '../core/world-sprite-behavior.js'
import {
  buttonContaining as button,
  mountReferenceProject,
  referenceProject,
} from './__tests__/app-reference-project.js'
import { addCommandProjectAsset } from './__tests__/script-command-project-assets.js'
import type { DataMode, ProjectReferenceDestination } from './DataMode.js'
import type { SceneCanvas } from './SceneCanvas.js'
import type { CanonicalSceneScriptWorkspace } from './SceneScriptWorkspace.js'

const dataMode = vi.hoisted(() => vi.fn<(props: ComponentProps<typeof DataMode>) => void>())
afterEach(() => {
  dataMode.mockClear()
})
vi.mock('./DataMode.js', () => ({
  DataMode: (props: ComponentProps<typeof DataMode>) => {
    dataMode(props)
    return <div />
  },
}))
function navigationProps() {
  const call = dataMode.mock.lastCall
  if (!call) throw new Error('数据工作区未挂载')
  return call[0]
}
const probes = vi.hoisted(() => ({
  sceneWorkspace: vi.fn<(props: ComponentProps<typeof CanonicalSceneScriptWorkspace>) => void>(),
  sceneCanvas: vi.fn<(props: ComponentProps<typeof SceneCanvas>) => void>(),
}))
afterEach(() => {
  probes.sceneCanvas.mockClear()
  probes.sceneWorkspace.mockClear()
})
vi.mock('./SceneScriptWorkspace.js', () => ({
  CanonicalSceneScriptWorkspace: (props: ComponentProps<typeof CanonicalSceneScriptWorkspace>) => {
    probes.sceneWorkspace(props)
    return <div data-testid="scene-script-workspace" />
  },
}))
vi.mock('./SceneCanvas.js', () => ({
  SceneCanvas: (props: ComponentProps<typeof SceneCanvas>) => {
    probes.sceneCanvas(props)
    return <div />
  },
}))
function canvasProps() {
  const call = probes.sceneCanvas.mock.lastCall
  if (!call) throw new Error('场景画布未挂载')
  return call[0]
}

const itemRoute = '/?module=item&page=item&object=289'
function renderApp(
  author = referenceProject(),
  prepare?: Parameters<typeof mountReferenceProject>[2],
) {
  return mountReferenceProject(itemRoute, author, prepare)
}

function itemEdge(
  app: Awaited<ReturnType<typeof renderApp>>,
  owner: 'entity-behavior' | 'item-private-script',
) {
  const index = collectCurrentProjectReferenceIndex(app.main.getState(), app.script.getState())
  const edge = index
    .referencesTo({ kind: 'item', id: '289' })
    .find(
      (edge) =>
        edge.locator.kind === 'canonical-script' &&
        edge.locator.reference.locator.owner.kind === owner,
    )
  if (!edge || edge.locator.kind !== 'canonical-script') throw new Error(`缺少物品引用 ${owner}`)
  const { reference } = edge.locator
  expect(reference.locator.commandPath).toBe('1')
  return { edge, reference }
}

// 只核打开位置的路由。需要真实指令路径的测试从当前索引取边，页面绑定另传真实目标。
function projectObjectReference(object: ProjectReferenceTarget): ProjectReferenceDestination {
  return { target: object, where: object.kind, locator: { kind: 'object', object } }
}

function projectLocatorReference(
  locator: ProjectReferenceEdge['locator'],
): ProjectReferenceDestination {
  return { target: { kind: 'project', id: 'test' }, where: locator.kind, locator }
}

async function automaticScriptFixture() {
  const canonical = referenceProject()
  const entity = canonical.scenes[0]!.entities[0]!
  entity.initialPage = 'animated'
  entity.pages = [
    { id: 'first', label: '其它页面', trigger: 'default', auto: 'idle' },
    { id: 'animated', label: '初始动画页', trigger: 'default', auto: 'moving' },
  ]
  entity.behaviors!.auto = Object.fromEntries(
    ['idle', 'moving'].map((id, order) => [
      id,
      {
        label: id,
        order,
        flow: {
          kind: 'stages',
          initial: 'initial',
          stages: [
            {
              id: 'initial',
              body: [
                { kind: 'setEntityFrame', target: { scene: 's047', entity: 'e760' }, frame: order },
              ],
            },
          ],
        },
      },
    ]),
  )
  const app = await renderApp(canonical)
  const site = collectAutomaticScriptSpriteInstanceSites(
    projectCanonicalSpritePreviewState(app.main.getState(), app.script.getState()),
  )[0]
  if (!site) throw new Error('fixture has no projected automatic script instance')
  const jump = navigationProps().onJumpWorldSpriteAutomaticScriptInstance
  if (!jump) throw new Error('精灵自动脚本导航未接入')
  return { ...app, site, jump }
}

test('指令手册回收不存在的右侧面板与工具栏入口', async () => {
  const { host } = await mountReferenceProject('/?module=story&page=events')

  const body = host.querySelector<HTMLElement>('section.body')!
  expect(body.classList).toContain('inspector-collapsed')
  expect(body.style.getPropertyValue('--inspector-width')).toBe('0px')
  expect(host.querySelector('.app-inspector-resizer')).toBeNull()
  expect(host.querySelector('header button[aria-label="Inspector"]')).toBeNull()
})

test('入口页无 object 时使用非首项直接启动入口', async () => {
  const { host } = await mountReferenceProject('/?module=project&page=entrypoint')
  expect(host.querySelector('.project-center h1')?.textContent).toBe('直接入口')
})

test('入口页显式 object 优先于直接启动入口', async () => {
  const { host } = await mountReferenceProject('/?module=project&page=entrypoint&object=main')
  expect(host.querySelector('.project-center h1')?.textContent).toBe('主要入口')
})

test('当前物品的私有引用可重复产生新定位令牌并显示成功位置', async () => {
  const app = await renderApp()
  const { host } = app
  const { edge } = itemEdge(app, 'item-private-script')
  const openReference = navigationProps().onOpenProjectReference

  await act(async () => openReference(edge))
  const first = navigationProps()
  expect(first.focusItemPrivateScript).toMatchObject({
    itemId: '289',
    ability: 'use',
    scriptId: 'use',
    commandPath: '1',
  })
  const firstRevision = first.focusItemPrivateScript!.revision
  expect(window.location.search).toContain('module=item')
  expect(host.querySelector('[role="status"]')?.textContent).toContain(
    '已定位到：物品“石钥匙”（289） / 使用脚本 / 第 2 条指令',
  )

  await act(async () => openReference(edge))
  const second = navigationProps()
  expect(second.focusItemPrivateScript?.revision).toBeGreaterThan(firstRevision)
})

test('炼蛊配方与灵葫奖励引用分别跳到两个精确机制 route', async () => {
  await renderApp()
  const openReference = navigationProps().onOpenProjectReference

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'object',
        object: { kind: 'item', id: '289' },
        section: 'crafting',
      }),
    ),
  )
  expect(window.location.search).toContain('module=item')
  expect(window.location.search).toContain('page=crafting')
  expect(window.location.search).toContain('object=289')

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'object',
        object: { kind: 'item', id: '289' },
        section: 'spirit-gourd',
      }),
    ),
  )
  expect(window.location.search).toContain('page=spirit-gourd')
  expect(window.location.search).toContain('object=289')
})

test('单一炼化机制 route 在 toolbar、视图菜单和分隔条中都不伪造对象列表', async () => {
  const { host } = await mountReferenceProject('/?module=item&page=crafting&object=289')

  const toolbar = host.querySelector<HTMLElement>('[role="toolbar"][aria-label="常用操作"]')!
  expect(toolbar.querySelector('button[aria-label="对象列表"]')).toBeNull()
  expect(host.querySelector('.app-outliner-resizer')).toBeNull()

  const view = [
    ...host.querySelectorAll<HTMLButtonElement>('[role="menubar"] [role="menuitem"]'),
  ].find((candidate) => candidate.textContent?.trim() === '视图')!
  await act(async () => view.click())
  const menu = document.querySelector<HTMLElement>('[role="menu"][aria-label="视图"]')!
  expect(menu.textContent).not.toContain('对象列表')
})

test('场景引用会同时切换场景、实体、脚本抽屉和精确指令', async () => {
  const app = await renderApp()
  const { host } = app
  const { edge, reference: sceneReference } = itemEdge(app, 'entity-behavior')
  const openReference = navigationProps().onOpenProjectReference
  await act(async () => openReference(edge))

  expect(window.location.search).toContain('module=scene')
  expect(window.location.search).toContain('page=workspace')
  expect(window.location.search).toContain('object=s047')
  const workspace = probes.sceneWorkspace.mock.lastCall![0]
  expect(workspace.selectedEntityId).toBe('e760')
  expect(workspace.focusReference?.reference).toEqual(sceneReference)
  expect(host.querySelector('.valbar-status')?.textContent).toContain(
    '场景 s047 / 实体 e760 / 交互脚本“默认触发行为” / 步骤 1 / 脚本正文 / 第 2 条指令',
  )

  const toolbar = host.querySelector<HTMLElement>('.toolbar')!
  await act(async () => button('脚本', toolbar).click())
  const addEntity = host.querySelector<HTMLButtonElement>('[aria-label="添加实体"]')!
  await act(async () => addEntity.click())
  expect(canvasProps().placingEntity).toBe(true)

  await act(async () => openReference(edge))
  expect(host.querySelector('[data-testid="scene-script-workspace"]')).not.toBeNull()
  await act(async () => button('脚本', toolbar).click())
  expect(canvasProps().placingEntity).toBe(false)
})

test('统一 scene/entity locator 会退出放置模式、展开检查器并验证目标仍存在', async () => {
  const { host } = await renderApp()
  const openReference = navigationProps().onOpenProjectReference

  await act(async () => openReference(projectObjectReference({ kind: 'scene', id: 's047' })))
  const addEntity = host.querySelector<HTMLButtonElement>('[aria-label="添加实体"]')!
  await act(async () => addEntity.click())
  expect(canvasProps().placingEntity).toBe(true)

  const inspectorToggle = host.querySelector<HTMLButtonElement>(
    'header button[aria-label="Inspector"]',
  )!
  await act(async () => inspectorToggle.click())
  expect(host.querySelector('section.body')?.classList).toContain('inspector-collapsed')

  await act(async () =>
    openReference(projectObjectReference({ kind: 'entity', sceneId: 's047', entityId: 'e760' })),
  )
  expect(window.location.search).toContain('object=s047')
  expect(canvasProps().placingEntity).toBe(false)
  expect(canvasProps().selectedEntityId).toBe('e760')
  expect(host.querySelector('section.body')?.classList).not.toContain('inspector-collapsed')
})

test('统一 scene/entity locator 对过期目标明确报错且不误导航', async () => {
  const { host } = await renderApp()
  const openReference = navigationProps().onOpenProjectReference

  await act(async () =>
    openReference(projectObjectReference({ kind: 'scene', id: 'missing-scene' })),
  )
  expect(window.location.search).toContain('module=item')
  expect(host.textContent).toContain('引用位置已变化：场景 missing-scene 不再存在')

  await act(async () =>
    openReference(
      projectObjectReference({ kind: 'entity', sceneId: 's047', entityId: 'missing-entity' }),
    ),
  )
  expect(window.location.search).toContain('module=item')
  expect(host.textContent).toContain('实体 missing-entity 不再存在')
})

test('精灵自动脚本定位遵循非首初始页的非首方案且不修改双会话', async () => {
  const app = await automaticScriptFixture()
  const { main: session, script: renderedScriptSession, site, jump } = app
  const { edge, reference: sceneReference } = itemEdge(app, 'entity-behavior')
  const navigation = navigationProps()
  await act(async () => navigation.onOpenProjectReference(edge))
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    focusReference: { reference: sceneReference },
  })
  const before = structuredClone(session.getState())
  const scriptBefore = structuredClone(renderedScriptSession.getState())

  await act(async () => jump(site))

  expect(window.location.search).toContain('module=scene')
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    selectedEntityId: 'e760',
    selectedPageId: 'animated',
    focusReference: undefined,
    focusOwner: {
      owner: {
        kind: 'entity-behavior',
        sceneId: 's047',
        entityId: 'e760',
        channel: 'auto',
        behaviorId: 'moving',
      },
    },
  })
  expect(session.getState()).toEqual(before)
  expect(renderedScriptSession.getState()).toEqual(scriptBefore)
  expect(session.getHistoryVersion()).toBe(0)
  expect(renderedScriptSession.getHistoryVersion()).toBe(0)
  expect(session.isDirty()).toBe(false)
  expect(renderedScriptSession.isDirty()).toBe(false)
})

test('精灵自动脚本旧引用在页绑定和方案删除后拒绝定位，不改未保存历史', async () => {
  const app = await automaticScriptFixture()
  const { host, main: session, script: renderedScriptSession, site, jump } = app
  await act(async () => {
    renderedScriptSession.dispatch(
      new SetEntityPageBehaviorCommand(
        { scene: 's047', entity: 'e760' },
        'animated',
        'auto',
        undefined,
      ),
    )
    renderedScriptSession.dispatch(
      new DeleteEntityBehaviorCommand({ scene: 's047', entity: 'e760' }, 'auto', 'moving'),
    )
  })
  const before = structuredClone(session.getState())
  const scriptBefore = structuredClone(renderedScriptSession.getState())
  const historyBefore = renderedScriptSession.getHistoryVersion()
  const locationBefore = window.location.search

  await act(async () => jump(site))

  expect(window.location.search).toBe(locationBefore)
  expect(host.textContent).toContain('引用位置已变化：自动脚本 s047/e760 不再存在')
  expect(probes.sceneWorkspace).not.toHaveBeenCalled()
  expect(session.getState()).toEqual(before)
  expect(renderedScriptSession.getState()).toEqual(scriptBefore)
  expect(session.getHistoryVersion()).toBe(0)
  expect(renderedScriptSession.getHistoryVersion()).toBe(historyBefore)
  expect(renderedScriptSession.isDirty()).toBe(true)
})

test.each([
  { name: '场景缺失', stale: { sceneId: 'missing-scene' } },
  { name: '实体缺失', stale: { entityId: 'missing-entity' } },
  { name: '精灵已换绑', stale: { spriteId: 'old-sprite' } },
])('精灵自动脚本过期实例（$name）保留当前导航', async ({ stale }) => {
  const { host, site, jump } = await automaticScriptFixture()
  const locationBefore = window.location.search

  await act(async () => jump({ ...site, ...stale }))

  expect(window.location.search).toBe(locationBefore)
  expect(host.textContent).toContain('引用位置已变化')
  expect(probes.sceneWorkspace).not.toHaveBeenCalled()
})

test('统一场景子对象 locator 精确打开命名落点、实体行为与场景方案', async () => {
  const canonical = referenceProject()
  canonical.scenes[0]!.entries = {
    gate: {
      label: '城门',
      pos: { col: 4, row: 5, height: 0 },
      facing: 'left',
    },
  }
  canonical.scenes[0]!.hooks = {
    onEnter: {
      initial: 'alternate',
      variants: {
        alternate: {
          label: '备用进场',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'initial',
            stages: [{ id: 'initial', body: [] }],
          },
        },
      },
    },
  }
  canonical.scenes[0]!.entities[0]!.behaviors!.trigger!.alternate = {
    label: '备用交互',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [] }],
    },
  }
  const { host } = await renderApp(canonical)
  const openReference = navigationProps().onOpenProjectReference

  await act(async () =>
    openReference(
      projectObjectReference({ kind: 'scene-entry', sceneId: 's047', entryId: 'gate' }),
    ),
  )
  expect(window.location.search).toContain('module=scene')
  expect(host.querySelector('.scene-outline-action-row.selected')?.textContent).toContain('城门')

  const behavior = {
    kind: 'entity-behavior' as const,
    sceneId: 's047',
    entityId: 'e760',
    channel: 'trigger' as const,
    behaviorId: 'alternate',
  }
  await act(async () => openReference(projectObjectReference(behavior)))
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    selectedEntityId: 'e760',
    focusOwner: { owner: behavior },
  })

  const hook = {
    kind: 'scene-hook' as const,
    sceneId: 's047',
    slot: 'onEnter' as const,
    hookId: 'alternate',
  }
  await act(async () => openReference(projectObjectReference(hook)))
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    focusOwner: { owner: hook },
  })
})

test('过期子对象定位保持既有场景焦点，不先清空再报错', async () => {
  const canonical = referenceProject()
  canonical.scenes[0]!.entities[0]!.behaviors!.trigger!.alternate = {
    label: '备用交互',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [] }],
    },
  }
  const { host } = await renderApp(canonical)
  const openReference = navigationProps().onOpenProjectReference
  const behavior = {
    kind: 'entity-behavior' as const,
    sceneId: 's047',
    entityId: 'e760',
    channel: 'trigger' as const,
    behaviorId: 'alternate',
  }

  await act(async () => openReference(projectObjectReference(behavior)))
  await act(async () =>
    openReference(
      projectObjectReference({
        ...behavior,
        behaviorId: 'removed-after-scan',
      }),
    ),
  )

  expect(window.location.search).toContain('module=scene')
  expect(host.textContent).toContain(
    '引用位置已变化：实体行为 s047/e760/trigger/removed-after-scan 不再存在',
  )
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    focusOwner: { owner: behavior },
  })
})

test('统一 scene-page locator 按稳定 PageId 定位并拒绝过期页面', async () => {
  const canonical = referenceProject()
  const entity = canonical.scenes[0]!.entities[0]!
  entity.initialPage = 'animated'
  entity.pages = [{ id: 'animated', label: '动画页', trigger: 'default' }]
  entity.behaviors!.trigger!.alternate = {
    label: '备用交互',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [] }],
    },
  }
  const { host, script: renderedScriptSession } = await renderApp(canonical)
  const openReference = navigationProps().onOpenProjectReference

  const pageBindingTarget = {
    kind: 'entity-behavior' as const,
    sceneId: 's047',
    entityId: 'e760',
    channel: 'trigger' as const,
    behaviorId: 'default',
  }
  const pageBindingReference = {
    ...projectObjectReference(pageBindingTarget),
    target: pageBindingTarget,
    locator: {
      kind: 'scene-page' as const,
      sceneId: 's047',
      entityId: 'e760',
      pageId: 'animated',
      channel: 'trigger' as const,
    },
  }

  await act(async () => openReference(pageBindingReference))
  expect(window.location.search).toContain('module=scene')
  await act(async () => button('脚本', host.querySelector('.toolbar')!).click())
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    selectedEntityId: 'e760',
    selectedPageId: 'animated',
  })

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'scene-page',
        sceneId: 's047',
        entityId: 'e760',
        pageId: 'missing',
      }),
    ),
  )
  expect(host.textContent).toContain('实体页面 s047/e760/missing 不再存在')

  const behavior = {
    kind: 'entity-behavior' as const,
    sceneId: 's047',
    entityId: 'e760',
    channel: 'trigger' as const,
    behaviorId: 'alternate',
  }
  await act(async () => openReference(projectObjectReference(behavior)))
  await act(async () =>
    renderedScriptSession.dispatch(
      new SetEntityPageBehaviorCommand(
        { scene: 's047', entity: 'e760' },
        'animated',
        'trigger',
        undefined,
      ),
    ),
  )
  await act(async () => openReference(pageBindingReference))
  expect(host.textContent).toContain('实体页面 s047/e760/animated 不再存在')
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    focusOwner: { owner: behavior },
  })
})

test('scene-hook initial 与项目 startup locator 都验证当前稳定目标', async () => {
  const canonical = referenceProject()
  canonical.scenes[0]!.hooks = {
    onEnter: {
      initial: 'main',
      variants: {
        main: {
          label: '主进场',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'initial',
            stages: [{ id: 'initial', body: [] }],
          },
        },
      },
    },
  }
  const { host } = await renderApp(canonical)
  const openReference = navigationProps().onOpenProjectReference

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'scene-hook-initial',
        sceneId: 's047',
        slot: 'onEnter',
        hookId: 'main',
      }),
    ),
  )
  expect(window.location.search).toContain('module=scene')
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    focusReference: {
      reference: { locator: { kind: 'scene-hook-initial', hookId: 'main' } },
    },
  })

  await act(async () =>
    openReference({
      ...projectObjectReference({ kind: 'project', id: 'test' }),
      locator: {
        kind: 'object',
        object: { kind: 'project', id: 'test' },
        section: 'startup',
      },
    }),
  )
  expect(new URL(window.location.href).searchParams.get('page')).toBe('startup')

  const before = window.location.search
  await act(async () =>
    openReference(projectObjectReference({ kind: 'project', id: 'removed-project' })),
  )
  expect(window.location.search).toBe(before)
  expect(host.textContent).toContain('引用位置已变化：项目 removed-project 不再存在')
})

test('统一对象 locator 对过期战斗数据来源明确报错且不误回退到首项', async () => {
  const { host } = await renderApp()
  const openReference = navigationProps().onOpenProjectReference
  const missing = [
    [{ kind: 'skill', id: 'missing-skill' }, '技能 missing-skill'],
    [{ kind: 'enemy', id: 'missing-enemy' }, '敌人 missing-enemy'],
    [{ kind: 'poison', id: '999' }, '毒 999'],
    [{ kind: 'actor', id: 'missing-actor' }, '角色 missing-actor'],
    [{ kind: 'item', id: 'missing-item' }, '物品 missing-item'],
    [{ kind: 'enemy-team', id: 'missing-team' }, '敌队 missing-team'],
    [{ kind: 'entry-point', id: 'missing-entry' }, '入口 missing-entry'],
    [{ kind: 'shared-script', id: 'missing-script' }, '共享脚本 missing-script'],
  ] as const
  for (const [object, label] of missing) {
    await act(async () => openReference(projectObjectReference(object)))
    expect(window.location.search).toContain('module=item')
    expect(host.textContent).toContain(`引用位置已变化：${label} 不再存在`)
  }
})

test('统一资源 locator 按真实资源类型进入精确工作区并拒绝过期资源', async () => {
  const { host } = await renderApp(referenceProject(), async (files) => {
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    Object.assign(manifest.assets.roles, {
      'audio.midiSoundfont': 'soundfont.probe',
      'audio.defaultBattleMusic': 'music.probe',
      'audio.bossVictoryMusic': 'music.probe',
      'audio.normalVictoryMusic': 'music.probe',
      'audio.openingMenuMusic': 'music.probe',
    })
    for (const [kind, mediaType, extension, bytes] of [
      ['soundfont', 'audio/sf3', 'sf3', await readPackagedSoundfont()],
      ['music', 'audio/midi', 'mid', SINGLE_NOTE_MIDI],
      ['sound', 'audio/wav', 'wav', encodeWavPcm16([0, 1, -1])],
      ['portrait', 'image/png', 'png', pngRgba(1, 1, Uint8Array.of(1, 2, 3, 255))],
      ['video', 'video/mp4', 'mp4', mp4SilentBytes()],
    ] as const)
      await addCommandProjectAsset(files, {
        kind,
        mediaType,
        extension,
        bytes,
        id: `${kind}.probe`,
        label: kind,
      })
  })
  const openReference = navigationProps().onOpenProjectReference

  for (const [id, expected] of [
    ['music.probe', { module: 'asset', page: 'music' }],
    ['sound.probe', { module: 'asset', page: 'sound' }],
    ['portrait.probe', { module: 'asset', page: 'image' }],
    ['video.probe', { module: 'asset', page: 'cutscene' }],
    [
      'sprite.generated.starter',
      { module: 'asset', page: 'sprite', domain: 'world', view: 'asset' },
    ],
    [
      'battle-sprite.generated.starter',
      { module: 'asset', page: 'sprite', domain: 'battle', view: 'asset' },
    ],
    ['tileset.generated.starter', { module: 'map', page: 'tileset' }],
  ] as const) {
    await act(async () => openReference(projectObjectReference({ kind: 'asset', id })))
    const location = new URL(window.location.href)
    expect(location.searchParams.get('module')).toBe(expected.module)
    expect(location.searchParams.get('page')).toBe(expected.page)
    expect(location.searchParams.get('object')).toBe(
      id === 'tileset.generated.starter' ? 'starter' : id,
    )
    if ('domain' in expected) expect(location.searchParams.get('domain')).toBe(expected.domain)
    if ('view' in expected) expect(location.searchParams.get('view')).toBe(expected.view)
  }

  const before = window.location.search
  await act(async () =>
    openReference(projectObjectReference({ kind: 'asset', id: 'asset.removed' })),
  )
  expect(window.location.search).toBe(before)
  expect(host.textContent).toContain('引用位置已变化：资源 asset.removed 不再存在')
})

test('统一战斗数据对象 locator 可导航到精确 skill/enemy/poison route', async () => {
  const { host } = await renderApp()
  const openReference = navigationProps().onOpenProjectReference

  for (const [object, page, id] of [
    [{ kind: 'skill', id: 'trial-spark' }, 'skill', 'trial-spark'],
    [{ kind: 'enemy', id: 'dummy' }, 'enemy', 'dummy'],
    [{ kind: 'poison', id: '9' }, 'poison', '9'],
  ] as const) {
    await act(async () => openReference(projectObjectReference(object)))
    const location = new URL(window.location.href)
    expect(location.searchParams.get('page')).toBe(page)
    expect(location.searchParams.get('object')).toBe(id)
  }

  const before = window.location.search
  for (const [object, label] of [
    [{ kind: 'map', id: 'map-removed' }, '地图 map-removed'],
    [{ kind: 'tileset', id: 'tiles-removed' }, '瓦片集 tiles-removed'],
    [{ kind: 'stamp', id: 'stamp-removed' }, '组合 stamp-removed'],
  ] as const) {
    await act(async () => openReference(projectObjectReference(object)))
    expect(window.location.search).toBe(before)
    expect(host.textContent).toContain(`引用位置已变化：${label} 不再存在`)
  }
})

test('地图引用定位回调的 map、tileset、stamp locator 进入精确对象', async () => {
  await renderApp(referenceProject(), (files) => {
    files['content/stamps.json'] = [
      {
        id: 'stamp-a',
        name: '组合 A',
        origin: 'authored',
        width: 1,
        height: 1,
        anchor: { row: 0, col: 0 },
        tilesetRefs: ['starter'],
        layers: [{ id: 'floor', name: '地面', tiles: [[0], [null]], sources: [[0], [null]] }],
        collision: [[null], [null]],
      },
    ]
  })
  const openReference = navigationProps().onOpenProjectReference

  for (const [object, page, id] of [
    [{ kind: 'map', id: 'start' }, 'workspace', 'start'],
    [{ kind: 'tileset', id: 'starter' }, 'tileset', 'starter'],
    [{ kind: 'stamp', id: 'stamp-a' }, 'stamp', 'stamp-a'],
  ] as const) {
    await act(async () => openReference(projectObjectReference(object)))
    const location = new URL(window.location.href)
    expect(location.searchParams.get('module')).toBe('map')
    expect(location.searchParams.get('page')).toBe(page)
    expect(location.searchParams.get('object')).toBe(id)
  }
})

test('统一 script-owner locator 验证并打开稳定实体行为 owner', async () => {
  const canonical = referenceProject()
  canonical.scenes[0]!.entities[0]!.behaviors!.trigger!.alternate = {
    label: '备用触发行为',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body: [] }],
    },
  }
  const { host } = await renderApp(canonical)
  const openReference = navigationProps().onOpenProjectReference
  const owner = {
    kind: 'entity-behavior',
    sceneId: 's047',
    entityId: 'e760',
    channel: 'trigger',
    behaviorId: 'alternate',
  } as const

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'script-owner',
        owner: { ...owner, behaviorId: 'missing' },
      }),
    ),
  )
  expect(window.location.search).toContain('module=item')
  expect(host.textContent).toContain('实体行为 s047/e760/trigger/missing 不再存在')

  await act(async () => openReference(projectLocatorReference({ kind: 'script-owner', owner })))
  expect(window.location.search).toContain('module=scene')
  expect(window.location.search).toContain('object=s047')
  expect(probes.sceneWorkspace.mock.lastCall?.[0]).toMatchObject({
    selectedEntityId: 'e760',
    focusOwner: { owner },
  })
})

test('统一 object locator 保留人物工作区分区', async () => {
  await renderApp()
  const openReference = navigationProps().onOpenProjectReference

  await act(async () =>
    openReference({
      ...projectObjectReference({ kind: 'actor', id: 'hero' }),
      locator: {
        kind: 'object',
        object: { kind: 'actor', id: 'hero' },
        section: 'relationships',
      },
    }),
  )

  const location = new URL(window.location.href)
  expect(location.searchParams.get('module')).toBe('actor')
  expect(location.searchParams.get('object')).toBe('hero')
  expect(location.searchParams.get('action')).toBe('relationships')
})

test('统一 script-owner locator 会定位物品的具体私有脚本', async () => {
  await renderApp()
  const openReference = navigationProps().onOpenProjectReference

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'script-owner',
        owner: {
          kind: 'item-private-script',
          itemId: '289',
          ability: 'use',
          scriptId: 'use',
        },
      }),
    ),
  )

  expect(navigationProps()).toMatchObject({
    focusItemPrivateScript: {
      itemId: '289',
      ability: 'use',
      scriptId: 'use',
    },
  })
})

test('更新后保留的旧定位回调读取当前脚本会话，拒绝已删行为', async () => {
  const { host, script: renderedScriptSession } = await renderApp()
  await act(async () => {
    renderedScriptSession.dispatch(
      new UpdateEntityBehaviorCommand({ scene: 's047', entity: 'e760' }, 'trigger', 'default', {
        label: '第一次修改',
      }),
    )
  })
  const openReference = navigationProps().onOpenProjectReference
  await act(async () => {
    renderedScriptSession.dispatch(
      new DeleteEntityBehaviorCommand({ scene: 's047', entity: 'e760' }, 'trigger', 'default'),
    )
  })

  await act(async () =>
    openReference(
      projectLocatorReference({
        kind: 'script-owner',
        owner: {
          kind: 'entity-behavior',
          sceneId: 's047',
          entityId: 'e760',
          channel: 'trigger',
          behaviorId: 'default',
        },
      }),
    ),
  )

  expect(window.location.search).toContain('module=item')
  expect(host.textContent).toContain('实体行为 s047/e760/trigger/default 不再存在')
})

function registeredNames() {
  const project = referenceProject()
  const scene = project.scenes[0]!
  scene.entries = { door: { label: '门', pos: { col: 3, row: 1, height: 0 } } }
  scene.hooks = {
    onEnter: {
      initial: 'arrival',
      variants: {
        arrival: {
          label: '进场',
          order: 0,
          flow: { kind: 'stages', initial: 'start', stages: [{ id: 'start', body: [] }] },
        },
      },
    },
  }
  return project
}

const missingBehavior = {
  kind: 'entity-behavior',
  sceneId: 's047',
  entityId: 'e760',
  channel: 'trigger',
  behaviorId: 'constructor',
} as const
const missingHook = {
  kind: 'scene-hook',
  sceneId: 's047',
  slot: 'onEnter',
  hookId: 'constructor',
} as const

test.each([
  [
    '场景命名落点',
    projectObjectReference({ kind: 'scene-entry', sceneId: 's047', entryId: 'constructor' }),
  ],
  ['实体行为', projectObjectReference(missingBehavior)],
  ['场景脚本方案', projectObjectReference(missingHook)],
  ['实体行为', projectLocatorReference({ kind: 'script-owner', owner: missingBehavior })],
  ['场景脚本方案', projectLocatorReference({ kind: 'script-owner', owner: missingHook })],
  ['世界变量', projectObjectReference({ kind: 'world-variable', id: 'constructor' })],
  ['资源', projectObjectReference({ kind: 'asset', id: 'constructor' })],
  [
    '世界精灵动作',
    projectObjectReference({
      kind: 'world-sprite-action',
      spriteId: 'hero',
      actionId: 'constructor',
    }),
  ],
  ['共享脚本', projectObjectReference({ kind: 'shared-script', id: 'constructor' })],
  [
    '共享脚本',
    projectLocatorReference({
      kind: 'script-owner',
      owner: { kind: 'shared-script', scriptId: 'constructor' },
    }),
  ],
] as const)('未登记的 %s 不受同名内置属性影响，保留当前页（%#）', async (label, reference) => {
  const { host } = await renderApp(registeredNames(), (files) => {
    const sprites = validateSprites(files['content/sprites.json'])
    sprites[0]!.poses = { open: { label: '开门', steps: [{ frame: 0, durationMs: 100 }] } }
    files['content/sprites.json'] = sprites
  })
  const before = window.location.search
  const open = navigationProps().onOpenProjectReference
  await act(async () => open(reference))
  expect(host.textContent).toContain(`引用位置已变化：${label} `)
  expect(host.textContent).toContain('constructor 不再存在')
  expect(window.location.search).toBe(before)
})

test('项目实际登记的 constructor 脚本与同名落点各自可定位', async () => {
  const project = registeredNames()
  project.sharedScripts = { constructor: { name: '出发', self: 'none' as const, body: [] } }
  project.scenes[0]!.entries = {
    constructor: { label: '船头', pos: { col: 1, row: 2, height: 0 } },
  }
  const { host } = await renderApp(project)
  const open = navigationProps().onOpenProjectReference
  await act(async () => open(projectObjectReference({ kind: 'shared-script', id: 'constructor' })))
  expect(new URL(window.location.href).searchParams.get('object')).toBe('constructor')
  expect(navigationProps().focusScriptId).toBe('constructor')
  await act(async () =>
    open(projectObjectReference({ kind: 'scene-entry', sceneId: 's047', entryId: 'constructor' })),
  )
  expect(host.querySelector('.scene-outline-action-row.selected')?.textContent).toContain('船头')
})
