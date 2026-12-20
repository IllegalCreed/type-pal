import {
  type ActorDef,
  type AuthorCommand,
  type AuthorSceneDef,
  checkAuthorCommands,
  type SceneDef,
  type ShopDef,
  validateActors,
  validateAuthorScenes,
  validateItems,
  validateShops,
  validateSprites,
  validateWorldVariableRegistryV1,
} from '@type-pal/content'
import { loadCurrentProjectFrom } from '@type-pal/reforge'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, vi } from 'vitest'
import {
  battleTrialProjectFiles,
  fixtureSource,
} from '../../core/__tests__/battle-trial-project.js'
import { createEditorAssetReader } from '../../core/editor-asset-reader.js'
import { createScriptReferenceCatalog } from '../../core/script-reference-catalog.js'
import { CanonicalScriptBodyEditor, type CanonicalScriptEditorContext } from '../ScriptEditor.js'
import type { EditorCommandScope } from '../script-command-description.js'

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const dispose of cleanups.splice(0).reverse()) dispose()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

export async function commandForm(
  command: AuthorCommand,
  options: {
    requireLeafFormRow?: boolean
    includeEntity?: boolean
    includeSecondEntity?: boolean
    otherScene?: AuthorSceneDef
    includeSharedScript?: boolean
    additionalActors?: readonly ActorDef[]
    prepareProject?: (files: Record<string, unknown>) => void | Promise<void>
    shops?: readonly ShopDef[]
    commandScope?: EditorCommandScope
    onOpenEntity?: CanonicalScriptEditorContext['onOpenEntity']
    onOpenSound?: CanonicalScriptEditorContext['onOpenSound']
  } = {},
) {
  const scope = options.commandScope
  const validation = {
    rootScope: scope?.kind ?? 'script',
    ...(scope?.kind === 'flow' ? { stageIds: new Set(scope.steps.map((step) => step.id)) } : {}),
  }
  checkAuthorCommands([command], 'form.input', validation)
  const nodeBuffer = 'node:buffer'
  const native: { Blob: typeof Blob } = await import(nodeBuffer)
  vi.stubGlobal('Blob', native.Blob)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const files = await battleTrialProjectFiles()
  if (options.additionalActors?.length)
    files['content/actors.json'] = [
      ...validateActors(files['content/actors.json']),
      ...options.additionalActors,
    ]
  await options.prepareProject?.(files)
  const source = fixtureSource(files)
  const project = await loadCurrentProjectFrom(source)
  const scene: SceneDef & AuthorSceneDef = {
    id: 'start',
    mapId: 'start',
    entry: { pos: { col: 4, row: 3, height: 2 }, facing: 'down' },
    entries: {
      door: { label: '正门', pos: { col: 1, row: 2, height: 3 }, facing: 'up' },
      back: { label: '后门', pos: { col: 7, row: 8, height: 0 }, facing: 'left' },
    },
    entities: options.includeEntity
      ? [
          { id: 'npc', sprite: 'hero', pos: { col: 1, row: 1, height: 0 } },
          ...(options.includeSecondEntity
            ? [{ id: 'npc-2', sprite: 'hero', pos: { col: 2, row: 1, height: 0 } }]
            : []),
        ]
      : [],
  }
  const authorScene: AuthorSceneDef = {
    id: scene.id,
    mapId: scene.mapId,
    entry: structuredClone(scene.entry),
    entries: structuredClone(scene.entries),
    hooks: {
      onEnter: {
        variants: {
          arrival: {
            label: '进门',
            order: 0,
            flow: { kind: 'stages', initial: 'start', stages: [{ id: 'start', body: [] }] },
          },
        },
      },
    },
    entities: options.includeEntity
      ? [
          {
            id: 'npc',
            sprite: 'hero',
            pos: { col: 1, row: 1, height: 0 },
            initialPage: 'default',
            pages: [
              { id: 'default', label: '默认', trigger: 'talk' },
              { id: 'silent', label: '静默', trigger: 'talk' },
            ],
            behaviors: {
              trigger: {
                talk: {
                  label: '交谈',
                  order: 0,
                  flow: { kind: 'stages', initial: 'start', stages: [{ id: 'start', body: [] }] },
                },
              },
            },
          },
          ...(options.includeSecondEntity
            ? [{ id: 'npc-2', sprite: 'hero', pos: { col: 2, row: 1, height: 0 } }]
            : []),
        ]
      : [],
  }
  const other: SceneDef & AuthorSceneDef = {
    id: 'other',
    mapId: 'start',
    entry: { pos: { col: 9, row: 6, height: 0 }, facing: 'right' },
    entities: [],
  }
  const scenes = validateAuthorScenes([authorScene, options.otherScene ?? other])
  const originalSprite = project.spritesById.hero
  if (!originalSprite) throw new Error('fixture requires actual starter sprite')
  const sprites = validateSprites(
    [
      ...Object.values(project.spritesById),
      { ...structuredClone(originalSprite), id: 'alternate', label: '备用精灵' },
    ],
    project.assetCatalog,
  )
  const shops = validateShops(
    options.shops ?? [
      { id: 2, items: ['trial-herb'] },
      { id: 9, items: [] },
    ],
  )
  const worldVariables = validateWorldVariableRegistryV1({
    opened: { kind: 'flag', name: '开门', description: '入口开关', initial: false },
    ready: { kind: 'flag', name: '准备', description: '', initial: true },
    score: { kind: 'number', name: '分数', description: '', initial: 0 },
    count: { kind: 'number', name: '数量', description: '背包计数', initial: 2 },
  })
  const reader = createEditorAssetReader(source, {
    manifest: project.manifest,
    assetCatalog: project.assetCatalog,
    assetBlobs: {},
  })
  const references = createScriptReferenceCatalog({
    locale: project.locale,
    items: validateItems(files['content/items.json']),
    skills: Object.values(project.skills),
    actors: Object.values(project.actorsById),
    poisons: project.poisons,
    sprites,
    battleSprites: Object.values(project.battleSpritesById),
    ambiences: project.ambiences,
    mapIndex: project.mapIndex,
    assetCatalog: project.assetCatalog,
  })
  const onOpenWorldVariable = vi.fn()
  const onOpenBattleSprite = vi.fn()
  const context: CanonicalScriptEditorContext = {
    commandScope: scope,
    state: {
      scenes,
      items: project.authorContent.items,
      sharedScripts: options.includeSharedScript
        ? { 'shared/user/heal': { name: '治疗', self: 'none', body: [{ kind: 'wait', ms: 1 }] } }
        : {},
    },
    currentSceneId: 'start',
    shellScenes: [scene, other],
    locale: project.locale,
    assetCatalog: project.assetCatalog,
    audioResolver: reader,
    assetReader: reader,
    references,
    worldVariables,
    actors: project.actorsById,
    battleSprites: Object.values(project.battleSpritesById),
    sprites,
    shops,
    ambiences: project.ambiences,
    onOpenWorldVariable,
    onOpenBattleSprite,
    onOpenEntity: options.onOpenEntity,
    onOpenSound: options.onOpenSound,
  }
  const data = {
    locale: context.locale,
    scenes: context.shellScenes,
    state: context.state,
    catalog: context.assetCatalog,
    actors: context.actors,
    sprites,
    shops,
    ambiences: context.ambiences,
    worldVariables,
    battleSprites: context.battleSprites,
  }
  const dataBefore = structuredClone(data)
  const body = [command],
    before = structuredClone(body)
  const onChange = vi.fn<(next: AuthorCommand[]) => void>()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  cleanups.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  await act(async () =>
    root.render(createElement(CanonicalScriptBodyEditor, { body, context, onChange })),
  )
  const commandRow = host.querySelector('.cmd-row')
  if (!commandRow) throw new Error('public editor did not render command row')
  await act(async () => commandRow.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  if (options.requireLeafFormRow !== false) expect(document.querySelector('.cf-row')).not.toBeNull()
  expect(document.body.textContent).not.toContain('应用 JSON')
  function unchanged() {
    expect(body).toEqual(before)
    expect(data).toEqual(dataBefore)
  }
  function pending() {
    expect(onChange).not.toHaveBeenCalled()
    unchanged()
  }
  async function finish(expected: AuthorCommand) {
    pending()
    checkAuthorCommands([expected], 'form.expected', validation)
    await click('完成')
    expect(onChange).toHaveBeenCalledExactlyOnceWith([expected])
    const output = onChange.mock.calls[0]?.[0]
    checkAuthorCommands(output, 'form.output', validation)
    unchanged()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  }
  async function finishUnchanged() {
    await click('完成')
    pending()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  }
  return {
    body,
    before,
    onChange,
    context,
    onOpenWorldVariable,
    onOpenBattleSprite,
    finish,
    finishUnchanged,
    pending,
    unchanged,
  }
}

export function row(label: string) {
  const found = [...document.querySelectorAll('.cf-row, .ds-field, .ds-check-label')].find(
    (e) =>
      (e.matches('.ds-check-label') ? e : e.querySelector('.cf-label, .ds-field__label'))
        ?.textContent === label,
  )
  if (!found) throw new Error(`missing current form row ${label}`)
  return found
}
export async function input(label: string, value: string | number, index = 0) {
  const field = row(label).querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input:not([type="checkbox"]), textarea',
  )[index]
  if (!field) throw new Error(`missing field ${label}/${index}`)
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  if (!setter) throw new Error('native input setter unavailable')
  await act(async () => {
    setter.call(field, String(value))
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
export async function choose(label: string, option: string, index = 0) {
  const trigger = row(label).querySelectorAll<HTMLButtonElement>('[role="combobox"]')[index]
  if (!trigger) throw new Error(`missing combobox ${label}/${index}`)
  if (trigger.getAttribute('aria-expanded') !== 'true') await act(async () => trigger.click())
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (e) => e.textContent === option || e.textContent?.startsWith(option),
  )
  if (!found)
    throw new Error(
      `missing option ${option}: ${[...document.querySelectorAll('[role="option"]')].map((e) => e.textContent)}`,
    )
  await act(async () => found.click())
}
export async function click(label: string) {
  const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (e) => e.textContent === label || e.getAttribute('aria-label') === label,
  )
  if (!button) throw new Error(`missing button ${label}`)
  await act(async () => button.click())
}
export async function checkbox(label: string) {
  const element = row(label).querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (!element) throw new Error(`missing checkbox ${label}`)
  await act(async () => element.click())
}
