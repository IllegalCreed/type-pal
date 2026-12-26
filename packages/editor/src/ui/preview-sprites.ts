import {
  type ActorDef,
  type AuthorCommand,
  type AuthorScriptFlow,
  type AuthorScriptLibrary,
  commandSpriteTaggedReferencesAtNode,
  type Facing,
  type GridPos,
  gridToPixel,
  resolveEntitySpriteId,
  type SceneDef,
  type SpriteDef,
  spriteScreenY,
} from '@type-pal/content'
import {
  actualFrameIndex,
  animFrameIndex,
  idleFrameIndex,
  type SpriteDraw,
  walkFrameIndex,
} from '@type-pal/reforge'
import type { PlaybackView } from '../core/playback.js'
import { registeredValue } from '../core/script-editor-state.js'
import type { StageAssets } from './scene-stage.js'

/** 预览还会令隐藏实体显形。只跟随起播流程能够引用的共享脚本，多个入口共用一次访问记录。 */
export function previewSpriteAssets(
  scene: SceneDef,
  actorsById: Readonly<Record<string, ActorDef>>,
  sprites: ReadonlyMap<string, SpriteDef>,
  partySprites: readonly (string | undefined)[],
  flows: readonly AuthorScriptFlow[],
  sharedScripts: AuthorScriptLibrary = {},
): Set<string> {
  const assets = new Set<string>()
  const include = (id: string | undefined) => {
    const definition = id ? sprites.get(id) : undefined
    if (definition) assets.add(definition.asset)
  }
  for (const id of partySprites) include(id)
  for (const entity of scene.entities) include(resolveEntitySpriteId(entity, actorsById))

  const visitedShared = new Set<string>()
  const walk = (commands: readonly AuthorCommand[]): void => {
    for (const command of commands) {
      for (const ref of commandSpriteTaggedReferencesAtNode(command, 'preview')) {
        if (ref.kind === 'world-sprite') include(ref.sprite)
      }
      if (command.kind === 'branch') {
        walk(command.then)
        walk(command.else ?? [])
      } else if (command.kind === 'confirm') {
        walk(command.onYes)
        walk(command.onNo)
      } else if (command.kind === 'startBattle') {
        walk(command.onLose ?? [])
        walk(command.onFlee ?? [])
      } else if (command.kind === 'loop' || command.kind === 'repeat') {
        walk(command.body)
      } else if (command.kind === 'teleportOut') {
        walk(command.onFail ?? [])
      } else if (command.kind === 'callScript' && !visitedShared.has(command.script)) {
        visitedShared.add(command.script)
        const shared = registeredValue(sharedScripts, command.script)
        if (shared) walk(shared.body)
      }
    }
  }
  for (const flow of flows) {
    if (flow.kind === 'acquisition') continue
    for (const stage of flow.stages) {
      walk(stage.entry?.prepare ?? [])
      walk(stage.body)
    }
  }
  return assets
}

export function previewSpriteDraws(
  scene: SceneDef,
  view: Pick<PlaybackView, 'player' | 'partyLayer' | 'entity'>,
  actorsById: Readonly<Record<string, ActorDef>>,
  sprites: ReadonlyMap<string, SpriteDef>,
  loaded: StageAssets['spritesByAsset'],
  leader: SpriteDef | undefined,
  showHidden: boolean,
): SpriteDraw[] {
  const draws: SpriteDraw[] = []
  function append(
    sprite: SpriteDef | undefined,
    pos: GridPos,
    facing: Facing,
    fixed: number | null | undefined,
    step: number | undefined,
    anim?: number,
    options?: Pick<
      SpriteDraw,
      'baseYBias' | 'alpha' | 'sortOffset' | 'coverILayer' | 'coverSortOffset' | 'occlusionTrigger'
    >,
  ) {
    if (!sprite) return
    const frames = loaded.get(sprite.asset)?.frames
    if (!frames) return
    // 定帧是相对站姿的偏移。显式 0 同样覆盖走帧，取帧以实际解码数为界。
    const { layout } = sprite
    const count = frames.length
    let index: number
    if (fixed != null)
      index = actualFrameIndex(idleFrameIndex(layout, facing, count) + fixed, count)
    else if (step !== undefined) index = walkFrameIndex(layout, facing, step, count)
    else if (anim !== undefined) index = animFrameIndex(layout, facing, anim, count)
    else index = idleFrameIndex(layout, facing, count)
    const frame = frames[index]
    if (!frame) return
    draws.push({
      frame,
      worldX: gridToPixel(pos).x,
      worldY: spriteScreenY(pos),
      anchorX: Math.floor(frame.width / 2),
      anchorY: frame.height,
      ...options,
    })
  }

  for (const entity of scene.entities) {
    const overlay = view.entity.get(entity.id)
    const hidden = overlay?.hidden ?? entity.hidden
    if (hidden && !showHidden) continue
    const id = resolveEntitySpriteId(entity, actorsById)
    append(
      id ? sprites.get(id) : undefined,
      overlay?.pos ?? entity.pos,
      overlay?.facing ?? entity.facing ?? 'down',
      overlay?.frame,
      overlay?.walkStep,
      overlay?.anim,
      {
        baseYBias: entity.zBias,
        ...(hidden ? { alpha: 0.45 } : {}),
      },
    )
  }
  const player = view.player
  const costume = player.spriteId ? sprites.get(player.spriteId) : undefined
  const layer = view.partyLayer
  append(
    costume ?? leader,
    player.pos,
    player.facing,
    player.gesture,
    player.walkStep,
    undefined,
    layer === undefined
      ? undefined
      : {
          sortOffset: 10,
          coverILayer: layer * 8 + 6,
          coverSortOffset: layer * 8 + 10,
          baseYBias: layer,
          occlusionTrigger: true,
        },
  )
  return draws
}
