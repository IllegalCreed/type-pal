import {
  type EntityDef,
  type Facing,
  type GridPos,
  gridToPixel,
  type SpriteDef,
  spriteScreenY,
  type WorldState,
} from '@type-pal/content'
import type { ActiveScene } from './active-scene.js'
import type { LoadedSprite } from './assets.js'
import { expectDefined } from './defined.js'
import type { MotionSource } from './entity-motion.js'
import { hostilePoseStride } from './entity-walk.js'
import type { Camera, Renderer, SpriteDraw } from './render.js'
import { renderSceneFrame } from './render-scene.js'
import { advanceWave, WorldWaveRenderer } from './screen-wave.js'
import {
  actualFrameIndex,
  animFrameIndex,
  idleFrameIndex,
  loopFrameIndex,
  walkFrameIndex,
} from './sprite-anim.js'

type PartyMember = WorldState['party'][number]

export interface DerivedFollower {
  pos: GridPos
  facing: Facing
}

export interface WorldSpriteInput {
  entities: readonly EntityDef[]
  visible(entity: EntityDef): boolean
  entitySprite(id: string): SpriteDef | undefined
  loadedSprite(definition: SpriteDef): LoadedSprite | undefined
  entityGait(id: string): number | undefined
  entityGaitSource?(id: string): MotionSource | undefined
  entityExplicitAnimation(id: string): number | undefined
  entityActionFrame(id: string): number | undefined
  entityIdleWalkPhase?(entity: EntityDef): number | undefined
  entityLayer(id: string): number | undefined
  party: readonly PartyMember[]
  partyVisual(member: PartyMember): { def: SpriteDef; frames: LoadedSprite } | undefined
  player: Readonly<{
    pos: GridPos
    facing: Facing
    walking: boolean
    stepFrame: number
    layer: number
  }>
  followers: readonly (DerivedFollower | undefined)[]
  extraFollowerSpriteIds: readonly string[]
  extraFollowerPosition(slot: number): DerivedFollower | undefined
  spriteById(id: string): SpriteDef | undefined
  now(): number
}

interface WorldPainterHost {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  worldScale: number
  createCanvas(): HTMLCanvasElement
  contextFor(canvas: HTMLCanvasElement): CanvasRenderingContext2D
  createRenderer(context: CanvasRenderingContext2D, scene: WorldPresentationScene): Renderer
}

type WorldPresentationScene = Pick<
  ActiveScene<Renderer>,
  'map' | 'room' | 'palette' | 'tiles' | 'renderer' | 'rendererForWave'
>

type EntityFrameInput = Pick<
  WorldSpriteInput,
  | 'entityGait'
  | 'entityGaitSource'
  | 'entityExplicitAnimation'
  | 'entityActionFrame'
  | 'entityIdleWalkPhase'
  | 'now'
>

function entityFrameIndex(
  input: EntityFrameInput,
  entity: EntityDef,
  layout: SpriteDef['layout'],
  count: number,
  fixedOffset: number | undefined,
): number {
  const facing = entity.facing ?? 'down'
  if (fixedOffset !== undefined)
    return actualFrameIndex(idleFrameIndex(layout, facing, count) + fixedOffset, count)
  const gait = input.entityGait(entity.id)
  if (gait !== undefined) {
    // 静态布局的敌对追逐沿整条帧带走，其余行走只使用方向组。
    if (input.entityGaitSource?.(entity.id) === 'hostile') {
      const stride = hostilePoseStride(entity.hostile?.chase, gait)
      if (!stride) return idleFrameIndex(layout, facing, count)
      if (layout.kind === 'static') return animFrameIndex(layout, facing, stride, count)
      return walkFrameIndex(layout, facing, stride, count)
    }
    return walkFrameIndex(layout, facing, gait, count)
  }
  const explicit = input.entityExplicitAnimation(entity.id)
  if (explicit !== undefined) return animFrameIndex(layout, facing, explicit, count)
  const action = input.entityActionFrame(entity.id)
  if (action !== undefined) return actualFrameIndex(action, count)
  if (layout.kind === 'loop') return loopFrameIndex(layout, input.now(), count)
  const idleWalk = input.entityIdleWalkPhase?.(entity)
  return idleWalk === undefined
    ? idleFrameIndex(layout, facing, count)
    : animFrameIndex(layout, facing, idleWalk, count)
}

function partyFrameIndex(
  layout: SpriteDef['layout'],
  count: number,
  player: WorldSpriteInput['player'],
  facing: Facing,
  gesture?: number | null,
): number {
  // 脚本指定的姿势覆盖最后一步，直到下一次移动释放它。偏移 0 也算指定。
  if (gesture != null)
    return actualFrameIndex(idleFrameIndex(layout, facing, count) + gesture, count)
  return player.walking
    ? walkFrameIndex(layout, facing, player.stepFrame, count)
    : idleFrameIndex(layout, facing, count)
}

/** World-only drawing owner: visual overrides, wave phase/canvas and sprite assembly. */
export class WorldScenePresentation {
  private readonly entityFrames = new Map<string, number>()
  // 这里记录本轮加入绘制队列的实际帧。是否被视口裁掉、最终画到屏幕，由 renderer 判定。
  private readonly renderedEntityFrames = new Map<string, number>()
  private readonly followerPoses = new Map<PartyMember['id'], { facing: Facing; gesture: number }>()
  private gesture: number | null = null
  private readonly wave = new WorldWaveRenderer()
  private waveCanvas: HTMLCanvasElement | null = null

  constructor(private readonly host: WorldPainterHost) {}

  get partyGesture(): number | null {
    return this.gesture
  }

  setPartyGesture(gesture: number | null): void {
    this.gesture = gesture
  }

  setFollowerPose(memberId: PartyMember['id'], facing: Facing, gesture: number): void {
    this.followerPoses.set(memberId, { facing, gesture })
  }

  clearFollowerPoses(): void {
    this.followerPoses.clear()
  }

  clearPartyPoses(): void {
    this.setPartyGesture(null)
    this.clearFollowerPoses()
  }

  setEntityFrame(id: string, frame: number): void {
    this.entityFrames.set(id, frame)
  }

  entityFrame(id: string): number | undefined {
    return this.entityFrames.get(id)
  }

  renderedEntityFrame(id: string): number | undefined {
    return this.renderedEntityFrames.get(id)
  }

  hasEntityFrame(id: string): boolean {
    return this.entityFrames.has(id)
  }

  clearEntityFrame(id: string): void {
    this.entityFrames.delete(id)
  }

  clearEntityFrames(): void {
    this.entityFrames.clear()
  }

  sprites(input: WorldSpriteInput): SpriteDraw[] {
    // 呈现采集在两次组帧之间仍读上一帧。重新组帧时一并释放已离场实体的记录。
    this.renderedEntityFrames.clear()
    const sprites: SpriteDraw[] = []
    this.appendEntities(sprites, input)
    this.appendLeader(sprites, input)
    this.appendFollowers(sprites, input)
    this.appendExtraFollowers(sprites, input)
    return sprites
  }

  private appendEntities(sprites: SpriteDraw[], input: WorldSpriteInput): void {
    for (const entity of input.entities) {
      if (!input.visible(entity)) continue
      const definition = input.entitySprite(entity.id)
      if (!definition) continue
      const loaded = input.loadedSprite(definition)
      if (!loaded) continue
      const frameIndex = entityFrameIndex(
        input,
        entity,
        definition.layout,
        loaded.frames.length,
        this.entityFrames.get(entity.id),
      )
      const frame = loaded.frames[frameIndex]
      if (!frame) continue
      this.renderedEntityFrames.set(entity.id, frameIndex)
      const pixel = gridToPixel(entity.pos)
      // Asset contract: anchor the current frame at its foot centre. Layer affects sort/cover only;
      // renderScene owns the shared +7 landing offset and must not receive it twice.
      const effectiveLayer = input.entityLayer(entity.id) ?? entity.zBias ?? 0
      sprites.push({
        frame,
        worldX: pixel.x,
        worldY: spriteScreenY(entity.pos),
        anchorX: Math.floor(frame.width / 2),
        anchorY: frame.height,
        coverILayer: effectiveLayer * 8 + 2,
        coverSortOffset: effectiveLayer * 8 + 9,
        baseYBias: effectiveLayer,
        eventObject: true,
        occlusionTrigger: false,
      })
    }
  }

  private appendLeader(sprites: SpriteDraw[], input: WorldSpriteInput): void {
    const leader = input.party[0]
    if (!leader) return
    const leaderVisual = input.partyVisual(leader)
    if (!leaderVisual) return
    const { def: leaderDefinition, frames: leaderFrames } = leaderVisual
    const leaderFrameIndex = partyFrameIndex(
      leaderDefinition.layout,
      leaderFrames.frames.length,
      input.player,
      input.player.facing,
      this.gesture,
    )
    const leaderFrame = leaderFrames.frames[leaderFrameIndex]
    if (leaderFrame) {
      const pixel = gridToPixel(input.player.pos)
      sprites.push(partySprite(leaderFrame, input.player.pos, pixel, input.player.layer, true))
    }
  }

  private appendFollowers(sprites: SpriteDraw[], input: WorldSpriteInput): void {
    for (let partyIndex = 1; partyIndex < input.party.length; partyIndex++) {
      const follower = input.followers[partyIndex]
      const member = input.party[partyIndex]
      if (!follower || !member) continue
      const visual = input.partyVisual(member)
      if (!visual) continue
      const pose = this.followerPoses.get(member.id)
      const frameIndex = partyFrameIndex(
        visual.def.layout,
        visual.frames.frames.length,
        input.player,
        pose?.facing ?? follower.facing,
        pose?.gesture,
      )
      const frame = visual.frames.frames[frameIndex]
      if (!frame) continue
      sprites.push(
        partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, true),
      )
    }
  }

  private appendExtraFollowers(sprites: SpriteDraw[], input: WorldSpriteInput): void {
    for (let runtimeSlot = 0; runtimeSlot < input.extraFollowerSpriteIds.length; runtimeSlot++) {
      const spriteId = expectDefined(input.extraFollowerSpriteIds[runtimeSlot])
      const definition = input.spriteById(spriteId)
      if (!definition) continue
      const loaded = input.loadedSprite(definition)
      if (!loaded) continue
      const follower = input.extraFollowerPosition(runtimeSlot)
      if (!follower) continue
      // The guest walks on the opposite foot in the three-frame gait.
      const { layout } = definition
      const player = input.player
      const step =
        layout.kind === 'directional' && layout.framesPerDir === 3
          ? player.stepFrame + 2
          : player.stepFrame
      const frameIndex = player.walking
        ? walkFrameIndex(layout, follower.facing, step, loaded.frames.length)
        : idleFrameIndex(layout, follower.facing, loaded.frames.length)
      const frame = loaded.frames[frameIndex]
      if (!frame) continue
      sprites.push(
        partySprite(frame, follower.pos, gridToPixel(follower.pos), input.player.layer, false),
      )
    }
  }

  renderWorld(input: {
    scene: WorldPresentationScene
    camera: Camera
    sprites: readonly SpriteDraw[]
    vars: Record<string, number>
    advanceWaveFrame: boolean
  }): Camera {
    const { camera } = input
    const eventViewport = {
      width: this.host.canvas.width / this.host.worldScale,
      height: this.host.canvas.height / this.host.worldScale,
    }
    const waveAmplitude = advanceWave(input.vars, input.advanceWaveFrame)
    if (waveAmplitude > 0) {
      const waveCanvas = this.ensureWaveCanvas()
      const waveContext = this.host.contextFor(waveCanvas)
      const waveRenderer = input.scene.rendererForWave(() =>
        this.host.createRenderer(waveContext, input.scene),
      )
      renderSceneFrame(waveContext, waveRenderer, {
        map: input.scene.map,
        room: input.scene.room,
        camera,
        sprites: [],
        worldScale: this.host.worldScale,
        layers: { skipCover: true },
      })
      this.wave.apply(
        this.host.context,
        waveCanvas,
        waveAmplitude,
        this.host.worldScale,
        input.advanceWaveFrame,
      )
      this.host.context.save()
      try {
        this.host.context.scale(this.host.worldScale, this.host.worldScale)
        this.host.context.imageSmoothingEnabled = false
        input.scene.renderer.renderScene(input.scene.map, input.scene.room, camera, input.sprites, {
          skipBase: true,
          eventViewport,
        })
      } finally {
        this.host.context.restore()
      }
    } else {
      renderSceneFrame(this.host.context, input.scene.renderer, {
        map: input.scene.map,
        room: input.scene.room,
        camera,
        sprites: input.sprites,
        worldScale: this.host.worldScale,
        layers: { eventViewport },
      })
    }
    return camera
  }

  private ensureWaveCanvas(): HTMLCanvasElement {
    this.waveCanvas ??= this.host.createCanvas()
    if (
      this.waveCanvas.width !== this.host.canvas.width ||
      this.waveCanvas.height !== this.host.canvas.height
    ) {
      this.waveCanvas.width = this.host.canvas.width
      this.waveCanvas.height = this.host.canvas.height
    }
    return this.waveCanvas
  }
}

function partySprite(
  frame: LoadedSprite['frames'][number],
  position: GridPos,
  pixel: Readonly<{ x: number; y: number }>,
  layer: number,
  partyMember: boolean,
): SpriteDraw {
  return {
    frame,
    worldX: pixel.x,
    worldY: spriteScreenY(position),
    anchorX: Math.floor(frame.width / 2),
    anchorY: frame.height,
    sortOffset: 10,
    coverILayer: layer * 8 + 6,
    coverSortOffset: layer * 8 + 10,
    // Keep append order for equal depths: leader, companions, then extra followers.
    baseYBias: layer,
    // Party membership is explicit; extra follower depth slots do not make them party members.
    occlusionTrigger: partyMember,
  }
}
