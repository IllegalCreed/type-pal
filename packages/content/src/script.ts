/**
 * 内存投影的指令、页与步骤。编辑器用它们描述命令，场景宿主读取有效页和入口。
 * 作者文件以 AuthorCommand 为准，执行与保存分别使用 RuntimeCommand 和 WorldScriptState。
 */
import type { ActorConditionCommand } from './actor-condition.js'
import type { AssetId } from './asset.js'
import { assertObject, validateOptionalAssetId } from './content-validation-fields.js'
import type { GridPos } from './grid.js'
import type { DialogueCue, Facing } from './index.js'
import { checkProjectedLeaf, checkProjectedSceneTarget } from './projected-command-fields.js'
import { checkScriptRef, type ScriptRef } from './script-validation-shapes.js'
import type { SpriteActionBinding } from './sprite.js'

export { checkCameraPanStart } from './projected-command-fields.js'

export interface TeleportOutPresentation {
  gatherParty?: boolean
  arrivalSound?: AssetId
}

type ScriptBinding =
  | { stages: ScriptStage[]; script?: never }
  | { script: ScriptRef; stages?: never }

/** 场景脚本的运行时绑定;可内联 stages,也可引用分片脚本。 */
export type RuntimeScriptBinding = ScriptStage[] | ScriptRef

/** 供指令树描述条件。展示时只保留实体编号，执行时仍需完整场景地址。 */
export type ScriptCondition =
  | { kind: 'flag'; flag: string; is: boolean }
  | { kind: 'var'; var: string; op: '==' | '!=' | '>=' | '<=' | '>' | '<'; value: number }
  /** 原版 0x95：当前场景是否为指定场景。 */
  | { kind: 'currentScene'; scene: string }
  | { kind: 'entityState'; entity: string; is: number }
  | { kind: 'entityInScene'; entity: string }
  | { kind: 'entitiesNear'; from: string; to: string; range: number }
  /** 原版 0x81：目标实体在当前场景可见，且位于队伍朝向前方的指定格距内。 */
  | { kind: 'facingEntity'; entity: string; range?: number }
  | { kind: 'chance'; percent: number } // 原版 0x06 jumpByRate
  | { kind: 'hasItem'; itemId: string; atLeast?: number }
  /** 背包与当前队伍装备合计；原版 PAL_CountItem / 0x20 的真值。 */
  | { kind: 'ownsItem'; itemId: string; atLeast?: number }
  | { kind: 'itemEquipped'; itemId: string; atLeast?: number } // 按全队装备数量判断
  | { kind: 'allFullHp' }
  | { kind: 'hasMoney'; atLeast: number }
  | { kind: 'inParty'; actorId: string }
  | { kind: 'all'; of: ScriptCondition[] }
  | { kind: 'any'; of: ScriptCondition[] }
  | { kind: 'not'; cond: ScriptCondition }

/**
 * 跨场景落位：缺省用场景默认落点，entryId 用命名落点，pos 可指定坐标或 current。
 * facing 是命令级覆盖，不属于目标身份。
 */
export type SceneSpawn =
  | { entryId: string; pos?: never; facing?: Facing }
  | { pos: GridPos | 'current'; entryId?: never; facing?: Facing }
  | { entryId?: never; pos?: never; facing?: Facing }

export type SceneTransitionProfile =
  | { kind: 'modern'; outMs: 260; inMs: 260; color: 'black' }
  | { kind: 'source'; outMs: number; inMs: number; color: 'black'; evidenceId: string }

export type LoadSceneCommand = {
  kind: 'loadScene'
  scene: string
  transition?: SceneTransitionProfile
} & SceneSpawn

/** Palette-independent fades can target an exact 8-bit RGB color. */
export type FadeColor = 'black' | 'red' | readonly [number, number, number]

export type Command =
  // 演出 / 对话
  | { kind: 'dialog'; cue: DialogueCue }
  | { kind: 'clearDialog' } // 原版 0x05 redrawScreen 的语义核(清对话箱)
  | { kind: 'fade'; dir: 'in' | 'out'; ms?: number; color?: FadeColor }
  /** 同画面按相同 token 揭幕，切场或取消释放持有，黑屏不进入存档。 */
  | { kind: 'holdScreen'; color: 'black'; token: string }
  | { kind: 'revealScreen'; token: string; ditherMs?: number }
  /** 原版 0x73:把上一帧按 6 相位 × 12 级逐像素渐变为当前世界帧。 */
  | { kind: 'ditherScreen'; ms?: number }
  /** 播放工程内视频资产；阻塞至播放完毕或被跳过。 */
  | { kind: 'playVideo'; asset: AssetId }
  /** 播放工程内真彩帧动画；帧区间闭合，frameRate 覆盖容器逐帧时长。 */
  | {
      kind: 'playFrameAnimation'
      asset: AssetId
      startFrame?: number
      endFrame?: number
      frameRate?: number
      holdLastFrame?: boolean
      initialFadeInMs?: number
    }
  | { kind: 'clearFrameAnimation' }
  /** 单次尝试追逐。持续追逐由自动行为调度，worldStep 使用世界节拍。 */
  | { kind: 'chasePlayer'; range?: number; speed?: number; floating?: boolean; worldStep?: true }
  /** 旧投影的临时消失。当前运行态的隐藏与恢复由实体生命周期命令管理。 */
  | { kind: 'vanishEntity'; entity?: string; seconds?: number }
  | { kind: 'loadLastSave' }
  | { kind: 'gameOver' }
  | { kind: 'wait'; ms: number }
  // 队伍 / 场景
  | { kind: 'teleportParty'; pos: GridPos; facing?: Facing } // 场景内瞬移(0x46)
  | LoadSceneCommand // 门传送模式折叠(0x59[+0x46+0x50])
  // member 缺省为队长；编号按执行时队伍解析，只更新该角色姿势。
  // gesture 缺省为所选方向站立帧；非零为该站立帧后的姿势偏移。
  | { kind: 'setPartyFacing'; facing: Facing; gesture?: number; member?: number }
  // 实体
  | { kind: 'setEntityState'; entity: string; state: number } // 0x49;≤0 隐,≥2 挡路
  // 对同一批实体设置状态。当前作者命令用场景与实体组成的地址列表。
  | { kind: 'setMultiEntityState'; entities: string[]; state: number }
  | { kind: 'setEntityPos'; entity: string; pos: GridPos } // 0x13 实体绝对定位(持久+活体双写)
  | { kind: 'setEntityPosRelParty'; entity: string; dcol: number; drow: number } // 0x12 相对队伍格偏移摆位
  | { kind: 'shakeScreen'; frames: number; level: number } // 0x35 震屏(time 帧/level;time=0 关)
  | { kind: 'setScreenWave'; level: number; progression: number } // 0x71 屏幕水波(状态入 vars 随存档)
  | { kind: 'setEntityLayer'; entity: string; layer: number } // 0x7E 实体图层(只进深度键 +8px/层)
  | { kind: 'increaseHpMp'; delta: number; pools?: 'hp' | 'mp' | 'both' } // 0x1B-1D 全队资源变化;缺省 both
  | { kind: 'revivePartyAll'; tenths: number } // 按体力上限的十分之几复活
  | { kind: 'learnSkill'; role: number; skill: string } // 0x55 角色学仙术(role 0-based)
  | { kind: 'unequip'; role: number; slot: number | 'all' } // 0x23 卸装(退回背包)
  | { kind: 'toggleDayNight'; ms: number } // 0x80 昼夜切换(op0==0 → 3200ms 否则 800ms)
  | { kind: 'setFollowers'; sprites: string[] } // 0x98 编外跟随者 SpriteDef.id(空=清)
  | { kind: 'setSceneMapOverride'; scene?: string; mapId: string } // 0x99 换图(scene 缺=当前即时重载)
  | { kind: 'halveMoney' } // 0x8F 金钱减半(酒剑仙赌局;运行时算 delta)
  | { kind: 'setEntityFacing'; entity: string; facing: Facing } // 0x0F/0x16
  | { kind: 'setEntityFrame'; entity: string; frame: number } // 0x14/0x0F op1
  /** 播放目标实体当前精灵中的预制动作。sprite+action 是持久、可诊断的复合引用。 */
  | {
      kind: 'playEntityAction'
      entity: string
      sprite: string
      action: string
      loop: boolean
      startAtMs?: number
      /** 单次动作缺省阻塞至完成；循环动作不得等待。 */
      wait?: boolean
    }
  /** 停止剧情临时动作；reset=true 时页默认动作从自身 startAtMs 重新开始。 */
  | { kind: 'stopEntityAction'; entity: string; reset: boolean }
  // 覆写保留到下一次显式切换。
  | { kind: 'setActorSprite'; actor: string; sprite: string }
  | {
      kind: 'setActorAppearance'
      actor: string
      spriteId?: string
      portrait?: AssetId
      battleSprite?: string
    }
  // 只用于战斗演出，大世界宿主收到时记录并忽略。
  | { kind: 'fleeBattle' }
  // terminate 无奖励退出，won 和 lost 按胜败结算。
  | { kind: 'endBattle'; result: 'terminate' | 'won' | 'lost' }
  /** 结束当前调用，在被调用脚本中不跳过调用方剩余正文。 */
  | { kind: 'returnScript' }
  | { kind: 'quitToTitle'; videos?: AssetId[] }
  // 世界状态
  | { kind: 'giveItem'; itemId: string; count?: number }
  | { kind: 'loseItem'; itemId: string; count?: number }
  | { kind: 'giveMoney'; delta: number }
  | { kind: 'setFlag'; flag: string; value: boolean }
  | { kind: 'setVar'; var: string; value: number }
  | { kind: 'addVar'; var: string; delta: number }
  // 声音 / 战斗配置
  | { kind: 'playSound'; asset: AssetId }
  | { kind: 'playMusic'; asset: AssetId }
  | { kind: 'stopMusic' }
  | { kind: 'setAmbience'; ambience: string }
  // 走位与演出
  | { kind: 'moveEntity'; entity: string; to: GridPos; speed: WalkSpeed } // 阻塞:直线走到(原版 walkTo)
  | { kind: 'stepEntity'; entity: string; dir: Facing } // 单步(0x0B-0E:设向+走一步)
  | { kind: 'animEntity'; entity: string } // 0x87:仅推动画帧(不位移)
  | { kind: 'nudgeEntity'; entity: string; dx: number; dy: number } // 0x7D/0x6C:像素位移(瞬时)
  | { kind: 'moveParty'; to: GridPos; speed: WalkSpeed } // 阻塞:队伍走到
  /**
   * 0x6E 队伍相对单步(带走姿)。layer 是原版第三操作数的逻辑层号；
   * 缺省按 0 兼容手写脚本。原版每次 0x6E 都覆盖 wLayer，执行时缺省值也必须清回 0。
   * 编排转向段可选 facing，保留离格前的方向给跟随队员。
   */
  | { kind: 'nudgeParty'; dx: number; dy: number; layer?: number; facing?: Facing }
  // 战斗结果分支属于本场遭遇。auto 启用自动战斗，boss 限制逃跑。
  | {
      kind: 'startBattle'
      enemyTeamId: string
      onLose?: Command[]
      onFlee?: Command[]
      auto?: boolean
      boss?: boolean
      /** 本场专属的战场与战斗音乐。 */
      fieldId?: number
      music?: AssetId | null
      /** 同一敌种在不同遭遇中可以有不同的开场白与结束条件。 */
      choreography?: import('./enemy.js').BattleChoreography[]
    }
  // 尝试当前场景的有效传送出口。没有可执行的出口时走 onFail。
  | ({ kind: 'teleportOut'; onFail?: Command[] } & TeleportOutPresentation)
  | { kind: 'openShop'; shop: number; mode: 'buy' | 'sell' }
  | { kind: 'confirm'; onYes: Command[]; onNo: Command[] }
  // 平移与重置跟随分离，角色移动期间保留相机偏移。
  | { kind: 'cameraPan'; dx: number; dy: number; frames: number; startImmediately?: true }
  | { kind: 'cameraSnap'; to?: GridPos } // 绝对跳到格(to)/回正跟随(缺省)
  // 内存投影保留内联阶段和分片引用，作者工程用具名的行为、页与场景钩子。
  | ({ kind: 'setEntityAuto'; entity: string } & ScriptBinding)
  | ({ kind: 'setSceneOnEnter'; scene: string } & ScriptBinding) // 0x6D op1:覆写进场脚本
  | ({ kind: 'setSceneOnTeleport'; scene: string } & ScriptBinding) // 0x6D op2:覆写传送出口
  | { kind: 'clearSceneScripts'; scene: string } // 0x6D both-zero:显式禁用双槽
  | ({ kind: 'setEntityTrigger'; entity: string } & ScriptBinding) // 0x25;触发方式沿用当前
  | { kind: 'setEntityTriggerMode'; entity: string; on?: 'interact' | 'touch'; range?: number } // 0x40;on 缺省=关
  // 显式接管与归还
  | { kind: 'takeEntity'; entity: string }
  | { kind: 'releaseEntity'; entity?: string } // 缺省 = 归还全部
  // 挂载后队伍随载具移动，解除挂载时保留当前位置。
  | {
      kind: 'mountParty'
      entity: string
      dx?: number
      dy?: number
      preserveFormation?: boolean
      riders?: Array<{ entity: string; dx?: number; dy?: number }>
    }
  | { kind: 'unmountParty' }
  | { kind: 'ride'; entity: string; to: GridPos; speed: WalkSpeed }
  // 按模板编号的顺序重排队伍，离队者状态保留在后备队。
  | { kind: 'setParty'; members: string[] }
  /** 剧情只修改已实例化角色的当前临时状态；不改 setParty 语义。 */
  | ActorConditionCommand
  // 控制流
  | { kind: 'branch'; cond: ScriptCondition; then: Command[]; else?: Command[] }
  /** 受控调用：目标正常结束后返回当前命令体。 */
  | { kind: 'callScript'; ref: ScriptRef; self?: string }
  /** 尾转移：目标结束后不返回当前命令体。 */
  | { kind: 'jumpScript'; ref: ScriptRef; self?: string }

export type WalkSpeed = 'slow' | 'normal' | 'fast' | 'run'

/** 场景入场把目标世界交给呈现层的唯一提交边界。 */
export type SceneReveal =
  | { kind: 'dither'; ms: number; source: 'previousPresentedFrame' }
  | { kind: 'fade'; outMs: number; inMs: number; withBody?: true }
  | { kind: 'cut' }

/** 仅 scene onEnter stage 可声明；prepare 在目标画面尚未呈现时执行。 */
export interface SceneEntryPresentation {
  prepare: Command[]
  reveal: SceneReveal
}

type SceneEntryPrepareSafety = 'safe' | 'blocked'

/**
 * 投影阶段对隐藏准备段的限制。作者指令表复用键集合，再移除旧命令并加入结构化命令。
 * 作者准备段的执行约束由 checkBaseAuthorCommands 依据上下文检查。
 */
export const SCENE_ENTRY_PREPARE_SAFETY = {
  addVar: 'safe',
  animEntity: 'safe',
  applyActorCondition: 'safe',
  branch: 'blocked',
  callScript: 'blocked',
  cameraPan: 'blocked',
  cameraSnap: 'safe',
  chasePlayer: 'blocked',
  clearDialog: 'safe',
  clearActorCondition: 'safe',
  clearSceneScripts: 'safe',
  confirm: 'blocked',
  dialog: 'blocked',
  ditherScreen: 'blocked',
  endBattle: 'safe',
  fade: 'blocked',
  fleeBattle: 'safe',
  gameOver: 'blocked',
  giveItem: 'safe',
  giveMoney: 'safe',
  halveMoney: 'safe',
  holdScreen: 'blocked',
  increaseHpMp: 'safe',
  jumpScript: 'blocked',
  learnSkill: 'safe',
  loadLastSave: 'blocked',
  loadScene: 'blocked',
  loseItem: 'safe',
  mountParty: 'safe',
  moveEntity: 'blocked',
  moveParty: 'blocked',
  nudgeEntity: 'safe',
  nudgeParty: 'safe',
  openShop: 'blocked',
  playMusic: 'safe',
  playEntityAction: 'blocked',
  stopMusic: 'safe',
  playFrameAnimation: 'blocked',
  clearFrameAnimation: 'safe',
  playSound: 'safe',
  playVideo: 'blocked',
  quitToTitle: 'blocked',
  releaseEntity: 'safe',
  revealScreen: 'blocked',
  revivePartyAll: 'safe',
  ride: 'blocked',
  setActorAppearance: 'blocked',
  setActorSprite: 'safe',
  setAmbience: 'safe',
  setEntityAuto: 'safe',
  setEntityFacing: 'safe',
  setEntityFrame: 'safe',
  setEntityLayer: 'safe',
  setEntityPos: 'safe',
  setEntityPosRelParty: 'safe',
  setEntityState: 'safe',
  setEntityTrigger: 'safe',
  setEntityTriggerMode: 'safe',
  setFlag: 'safe',
  setFollowers: 'safe',
  setMultiEntityState: 'safe',
  setParty: 'safe',
  setPartyFacing: 'safe',
  setSceneMapOverride: 'blocked',
  setSceneOnEnter: 'safe',
  setSceneOnTeleport: 'safe',
  setScreenWave: 'safe',
  setVar: 'safe',
  shakeScreen: 'safe',
  startBattle: 'blocked',
  stepEntity: 'safe',
  returnScript: 'blocked',
  stopEntityAction: 'safe',
  takeEntity: 'safe',
  teleportOut: 'blocked',
  teleportParty: 'safe',
  toggleDayNight: 'safe',
  unequip: 'safe',
  unmountParty: 'safe',
  vanishEntity: 'safe',
  // PAL 的场景入场脚本会在清对话后等待数帧，再修改目标场景实体并揭示画面。
  // wait 不读取/呈现目标世界，因而可以在隐藏目标画面的 prepare 阶段安全执行。
  wait: 'safe',
} as const satisfies Record<Command['kind'], SceneEntryPrepareSafety>

/**
 * 投影按数组下标引用步骤。当前游戏只从投影读取入口是否存在及揭幕信息，
 * 进度由 WorldScriptState.behaviors 按场景、实体、通道与具名步骤持有。
 */
export interface ScriptStage {
  /** 仅场景 onEnter 使用：先准备隐藏目标世界，再显式 reveal，最后执行 body。 */
  entry?: SceneEntryPresentation
  body: Command[]
  next?: 'advance' | number
}

/** 触发口:原版 triggerMode 1-3=按键交互(search),4-8=走近自动(touch)。 */
export interface TriggerSpec {
  on: 'interact' | 'touch'
  /** 触发距离(格);interact 缺省 1,touch 缺省 0。 */
  range?: number
  stages: ScriptStage[]
}

/** 当前呈现页保留可用入口与默认动作，脚本正文由运行时按地址选择。 */
export interface EntityPage {
  state?: number
  trigger?: TriggerSpec
  /** 当前页的声明式默认动作；与 auto 行为脚本并列，不把纯动画伪装成脚本。 */
  animation?: SpriteActionBinding
  auto?: { stages: ScriptStage[] }
}

/** 当前场景呈现用的独立副本。跨场景进度与存档只认 WorldScriptState。 */
export interface ProjectedWorldScriptState {
  vars: Record<string, number>
  entityState: Record<string, number>
  entityPos?: Record<string, GridPos>
  entityLayer?: Record<string, number>
  followers?: string[]
}

export interface CheckCommandsOptions {
  /** 同步执行的分支继承该限制，新安装的行为按它自己的通道重新判定。 */
  forbidLoadScene?: boolean
}

type ProjectedCommand = Record<string, unknown> & { kind: Command['kind'] }

function requireKind(value: unknown, path: string): asserts value is ProjectedCommand {
  if (typeof value !== 'object' || !value || !('kind' in value) || typeof value.kind !== 'string')
    throw new Error(`${path}: 缺 kind`)
  if (value.kind === 'unmigrated') throw new Error(`${path}: 旧工程产物,请用迁移器重新生成`)
  if (!Object.hasOwn(SCENE_ENTRY_PREPARE_SAFETY, value.kind))
    throw new Error(`${path}.kind: 未知命令 ${JSON.stringify(value.kind)}`)
}

function checkBinding(command: ProjectedCommand, path: string): void {
  const { script, stages, kind } = command
  if (script !== undefined) {
    if (stages !== undefined) throw new Error(`${path}: stages 与 script 不能同时存在`)
    checkScriptRef(script, `${path}.script`)
    return
  }
  // 空表只在动态换页时表示停用。
  if (Array.isArray(stages) && !stages.length) return
  checkStages(stages, `${path}.stages`, {
    allowSceneEntry: kind === 'setSceneOnEnter',
    forbidLoadScene: kind === 'setEntityAuto',
  })
}

function checkCommand(
  command: ProjectedCommand,
  path: string,
  options: CheckCommandsOptions,
): void {
  switch (command.kind) {
    case 'branch':
      checkCommands(command.then, `${path}.then`, options)
      if (command.else !== undefined) checkCommands(command.else, `${path}.else`, options)
      return
    case 'confirm':
      checkCommands(command.onYes, `${path}.onYes`, options)
      checkCommands(command.onNo, `${path}.onNo`, options)
      return
    case 'startBattle':
      if (command.onLose !== undefined) checkCommands(command.onLose, `${path}.onLose`, options)
      if (command.onFlee !== undefined) checkCommands(command.onFlee, `${path}.onFlee`, options)
      return
    case 'teleportOut':
      if (command.gatherParty !== undefined && typeof command.gatherParty !== 'boolean')
        throw new Error(`${path}.gatherParty: 期望 boolean`)
      validateOptionalAssetId(command, 'arrivalSound', path)
      if (command.onFail !== undefined) checkCommands(command.onFail, `${path}.onFail`, options)
      return
    case 'loadScene':
      if (options.forbidLoadScene)
        throw new Error(`${path}: auto 脚本禁止 loadScene，请由 trigger/onEnter 切换场景`)
      checkProjectedSceneTarget(command, path)
      return
    case 'callScript':
    case 'jumpScript':
      checkScriptRef(command.ref, `${path}.ref`)
      return
    case 'setEntityAuto':
    case 'setEntityTrigger':
    case 'setSceneOnEnter':
    case 'setSceneOnTeleport':
      checkBinding(command, path)
      return
    default:
      checkProjectedLeaf(command, path)
  }
}

/** 内存分片和投影命令的形状检查。工程读写使用 checkAuthorCommands。 */
export function checkCommands(
  cmds: unknown,
  path: string,
  options: CheckCommandsOptions = {},
): void {
  checkCommandList(cmds, path, options)
}

function checkCommandList(
  cmds: unknown,
  path: string,
  options: CheckCommandsOptions,
): asserts cmds is ProjectedCommand[] {
  if (!Array.isArray(cmds)) throw new Error(`${path}: 期望 Command[]`)
  cmds.forEach((value: unknown, index) => {
    const at = `${path}[${index}]`
    requireKind(value, at)
    checkCommand(value, at, options)
  })
}

export interface CheckStagesOptions extends CheckCommandsOptions {
  /** 只有 SceneDef.onEnter 与 setSceneOnEnter 的 stage 能声明 entry。 */
  allowSceneEntry?: boolean
}

function checkNonNegativeFinite(value: unknown, path: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
    throw new Error(`${path}: 期望非负有限数`)
}

function checkSceneEntry(value: unknown, path: string): void {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error(`${path}: 期望 SceneEntryPresentation`)
  const prepare = 'prepare' in value ? value.prepare : undefined
  const preparePath = `${path}.prepare`
  checkCommandList(prepare, preparePath, {})
  // 先验证整段形状，让无效命令的字段错误优先于可见性限制。
  for (const [index, raw] of prepare.entries()) {
    const kind = raw?.kind
    if (!kind || SCENE_ENTRY_PREPARE_SAFETY[kind] !== 'safe')
      throw new Error(`${preparePath}[${index}]: 命令 ${String(kind)} 不允许在隐藏目标画面时执行`)
  }
  checkSceneReveal('reveal' in value ? value.reveal : undefined, `${path}.reveal`)
}

export function checkSceneReveal(value: unknown, path: string): void {
  const reveal = assertObject(value, path)
  if (reveal.withBody !== undefined && (reveal.kind !== 'fade' || reveal.withBody !== true))
    throw new Error(`${path}.withBody: 仅淡入允许指定 true`)
  switch (reveal.kind) {
    case 'dither':
      checkNonNegativeFinite(reveal.ms, `${path}.ms`)
      if (reveal.source !== 'previousPresentedFrame')
        throw new Error(`${path}.source: 期望 previousPresentedFrame`)
      break
    case 'fade':
      checkNonNegativeFinite(reveal.outMs, `${path}.outMs`)
      checkNonNegativeFinite(reveal.inMs, `${path}.inMs`)
      break
    case 'cut':
      break
    default:
      throw new Error(`${path}.kind: 期望 dither|fade|cut`)
  }
}

export function checkStages(stages: unknown, path: string, options: CheckStagesOptions = {}): void {
  if (!Array.isArray(stages) || stages.length === 0)
    throw new Error(`${path}: 期望非空 ScriptStage[]`)
  stages.forEach((value: unknown, i) => {
    const stage = value && typeof value === 'object' ? value : {}
    const at = `${path}[${i}]`
    if ('entry' in stage && stage.entry !== undefined) {
      if (!options.allowSceneEntry) throw new Error(`${at}.entry: 只允许出现在场景 onEnter stage`)
      checkSceneEntry(stage.entry, `${at}.entry`)
    }
    checkCommands('body' in stage ? stage.body : undefined, `${at}.body`, options)
    if (
      'next' in stage &&
      stage.next !== undefined &&
      stage.next !== 'advance' &&
      typeof stage.next !== 'number'
    )
      throw new Error(`${at}.next: 期望 'advance'|number`)
  })
}

export function checkEntityPages(pages: unknown, path: string): void {
  if (!Array.isArray(pages)) throw new Error(`${path}: 期望 EntityPage[]`)
  pages.forEach((p, i) => {
    const animation = (p as { animation?: unknown } | null)?.animation
    if (animation !== undefined) {
      if (!animation || typeof animation !== 'object' || Array.isArray(animation))
        throw new Error(`${path}[${i}].animation: 期望对象`)
      const binding = animation as Record<string, unknown>
      const allowed = new Set(['sprite', 'action', 'loop', 'startAtMs'])
      for (const key of Object.keys(binding))
        if (!allowed.has(key)) throw new Error(`${path}[${i}].animation.${key}: 未知字段`)
      for (const field of ['sprite', 'action'] as const) {
        if (typeof binding[field] !== 'string' || binding[field].length === 0)
          throw new Error(`${path}[${i}].animation.${field}: 期望非空 id`)
      }
      if (typeof binding.loop !== 'boolean')
        throw new Error(`${path}[${i}].animation.loop: 期望 boolean`)
      if (
        binding.startAtMs !== undefined &&
        (typeof binding.startAtMs !== 'number' ||
          !Number.isFinite(binding.startAtMs) ||
          binding.startAtMs < 0)
      )
        throw new Error(`${path}[${i}].animation.startAtMs: 期望非负有限数`)
    }
    const t = (p as { trigger?: { on?: unknown; stages?: unknown } })?.trigger
    if (t) {
      if (t.on !== 'interact' && t.on !== 'touch')
        throw new Error(`${path}[${i}].trigger.on: 期望 interact|touch`)
      checkStages(t.stages, `${path}[${i}].trigger.stages`)
    }
    const a = (p as { auto?: { stages?: unknown } })?.auto
    if (a) checkStages(a.stages, `${path}[${i}].auto.stages`, { forbidLoadScene: true })
  })
}
