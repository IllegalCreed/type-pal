import type {
  ApplyActorCondition,
  AssetId,
  ClearActorCondition,
  DialogueCue,
  Facing,
  FadeColor,
  GridPos,
  RuntimeScriptBinding,
  SceneReveal,
  SceneSpawn,
  SceneTransitionProfile,
  SpriteActionBinding,
  TeleportOutPresentation,
  WalkSpeed,
} from '@type-pal/content'
import type { BattleResult } from './battle/battle-result.js'

/** 游戏与编辑器共用的宿主端口。异步工作由本次播放的 signal 取消，脚本状态由运行时持有。 */
export interface ScriptHost {
  dialog(cue: DialogueCue, signal?: AbortSignal): Promise<void>
  clearDialog(): void
  /** 0x99 当前场景即时换底图；host 原子提交运行时 map 与当前场景 mapOverride。 */
  reloadMap?(mapId: string, signal?: AbortSignal, commitCanonical?: () => void): Promise<void>
  /** 0xA0 游戏通关退出:回标题屏(?menu;未存进度弃,同系统菜单 quit)。 */
  quitToTitle?(videos?: readonly AssetId[], signal?: AbortSignal): void | Promise<void>
  fade(dir: 'in' | 'out', ms: number, color?: FadeColor, signal?: AbortSignal): Promise<void>
  holdScreen?(color: 'black', token: string, signal?: AbortSignal): Promise<void>
  revealScreen?(token: string, signal?: AbortSignal, ditherMs?: number): Promise<void>
  /** 0x73 RGBA 逐像素渐变；host 持有帧快照与生命周期。 */
  ditherScreen(ms: number, signal?: AbortSignal): Promise<void>
  /** scene onEnter entry 的显式提交边界；普通脚本不得调用。 */
  revealSceneEntry?(reveal: SceneReveal, signal?: AbortSignal): Promise<void>
  /** 实体向玩家追一步(auto 循环内 = 持续追逐;撞上玩家由 host 触发 touch)。 */
  chaseStep(
    entityId: string,
    range: number,
    speed: number,
    floating: boolean,
    signal?: AbortSignal,
    worldStep?: true,
  ): Promise<void>
  /** 仅供基础指令使用。现行场景通过实体生命周期提交暂离。 */
  vanishEntity(entityId: string, seconds: number): void
  /** 读最近存档(无档 = 重开)。 */
  loadLastSave(signal?: AbortSignal): Promise<void>
  /** 战败流程(渐红 + 文案 + 读最近档)。 */
  gameOver(signal?: AbortSignal): Promise<void>
  wait(ms: number, signal?: AbortSignal): Promise<void>
  teleportParty(pos: GridPos, facing?: Facing): void
  loadScene(
    scene: string,
    spawn: SceneSpawn,
    signal?: AbortSignal,
    transition?: SceneTransitionProfile,
  ): Promise<void>
  /**
   * 0x15:朝向 + 脚本姿势帧。gesture 缺省 = 清姿势(站立);>0 = 姿势帧
   * (渲染 = dir*framesPerDir + gesture,走路/传送时清)。member 0 = 队长。
   */
  setPartyFacing(facing: Facing, gesture?: number, member?: number): void
  /** 0x65:换角色大世界精灵(异步:精灵可能需加载)。持续到下一次显式切换。 */
  setActorSprite(actor: string, sprite: string, signal?: AbortSignal): Promise<void>
  /** 0x1A:持久改角色形象(写 CharacterInstance.appearance,随存档;成年灵儿)。缺 = 该 host 不支持。 */
  setActorAppearance?(
    actor: string,
    patch: { spriteId?: string; portrait?: AssetId; battleSprite?: string },
    signal?: AbortSignal,
  ): Promise<void>
  /** 战斗演出:敌逃离战场(choreography 专用;大世界 host 打日志跳过)。 */
  fleeBattle(): void
  setEntityState(entity: string, state: number): void
  setEntityFacing(entity: string, facing: Facing): void
  /** Explicit one-shot turn using live ground-plane positions; no pose/control changes. */
  faceEntityToParty(entity: string): void
  setEntityFrame(entity: string, frame: number): void
  /** 播放实体当前精灵的预制动作；单次 Promise 在动作完成/被替换/停止时兑现。 */
  playEntityAction(
    entity: string,
    binding: SpriteActionBinding,
    signal?: AbortSignal,
  ): Promise<void>
  /** 清除剧情覆盖动作；reset=true 令页默认动作从自己的 startAtMs 重启。 */
  stopEntityAction(entity: string, reset: boolean): void
  giveItem(itemId: string, count: number, signal?: AbortSignal): void | Promise<void>
  loseItem(itemId: string, count: number): void
  giveMoney(delta: number): void
  playSound(asset: AssetId): void
  playMusic(asset: AssetId, signal?: AbortSignal): void | Promise<void>
  stopMusic(): void
  /** 氛围(昼夜):切全局氛围(全帧乘法滤镜;原版 0x53/0x54 全局调色板 flag)。 */
  setAmbience(ambience: string): void
  /** 显式定位权威:接管/归还(缺省全部)。 */
  takeEntity(entityId: string): void
  releaseEntity(entityId?: string): void
  /** 载具:party 挂上/下载具;ride = 骑行走位(阻塞)。 */
  mountParty(
    entityId: string,
    dx: number,
    dy: number,
    riders?: Array<{ id: string; dx: number; dy: number }>,
    preserveFormation?: boolean,
  ): void
  unmountParty(): void
  ride(entityId: string, to: GridPos, speed: WalkSpeed, signal?: AbortSignal): Promise<void>
  /** 队伍变更(D22 reserve):members = 角色模板 id 有序表。 */
  setParty(members: readonly string[], signal?: AbortSignal): Promise<void>
  /** 剧情显式施加角色当前状态；按稳定角色模板 id 查当前队伍与后备队伍。 */
  applyActorCondition(
    actor: string,
    condition: ApplyActorCondition,
    signal?: AbortSignal,
  ): void | Promise<void>
  /** 剧情显式清除角色当前状态；按稳定角色模板 id 查当前队伍与后备队伍。 */
  clearActorCondition(
    actor: string,
    condition: ClearActorCondition,
    signal?: AbortSignal,
  ): void | Promise<void>
  /** 宿主先预载精灵，成功且仍在执行时才由脚本宿主提交跟随者列表。 */
  setFollowers(sprites: readonly string[], signal?: AbortSignal): Promise<void>
  moveEntity(entity: string, to: GridPos, speed: WalkSpeed, signal?: AbortSignal): Promise<void>
  stepEntity(entity: string, dir: Facing): void
  animEntity(entity: string): void
  nudgeEntity(entity: string, dx: number, dy: number): void
  moveParty(to: GridPos, speed: WalkSpeed, signal?: AbortSignal): Promise<void>
  nudgeParty(dx: number, dy: number, layer: number, facing?: Facing): void
  cameraPan(
    dx: number,
    dy: number,
    frames: number,
    signal?: AbortSignal,
    startImmediately?: true,
  ): Promise<void>
  cameraSnap(to?: GridPos): void
  setEntityAuto(entity: string, script: RuntimeScriptBinding): void
  setEntityTrigger(entity: string, script: RuntimeScriptBinding): void
  setEntityTriggerMode(
    entity: string,
    on: 'interact' | 'touch' | undefined,
    range: number | undefined,
  ): void
  startBattle(
    enemyTeamId: string,
    opts?: {
      auto?: boolean
      boss?: boolean
      fieldId?: number
      music?: AssetId | null
      /** 遭遇专属战斗演出(startBattle.choreography;对话绑遭遇而非敌种)。 */
      choreography?: import('@type-pal/content').BattleChoreography[]
    },
    signal?: AbortSignal,
  ): Promise<BattleResult>
  /** 传送出口(0x38):跑当前场景 onTeleport;成功返回 true,场景无此槽返回 false(调用方走 onFail)。 */
  teleportOut(signal?: AbortSignal, presentation?: TeleportOutPresentation): Promise<boolean>
  /** 过场编排:按稳定 AssetId 播视频，阻塞至播完或跳过。 */
  playVideo(asset: AssetId, signal?: AbortSignal): Promise<void>
  /** 过场编排:按稳定 AssetId 播真彩帧动画，阻塞至播完或跳过。 */
  playFrameAnimation(
    asset: AssetId,
    opts?: {
      frameRate?: number
      startFrame?: number
      endFrame?: number
      holdLastFrame?: boolean
      initialFadeInMs?: number
    },
    signal?: AbortSignal,
  ): Promise<void>
  clearFrameAnimation(): void
  /** 交给商店或当铺，等关店后再继续脚本。 */
  openShop(shop: number, mode: 'buy' | 'sell', signal?: AbortSignal): Promise<void>
  confirm(signal?: AbortSignal): Promise<boolean>
  // ── 条件查询(hasItem/hasMoney/inParty 的数据源)──
  query: {
    hasItem(itemId: string, atLeast: number): boolean
    ownsItem(itemId: string, atLeast: number): boolean
    money(): number
    inParty(actorId: string): boolean
    /** 0x74 洪大夫治伤门:全队活人 HP 均满(满则不触发治疗对白/加血)。 */
    allFullHp(): boolean
    /** 0x86 将军冢玉佛珠门:全队装备该物(itemId)件数 ≥ atLeast。 */
    itemEquipped(itemId: string, atLeast: number): boolean
    /** Entity identity membership, independently of distance or visibility. */
    entityInScene(id: string): boolean
    entitiesNear(from: string, to: string, range: number): boolean
    facingEntity(id: string, range: number): boolean
    /** 预览或渲染端当前场景的标识。 */
    sceneId?(): string
  }
  /** 宿主能力或内容异常上报(dev toast + console;生产静默日志)。 */
  report(msg: string): void
  /** 震动时长按 40 毫秒一帧计，零立即停止。 */
  shakeScreen?(timeFrames: number, level: number): void
  toggleDayNight?(fadeMs: number): void
  /** 仅对指定资源池生效。省略范围的作者指令由适配器选中两项。 */
  increaseHpMp?(amount: number, pools: 'hp' | 'mp' | 'both'): void
  /** 复活体力以体力上限的十分之一为单位。 */
  revivePartyAll?(tenths: number): void
  /** roleIdx 是原盘角色号，独立于当前队伍顺序。 */
  learnSkill?(roleIdx: number, skillId: string): void
  /** 仅投影到当前场景。跨场景的持久坐标由脚本宿主按场景和实体写入。 */
  setEntityPos?(id: string, pos: { col: number; row: number }): void
  setEntityPosRelParty?(id: string, dcol: number, drow: number): void
  getEntityState?(id: string): number | undefined
  /** 按原盘角色号与装备槽卸装，all 表示全部装备。 */
  unequipRole?(roleIdx: number, slot: number | 'all'): void
}
