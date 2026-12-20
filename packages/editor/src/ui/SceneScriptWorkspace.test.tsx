// @vitest-environment jsdom

import {
  type AuthorSceneDef,
  type AuthorScriptFlow,
  type FlowCursor,
  type SceneDef,
  validateAuthorScenes,
} from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import type { Playback } from '../core/playback.js'
import type {
  CanonicalScriptReference,
  ScriptCommandOwner,
  ScriptEditorState,
} from '../core/script-editor.js'
import {
  emptyScriptPreviewLibrary,
  type ScriptPreviewLibrary,
} from '../core/script-preview-library.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { installWorkspacePorts } from './__tests__/script-workspace-host.js'
import { CanonicalSceneScriptWorkspace } from './SceneScriptWorkspace.js'

type PreviewProbeProps = {
  scene: SceneDef
  canonicalFlow?: AuthorScriptFlow
  canonicalCursor?: FlowCursor
  startPlayback?: (paused: boolean) => void
  playback: Playback
  focusEntityId?: string
  focusTriggerActivation?: { on: 'interact' | 'touch'; range?: number }
  sceneFraming?: boolean
  hint?: string
}

const previewRender = vi.hoisted(() => vi.fn<(props: PreviewProbeProps) => void>())

function currentPreview(): PreviewProbeProps {
  const call = previewRender.mock.calls.at(-1)
  if (!call) throw new Error('workspace did not present a preview')
  return call[0]
}

function expectPreviewSource(key: string): void {
  const preview = currentPreview()
  if (!preview.startPlayback) throw new Error('missing authored preview')
  const start = vi.spyOn(preview.playback, 'playCanonical').mockImplementation(() => {})
  try {
    preview.startPlayback(false)
    expect(start).toHaveBeenCalledExactlyOnceWith(
      key,
      preview.canonicalFlow,
      expect.objectContaining({ cursor: preview.canonicalCursor }),
    )
  } finally {
    start.mockRestore()
  }
}
vi.mock('./PreviewCanvas.js', () => ({
  PreviewCanvas: (props: PreviewProbeProps) => {
    previewRender(props)
    return <div data-testid="preview" data-focus={props.focusEntityId ?? ''} />
  },
}))

function canonicalScene(
  id: string,
  sceneLabel: string,
  entityLabel: string,
  flagPrefix: string,
): AuthorSceneDef {
  return {
    id,
    mapId: 'start',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities: [
      {
        id: 'e1',
        sprite: 'hero',
        pos: { col: 1, row: 1, height: 0 },
        initialPage: 'default',
        pages: [{ id: 'default', label: '默认', trigger: 'legacy-001' }],
        behaviors: {
          trigger: {
            'legacy-001': {
              label: entityLabel,
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'start',
                stages: [
                  {
                    id: 'start',
                    body: [{ kind: 'setFlag', flag: `${flagPrefix}-entity`, value: true }],
                  },
                ],
              },
            },
          },
        },
      },
    ],
    hooks: {
      onEnter: {
        initial: 'default',
        variants: {
          default: {
            label: sceneLabel,
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'start',
              stages: [
                {
                  id: 'start',
                  body: [{ kind: 'setFlag', flag: `${flagPrefix}-scene`, value: true }],
                },
              ],
            },
          },
        },
      },
    },
  }
}

function shellScene(id: string): SceneDef {
  return {
    id,
    mapId: 'start',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities: [
      {
        id: 'e1',
        sprite: 'hero',
        pos: { col: 1, row: 1, height: 0 },
        facing: 'down',
      },
    ],
  }
}

const sceneA = shellScene('sA')
const sceneB = shellScene('sB')
const state: ScriptEditorState = {
  scenes: [
    canonicalScene('sA', 'A 进场方案', 'A 交互方案', 'a'),
    canonicalScene('sB', 'B 进场方案', 'B 交互方案', 'b'),
  ],
  items: [],
  sharedScripts: {},
}

describe('CanonicalSceneScriptWorkspace', () => {
  let host: HTMLDivElement
  let root: Root

  let project: Awaited<ReturnType<typeof loadLegalUiProject>>
  beforeEach(async () => {
    installWorkspacePorts()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0)
      return 1
    })
    previewRender.mockClear()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    project = await loadLegalUiProject('scene-script-selection')
  })

  afterEach(() => unmountHost({ root, host }))

  const scriptTab = (label: string): HTMLButtonElement => {
    const match = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((candidate) =>
      candidate.textContent?.includes(label),
    )
    if (!match) throw new Error(`script tab not found: ${label}`)
    return match
  }

  const renderWorkspace = async (
    scene: SceneDef,
    selectedEntityId: string | null,
    options?: {
      state?: ScriptEditorState
      selectedPageId?: string
      sceneSelected?: boolean
      initialStates?: ScriptPreviewLibrary
      focusReference?: { reference: CanonicalScriptReference; revision: number }
      focusOwner?: {
        owner: Extract<ScriptCommandOwner, { kind: 'entity-behavior' | 'scene-hook' }>
        revision: number
      }
    },
  ): Promise<void> => {
    const scripts = options?.state ?? state
    validateAuthorScenes(scripts.scenes)
    const assets = project.state
    await act(async () =>
      root.render(
        <CanonicalSceneScriptWorkspace
          scene={scene}
          state={scripts}
          selectedEntityId={selectedEntityId}
          selectedPageId={options?.selectedPageId}
          sceneSelected={options?.sceneSelected}
          initialStates={options?.initialStates}
          locale={assets.locale}
          sprites={assets.sprites}
          actorsById={Object.fromEntries(assets.actors.map((actor) => [actor.id, actor]))}
          leaderSpriteId="hero"
          assetBase={project.assetBase}
          projectMaps={assets.maps}
          mapIndex={assets.mapIndex}
          tilesets={assets.tilesets ?? []}
          assetCatalog={assets.assetCatalog}
          assetReader={createEditorAssetReader(project.source, assets)}
          playIdentity={{
            projectId: assets.manifest.id,
            workspaceId: '11111111-1111-4111-8111-111111111111',
            source: 'http',
          }}
          referenceStatus="current"
          onDispatch={() => {}}
          focusReference={options?.focusReference}
          focusOwner={options?.focusOwner}
        />,
      ),
    )
  }

  test('landing anchor selection exposes no scene or entity script owner', async () => {
    await renderWorkspace(sceneA, null)
    await renderWorkspace(sceneA, null, { sceneSelected: false })
    expect(host.querySelector('[role="tablist"]')).toBeNull()
    expect(host.textContent).toContain('落点属性在右侧编辑')
    expect(currentPreview().canonicalFlow).toBeUndefined()
    expect(currentPreview().startPlayback).toBeUndefined()
    await renderWorkspace(sceneA, null, { sceneSelected: true })
    expect(scriptTab('进场脚本').getAttribute('aria-selected')).toBe('true')
  })

  test('selected step drives body, playback and map cursor without changing initial', async () => {
    const author = canonicalScene('sA', 'A 进场', 'A 交互', 'A')
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'first',
      stages: [
        { id: 'first', body: [{ kind: 'giveMoney', delta: 101 }], next: 'second' },
        { id: 'second', body: [{ kind: 'giveMoney', delta: 7 }] },
      ],
    }
    const behavior = author.entities[0]!.behaviors!.trigger!['legacy-001']!
    behavior.flow = flow
    const selectedState = { ...state, scenes: [author] }
    await renderWorkspace(sceneA, 'e1', { state: selectedState })
    const button = host.querySelector<HTMLButtonElement>('[aria-label^="步骤 2，"]')!
    await act(async () => button.click())
    const preview = currentPreview()
    expect(preview.canonicalCursor).toEqual({ kind: 'stage', stage: 'second' })
    expect(host.querySelector('.canonical-script-tree')?.textContent).toContain('7')
    await act(async () => {
      preview.startPlayback?.(false)
      await settle()
    })
    expect(preview.playback.view.logs).toContain('💰 +7 钱')
    expect(preview.playback.view.logs).not.toContain('💰 +101 钱')
    expect(flow.initial).toBe('first')

    await act(async () => {
      preview.startPlayback?.(true)
      await settle()
    })
    expect(preview.playback.stepNumber).toBe(0)
    await act(async () => {
      preview.playback.step()
      await settle()
    })
    expect(preview.playback.view.logs).toContain('💰 +7 钱')

    behavior.flow = { ...flow, stages: [{ id: 'first', body: flow.stages[0]!.body }] }
    await renderWorkspace(sceneA, 'e1', { state: selectedState })
    const afterDelete = currentPreview()
    expect(afterDelete.canonicalCursor).toEqual({ kind: 'stage', stage: 'first' })
    expect(host.querySelector('.canonical-stage-card.active')?.textContent).toContain('步骤 1')
    await act(async () => {
      afterDelete.startPlayback?.(false)
      await settle()
    })
    expect(afterDelete.playback.view.logs).toContain('💰 +101 钱')
  })

  test('each selected step restores its own binding in both idle canvas and actual playback', async () => {
    const author = structuredClone(state)
    const flow = author.scenes[0]!.entities[0]!.behaviors!.trigger!['legacy-001']!.flow
    if (flow.kind !== 'stages') throw new Error('expected ordinary stages fixture')
    flow.stages.push({ id: 'later', body: [] })
    const entry = {
      sceneId: 'sA',
      entityId: 'e1',
      channel: 'trigger' as const,
      schemeId: 'legacy-001',
      stageId: 'start',
    }
    const library: ScriptPreviewLibrary = {
      ...emptyScriptPreviewLibrary(),
      states: [
        {
          id: 'a',
          name: '门口',
          scenes: [
            {
              sceneId: 'sA',
              entities: [{ entityId: 'e1', pos: { col: 6, row: 7, height: 0 } }],
            },
          ],
        },
        {
          id: 'b',
          name: '屋内',
          scenes: [
            {
              sceneId: 'sA',
              entities: [{ entityId: 'e1', pos: { col: 6, row: 3, height: 0 } }],
            },
          ],
        },
      ],
      bindings: [
        { entry, stateId: 'a' },
        { entry: { ...entry, stageId: 'later' }, stateId: 'b' },
      ],
    }
    await renderWorkspace(sceneA, 'e1', { state: author, initialStates: library })
    const preview = currentPreview
    expect(preview().scene.entities[0]!.pos.row).toBe(7)
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="步骤 2，"]')!.click(),
    )
    expect(preview().scene.entities[0]!.pos.row).toBe(3)
    await act(async () => {
      preview().startPlayback?.(true)
    })
    expect(preview().playback.entityPos('e1')?.row).toBe(3)
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="步骤 1，"]')!.click(),
    )
    expect(preview().playback.entityPos('e1')?.row).toBe(7)
    expect(preview().playback.mode).toBe('idle')
  })

  test('changing scene honors a registered constructor hook but drops the old selection if absent', async () => {
    const author = structuredClone(state)
    const variants = author.scenes[0]!.hooks!.onEnter!.variants
    const scheme: string = 'constructor'
    variants[scheme] = {
      label: '夜间进场',
      order: 1,
      flow: { kind: 'stages', initial: 'night', stages: [{ id: 'night', body: [] }] },
    }
    await renderWorkspace(sceneA, null, {
      state: author,
      focusOwner: {
        owner: { kind: 'scene-hook', sceneId: 'sA', slot: 'onEnter', hookId: scheme },
        revision: 1,
      },
    })
    expect(currentPreview().canonicalCursor).toEqual({ kind: 'stage', stage: 'night' })
    expect(host.querySelector('.script-scheme-card.active strong')?.textContent).toBe('夜间进场')
    await renderWorkspace(sceneB, null, { state: author })
    expect(currentPreview().canonicalCursor).toEqual({ kind: 'stage', stage: 'start' })
    expect(host.querySelector('.script-scheme-card.active strong')?.textContent).toBe('B 进场方案')
  })

  test('changing entity honors a registered constructor behavior but drops the old selection if absent', async () => {
    const author = structuredClone(state)
    const entity = author.scenes[0]!.entities[0]!
    author.scenes[0]!.entities.push({ ...structuredClone(entity), id: 'other' })
    const scheme: string = 'constructor'
    const guestFlow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'guest',
      stages: [{ id: 'guest', body: [] }],
    }
    entity.behaviors!.trigger![scheme] = { label: '客人对话', order: 1, flow: guestFlow }
    await renderWorkspace(sceneA, 'e1', {
      state: author,
      focusOwner: {
        owner: {
          kind: 'entity-behavior',
          sceneId: 'sA',
          entityId: 'e1',
          channel: 'trigger',
          behaviorId: scheme,
        },
        revision: 1,
      },
    })
    expect(currentPreview().canonicalCursor).toEqual({ kind: 'stage', stage: 'guest' })
    expect(host.querySelector('.script-scheme-card.active strong')?.textContent).toBe('客人对话')
    const nextScene = structuredClone(sceneA)
    nextScene.entities.push({ ...structuredClone(nextScene.entities[0]!), id: 'other' })
    await renderWorkspace(nextScene, 'other', { state: author })
    expect(currentPreview().canonicalCursor).toEqual({ kind: 'stage', stage: 'start' })
    expect(host.querySelector('.script-scheme-card.active strong')?.textContent).toBe('A 交互方案')
  })

  test('same scheme ID across entities and scenes never leaks selected steps', async () => {
    const author = canonicalScene('sA', 'A', 'A', 'A')
    author.entities[0]!.behaviors!.trigger!['legacy-001']!.flow = {
      kind: 'stages',
      initial: 'start',
      stages: [
        { id: 'start', body: [] },
        { id: 'second', body: [] },
      ],
    }
    author.entities.push({ ...structuredClone(author.entities[0]!), id: 'e2' })
    const ownState = { ...state, scenes: [author, canonicalScene('sB', 'B', 'B', 'B')] }
    await renderWorkspace(sceneA, 'e1', { state: ownState })
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="步骤 2，"]')!.click(),
    )
    expect(currentPreview().canonicalCursor).toEqual({
      kind: 'stage',
      stage: 'second',
    })
    const shell = structuredClone(sceneA)
    shell.entities.push({ ...structuredClone(shell.entities[0]!), id: 'e2' })
    await renderWorkspace(shell, 'e2', { state: ownState })
    expect(currentPreview().canonicalCursor).toEqual({
      kind: 'stage',
      stage: 'start',
    })
    expect(host.querySelector('.canonical-stage-card.active')?.textContent).toContain('步骤 1')
    await renderWorkspace(sceneB, 'e1', { state: ownState })
    expect(currentPreview().canonicalCursor).toEqual({
      kind: 'stage',
      stage: 'start',
    })
  })

  test('punctuation in legal entity and scheme names cannot transfer a preview step', async () => {
    const scene = canonicalScene('sA', 'A', 'A', 'A')
    function author(id: string, schemeId: string): AuthorSceneDef['entities'][number] {
      return {
        id,
        sprite: 'hero',
        pos: { col: 1, row: 1, height: 0 },
        initialPage: 'default',
        pages: [{ id: 'default', label: '默认', trigger: schemeId }],
        behaviors: {
          trigger: {
            [schemeId]: {
              label: id,
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'start',
                stages: [
                  { id: 'start', body: [] },
                  { id: 'second', body: [] },
                ],
              },
            },
          },
        },
      }
    }
    scene.entities = [author('e1', 'night:trigger:talk'), author('e1:trigger:night', 'talk')]
    const scenes = [scene]
    const shell: SceneDef = {
      ...sceneA,
      entities: scene.entities.map(({ id, pos }) => ({ id, pos, sprite: 'hero' })),
    }
    const options = { state: { ...state, scenes } }
    await renderWorkspace(shell, 'e1', options)
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label^="步骤 2，"]')!.click(),
    )
    expect(currentPreview().canonicalCursor).toEqual({ kind: 'stage', stage: 'second' })
    await renderWorkspace(shell, 'e1:trigger:night', options)
    expect(currentPreview().focusEntityId).toBe('e1:trigger:night')
    expect(currentPreview().canonicalCursor).toEqual({ kind: 'stage', stage: 'start' })
  })

  test('follows scene and entity selection and binds the preview to the new owner', async () => {
    await renderWorkspace(sceneA, 'e1')
    expect(scriptTab('交互脚本').getAttribute('aria-selected')).toBe('true')
    expect(host.textContent).toContain('A 交互方案')

    await renderWorkspace(sceneA, null)
    expect(scriptTab('进场脚本').getAttribute('aria-selected')).toBe('true')

    await renderWorkspace(sceneB, null)
    expect(host.textContent).toContain('B 进场方案')

    await renderWorkspace(sceneB, 'e1')
    expect(scriptTab('交互脚本').getAttribute('aria-selected')).toBe('true')
    expect(host.textContent).toContain('B 交互方案')
    expect(host.textContent).not.toContain('B 进场方案')
    expect(host.textContent).not.toContain('A 交互方案')

    const preview = currentPreview()
    expect(preview).toMatchObject({
      focusEntityId: 'e1',
      sceneFraming: false,
    })
    expectPreviewSource('["sB","e1","trigger","legacy-001"]:{"kind":"stage","stage":"start"}')
    expect(preview.canonicalFlow).toMatchObject({
      kind: 'stages',
      stages: [
        {
          body: [{ kind: 'setFlag', flag: 'b-entity' }],
        },
      ],
    })

    await renderWorkspace(sceneB, null)
    await renderWorkspace(sceneA, 'e1')
    expect(scriptTab('交互脚本').getAttribute('aria-selected')).toBe('true')
    expect(host.textContent).toContain('A 交互方案')
  })

  test('preview range follows the selected current page and ignores activation without a trigger behavior', async () => {
    const next = structuredClone(state)
    const entity = next.scenes[0]!.entities[0]!
    entity.behaviors!.trigger!.alternate = {
      label: '备用交互方案',
      order: 1,
      flow: {
        kind: 'stages',
        initial: 'start',
        stages: [{ id: 'start', body: [] }],
      },
    }
    entity.pages = [
      {
        id: 'default',
        label: '默认',
        trigger: 'legacy-001',
        triggerActivation: { on: 'interact', range: 1 },
      },
      {
        id: 'alternate',
        label: '备用',
        trigger: 'alternate',
        triggerActivation: { on: 'touch', range: 2 },
      },
      {
        id: 'inactive',
        label: '未绑定行为',
        triggerActivation: { on: 'touch', range: 5 },
      },
    ]

    await renderWorkspace(sceneA, 'e1', { state: next, selectedPageId: 'alternate' })
    expect(currentPreview().focusTriggerActivation).toEqual({ on: 'touch', range: 2 })

    await renderWorkspace(sceneA, 'e1', { state: next, selectedPageId: 'inactive' })
    expect(currentPreview().focusTriggerActivation).toBeUndefined()
  })

  test('teleport entry selects its flow without starting scene entry', async () => {
    const author = structuredClone(state)
    author.scenes[0]!.hooks!.onTeleport = {
      initial: 'out',
      variants: {
        out: {
          label: '出口方案',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'start',
            stages: [{ id: 'start', body: [{ kind: 'giveMoney', delta: 8 }] }],
          },
        },
      },
    }
    await renderWorkspace(sceneA, null, { state: author })
    expect(host.textContent).toContain('A 进场方案')
    await act(async () => scriptTab('传送出口').click())
    expect(scriptTab('传送出口').getAttribute('aria-selected')).toBe('true')
    expect(host.textContent).toContain('出口方案')
    expect(host.textContent).not.toContain('尚未创建')
    const preview = currentPreview()
    await act(async () => {
      preview.startPlayback?.(false)
      await settle()
    })
    expect(preview.playback.view.logs).toContain('💰 +8 钱')
  })

  test('automatic behavior with no scheme has its own hint and cannot play the interaction', async () => {
    await renderWorkspace(sceneA, 'e1')
    expect(currentPreview().startPlayback).toBeTypeOf('function')
    await act(async () => scriptTab('自动行为').click())
    expect(scriptTab('自动行为').getAttribute('aria-selected')).toBe('true')
    expect(currentPreview().hint).toBe('当前实体的自动行为尚未创建；可在下方新建。')
    expect(currentPreview().startPlayback).toBeUndefined()
  })

  test('an authored automatic behavior uses the automatic clock and its entity as self', async () => {
    const author = structuredClone(state)
    author.scenes[0]!.entities[0]!.behaviors!.auto = {
      walk: {
        label: '巡逻',
        order: 0,
        flow: {
          kind: 'stages',
          initial: 'go',
          stages: [{ id: 'go', body: [{ kind: 'wait', ms: 80 }] }],
        },
      },
    }
    await renderWorkspace(sceneA, 'e1', { state: author })
    await act(async () => scriptTab('自动行为').click())
    const preview = currentPreview()
    const start = vi.spyOn(preview.playback, 'playCanonical')
    await act(async () => {
      preview.startPlayback?.(false)
      await settle()
    })
    expect(start.mock.calls[0]?.[2]).toMatchObject({
      timing: 'auto',
      self: { scene: 'sA', entity: 'e1' },
      ownerId: 'e1',
      allowSceneEntry: false,
      runSceneEntry: false,
    })
    expect(preview.playback.mode).toBe('running')
    expect(preview.playback.activePath).toBe('go/0')
  })

  test('only exposes entity script tabs while an entity is selected', async () => {
    await renderWorkspace(sceneA, null)
    expect([...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual([
      '进场脚本',
      '传送出口',
    ])

    await renderWorkspace(sceneA, 'e1')
    expect([...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual([
      '交互脚本',
      '自动行为',
    ])

    await renderWorkspace(sceneA, null)
    expect(host.textContent).not.toContain('交互脚本')
    expect(host.textContent).not.toContain('自动行为')
  })

  test('引用定位会联动到目标实体方案、步骤和具体指令', async () => {
    const focusState = structuredClone(state)
    const targetEntity = focusState.scenes
      .find((candidate) => candidate.id === 'sB')!
      .entities.find((candidate) => candidate.id === 'e1')!
    targetEntity.behaviors ??= {}
    targetEntity.behaviors.trigger ??= {}
    targetEntity.behaviors.trigger.target = {
      label: '目标交互方案',
      order: 1,
      flow: {
        kind: 'stages',
        initial: 'first',
        stages: [
          {
            id: 'first',
            body: [{ kind: 'setFlag', flag: 'before-target', value: true }],
          },
          {
            id: 'second',
            body: [
              { kind: 'setFlag', flag: 'target-command', value: true },
              { kind: 'wait', ms: 80 },
            ],
          },
        ],
      },
    }
    const reference: CanonicalScriptReference = {
      kind: 'command',
      path: 'scenes.sB.entities.e1.behaviors.trigger.target.flow.stages.second.body[0]',
      locator: {
        kind: 'command',
        owner: {
          kind: 'entity-behavior',
          sceneId: 'sB',
          entityId: 'e1',
          channel: 'trigger',
          behaviorId: 'target',
        },
        container: { kind: 'step', stepId: 'second', section: 'body' },
        commandPath: '0',
      },
    }

    await renderWorkspace(sceneB, 'e1', {
      state: focusState,
      focusReference: { reference, revision: 7 },
    })

    expect(host.querySelector<HTMLElement>('.script-scheme-card.active strong')?.textContent).toBe(
      '目标交互方案',
    )
    expect(
      host.querySelector<HTMLElement>('.canonical-stage-card.active strong')?.textContent,
    ).toBe('步骤 2')
    const row = host.querySelector<HTMLElement>('[data-command-path="0"]')!
    expect(row.textContent).toContain('target-command')
    expect(row.classList.contains('sel')).toBe(true)
    expect(row.classList.contains('reference-focus-odd')).toBe(true)
    expect(document.activeElement).toBe(row)
  })

  test('owner 定位会选择非默认实体行为与非首场景钩子', async () => {
    const focusState = structuredClone(state)
    const canonical = focusState.scenes.find((candidate) => candidate.id === 'sB')!
    const targetEntity = canonical.entities.find((candidate) => candidate.id === 'e1')!
    targetEntity.behaviors ??= {}
    targetEntity.behaviors.trigger ??= {}
    targetEntity.behaviors.trigger.target = {
      label: '目标交互方案',
      order: 1,
      flow: {
        kind: 'stages',
        initial: 'start',
        stages: [{ id: 'start', body: [{ kind: 'setFlag', flag: 'target-owner', value: true }] }],
      },
    }
    canonical.hooks ??= {}
    canonical.hooks.onEnter ??= { initial: 'default', variants: {} }
    canonical.hooks.onEnter.variants.target = {
      label: '目标进场方案',
      order: 1,
      flow: {
        kind: 'stages',
        initial: 'start',
        stages: [{ id: 'start', body: [{ kind: 'setFlag', flag: 'target-hook', value: true }] }],
      },
    }

    await renderWorkspace(sceneB, 'e1', {
      state: focusState,
      focusOwner: {
        owner: {
          kind: 'entity-behavior',
          sceneId: 'sB',
          entityId: 'e1',
          channel: 'trigger',
          behaviorId: 'target',
        },
        revision: 7,
      },
    })
    expect(host.querySelector<HTMLElement>('.script-scheme-card.active strong')?.textContent).toBe(
      '目标交互方案',
    )
    expectPreviewSource('["sB","e1","trigger","target"]:{"kind":"stage","stage":"start"}')

    await renderWorkspace(sceneB, null, {
      state: focusState,
      focusOwner: {
        owner: {
          kind: 'scene-hook',
          sceneId: 'sB',
          slot: 'onEnter',
          hookId: 'target',
        },
        revision: 8,
      },
    })
    expect(host.querySelector<HTMLElement>('.script-scheme-card.active strong')?.textContent).toBe(
      '目标进场方案',
    )
    expectPreviewSource('["sB",null,"onEnter","target"]:{"kind":"stage","stage":"start"}')
  })
})
