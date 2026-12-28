import {
  type AcquisitionItems,
  type ActorDef,
  type AuthorSceneDef,
  type AuthorScriptFlow,
  type AuthorScriptLibrary,
  buildEntityLifecycleReferenceIndex,
  type EntityAddress,
  emptyWorldScriptState,
  type FlowCursor,
  type GridPos,
  type RuntimeSceneDef,
  type RuntimeScriptFlow,
  type RuntimeScriptLibrary,
  resolveAuthorDialogueTree,
  type SpriteLayout,
  type WorldSceneHookState,
  type WorldState,
} from '@type-pal/content'
import {
  previewArrivalExists,
  previewScriptEntityStates,
  type ScriptPreviewState,
} from './script-preview-library.js'

export interface CanonicalPlaybackOptions {
  scene: AuthorSceneDef
  /** 起播时一次投影的独立定义；切场景不重新应用初态。 */
  scenes?: readonly AuthorSceneDef[]
  items?: AcquisitionItems
  sharedScripts: AuthorScriptLibrary
  actorsById: Readonly<Record<string, ActorDef>>
  self?: EntityAddress
  timing?: 'auto' | 'interactive'
  allowSceneEntry?: boolean
  runSceneEntry?: boolean
  /** 正在预览的进场方案，仅在本次播放的临时世界里推进。 */
  onEnterHook?: string
  paused?: boolean
  ownerId?: string
  cursor?: FlowCursor
  touchLanding?: { position: GridPos; layout: SpriteLayout }
}

/** 场景和共享脚本只为本轮投影。目标场景按需解析，重访仍使用起播时的定义与本轮的现场。 */
export function preparePlaybackProject(
  flow: AuthorScriptFlow,
  options: Pick<
    CanonicalPlaybackOptions,
    | 'scene'
    | 'scenes'
    | 'items'
    | 'sharedScripts'
    | 'actorsById'
    | 'self'
    | 'onEnterHook'
    | 'cursor'
  >,
  initialState: ScriptPreviewState | undefined,
) {
  const runtimeFlow: RuntimeScriptFlow = resolveAuthorDialogueTree(
    flow,
    options.actorsById,
    'preview.flow',
    {
      items: options.items,
      self: options.self,
    },
  )
  const runtimeScene: RuntimeSceneDef = resolveAuthorDialogueTree(
    options.scene,
    options.actorsById,
    'preview.scene',
    { items: options.items },
  )
  const runtimeSharedScripts: RuntimeScriptLibrary = resolveAuthorDialogueTree(
    options.sharedScripts,
    options.actorsById,
    'preview.sharedScripts',
    { items: options.items },
  )
  const sceneDefinitions = new Map((options.scenes ?? []).map((scene) => [scene.id, scene]))
  sceneDefinitions.set(options.scene.id, options.scene)
  const script = emptyWorldScriptState()
  script.entityState = previewScriptEntityStates(initialState)
  const arrivals = new Map<string, WorldSceneHookState>()
  function prepareArrival(sceneId: string, onEnter: { hook: string; at: FlowCursor }) {
    if (!previewArrivalExists(sceneDefinitions.get(sceneId), onEnter)) {
      const step = onEnter.at.kind === 'completed' ? '已完成' : onEnter.at.stage
      throw new Error(`初始状态引用了失效的入场方案或步骤 ${sceneId} / ${onEnter.hook} / ${step}`)
    }
    arrivals.set(sceneId, {
      onEnter: {
        selection: { kind: 'use', value: onEnter.hook },
        cursor: structuredClone(onEnter),
      },
    })
  }
  for (const { sceneId, onEnter } of initialState?.scenes ?? []) {
    if (onEnter) prepareArrival(sceneId, onEnter)
  }
  // 手选步骤优先于预设。之后重访这个场景时，沿用真实入口写回的进度。
  if (options.onEnterHook !== undefined) {
    prepareArrival(options.scene.id, {
      hook: options.onEnterHook,
      at: options.cursor ?? { kind: 'stage', stage: runtimeFlow.initial },
    })
  }
  if (arrivals.size) script.behaviors.scenes = Object.fromEntries(arrivals)
  const scratch = {
    party: [],
    money: 0,
    learnedSkills: {},
    inventory: [],
    entityLifecycles: {},
    script,
  } satisfies WorldState
  const resolvedScenes = new Map([[runtimeScene.id, runtimeScene]])
  const sourceScene = (sceneId: string): AuthorSceneDef => {
    const source = sceneDefinitions.get(sceneId)
    if (!source) throw new Error(`预览没有作者场景定义 ${sceneId}，无法解析绑定`)
    return source
  }
  const resolveScene = (sceneId: string): RuntimeSceneDef => {
    const cached = resolvedScenes.get(sceneId)
    if (cached) return cached
    const source = sourceScene(sceneId)
    const resolved = resolveAuthorDialogueTree(
      source,
      options.actorsById,
      `preview.scene.${sceneId}`,
      { items: options.items },
    )
    resolvedScenes.set(sceneId, resolved)
    return resolved
  }
  return {
    runtimeFlow,
    runtimeSharedScripts,
    scratch,
    sourceScene,
    resolveScene,
    lifecycleReferences: buildEntityLifecycleReferenceIndex([...sceneDefinitions.values()]),
  }
}
