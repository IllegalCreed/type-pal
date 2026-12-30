import {
  type AuthorCommand,
  type AuthorCondition,
  checkAuthorCommands,
  validateAuthorScenes,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { summaryContext } from './__tests__/script-summary-context.js'
import { describeCanonicalCommand } from './script-command-description.js'

const room = {
  id: 'room',
  mapId: 'map',
  entry: { pos: { col: 4, row: 3, height: 0 }, facing: 'down' as const },
  entries: { door: { label: '正门', pos: { col: 1, row: 2, height: 3 } } },
  entities: ['guard', 'aunt', 'boat'].map((id, col) => ({
    id,
    sprite: 'walk',
    pos: { col, row: 1, height: 0 },
  })),
}
validateAuthorScenes([room])
const labels = new Map([
  ['actor:ally', '赵灵儿'],
  ['poison:7', '赤毒'],
  ['sprite:walk', '行走组'],
  ['map:forest', '树林地图'],
  ['asset:bell', '铃声'],
  ['asset:theme', '主题曲'],
  ['ambience:night', '夜晚'],
  ['item:potion', '止血草'],
  ['sprite:hero-walk', '逍遥行走'],
  ['skill:heal', '气疗术'],
  ['asset:video.1', '开场影片'],
  ['actor:hero', '李逍遥'],
])
const context = summaryContext()
context.shellScenes = [room]
context.currentSceneId = room.id
context.references = {
  choices: () => [],
  has: (kind, id) => labels.has(`${kind}:${id}`),
  label: (kind, id) => labels.get(`${kind}:${id}`) ?? `⚠未知${kind}:${id}`,
}
const guard = { scene: room.id, entity: 'guard' }
const aunt = { scene: room.id, entity: 'aunt' }
const boat = { scene: room.id, entity: 'boat' }

function assertDescriptions(
  cases: { command: AuthorCommand; icon: string; label: string; detail?: string }[],
) {
  for (const { command, icon, label, detail } of cases) {
    const before = structuredClone(command)
    checkAuthorCommands([command], `body.${command.kind}`)
    const actual = describeCanonicalCommand(command, context)
    expect(actual.icon, command.kind).toBe(icon)
    expect(actual.label, command.kind).toBe(label)
    expect(actual.detail, command.kind).toBe(detail)
    expect(command, `${command.kind} was mutated`).toEqual(before)
  }
}
describe('作者指令的行摘要', () => {
  test('世界与画面命令保留目标、符号、定位和无参数语义', () => {
    assertDescriptions([
      { command: { kind: 'clearDialog' }, icon: '🧹', label: '清对话框' },
      {
        command: { kind: 'clearDialog', settleParty: true },
        icon: '🧹',
        label: '清对话框，队伍站定',
      },
      {
        command: { kind: 'returnScript' },
        icon: '↩',
        label: '返回调用处',
      },
      { command: { kind: 'quitToTitle' }, icon: '🏁', label: '游戏通关退出 → 回标题屏' },
      {
        command: { kind: 'setMultiEntityState', targets: [guard, aunt], state: 0 },
        icon: '👁',
        label: '批量设置 2 个实体 → 隐藏',
      },
      {
        command: { kind: 'setEntityPosRelParty', target: guard, dcol: -2, drow: 3 },
        icon: '📍',
        label: 'guard 相对队伍定位',
        detail: '队伍±(-2,3)',
      },
      {
        command: { kind: 'setScreenWave', level: 3, progression: -1 },
        icon: '🌊',
        label: '屏波 幅 3 · 推进 -1',
      },
      {
        command: { kind: 'setEntityLayer', target: guard, layer: 2 },
        icon: '📐',
        label: 'guard 图层 → 2',
      },
      {
        command: { kind: 'revivePartyAll', tenths: 6 },
        icon: '✨',
        label: '全队复活(HP=max×6/10)',
      },
      {
        command: { kind: 'toggleDayNight', ms: 800 },
        icon: '🌗',
        label: '昼夜切换(800ms)',
      },
      {
        command: { kind: 'setSceneMapOverride', mapId: 'forest' },
        icon: '🗺',
        label: '换地图 → 树林地图',
        detail: '当前场景',
      },
      { command: { kind: 'halveMoney' }, icon: '💸', label: '金钱减半' },
      {
        command: { kind: 'setEntityFacing', target: guard, facing: 'left' },
        icon: '🧭',
        label: 'guard 转向',
        detail: '左 · 屏幕左上',
      },
      {
        command: { kind: 'setEntityFrame', target: guard, frame: 4 },
        icon: '🎞',
        label: 'guard 定帧 4',
      },
      {
        command: { kind: 'cameraPan', dx: -3, dy: 2, frames: 8 },
        icon: '🎥',
        label: '镜头平移',
        detail: '(-3,2)×8',
      },
      {
        command: { kind: 'cameraSnap', to: { col: 7, row: 4, height: 0 } },
        icon: '🎥',
        label: '镜头定位 (7,4)',
      },
      { command: { kind: 'cameraSnap' }, icon: '🎥', label: '镜头回正' },
    ])
  })

  test('角色条件与资源命令区分毒、状态、临时毒抗及稳定身份', () => {
    assertDescriptions([
      {
        command: {
          kind: 'applyActorCondition',
          actor: 'hero',
          condition: { kind: 'poison', poisonId: 7 },
        },
        icon: '🩺',
        label: '令 李逍遥 中毒：赤毒',
        detail: '剧情施毒保证命中；从首次发作开始',
      },
      {
        command: {
          kind: 'applyActorCondition',
          actor: 'hero',
          condition: { kind: 'status', status: 'protect', turns: 3 },
        },
        icon: '🩺',
        label: '令 李逍遥 获得护体 3 回合',
        detail: '受到的物理与法术伤害减半。',
      },
      {
        command: {
          kind: 'applyActorCondition',
          actor: 'hero',
          condition: { kind: 'poisonResistance', amount: 12 },
        },
        icon: '🩺',
        label: '令 李逍遥 获得临时毒抗 +12',
        detail: '带入下一场战斗',
      },
      {
        command: {
          kind: 'clearActorCondition',
          actor: 'hero',
          condition: { kind: 'poison', poisonId: 7 },
        },
        icon: '🩹',
        label: '清除 李逍遥 的赤毒',
      },
      {
        command: {
          kind: 'clearActorCondition',
          actor: 'hero',
          condition: { kind: 'status', status: 'protect' },
        },
        icon: '🩹',
        label: '清除 李逍遥 的护体',
      },
      {
        command: {
          kind: 'clearActorCondition',
          actor: 'hero',
          condition: { kind: 'poisonResistance' },
        },
        icon: '🩹',
        label: '清除 李逍遥 的全部临时毒抗',
      },
      {
        command: { kind: 'setParty', members: ['hero', 'ally'] },
        icon: '👥',
        label: '队伍变更 → 李逍遥、赵灵儿',
      },
      {
        command: { kind: 'mountParty', target: boat },
        icon: '🛶',
        label: '挂载 → boat',
      },
      { command: { kind: 'unmountParty' }, icon: '🚶', label: '下载具' },
      {
        command: { kind: 'ride', target: boat, to: { col: 5, row: 7, height: 0 }, speed: 'fast' },
        icon: '🛶',
        label: 'boat 载队伍到',
        detail: '(5, 7) · 快走',
      },
      { command: { kind: 'playSound', asset: 'bell' }, icon: '🔊', label: '音效 铃声' },
      { command: { kind: 'playMusic', asset: 'theme' }, icon: '🎵', label: '播放音乐 主题曲' },
      { command: { kind: 'stopMusic' }, icon: '⏹', label: '停止音乐' },
      { command: { kind: 'setAmbience', ambience: 'night' }, icon: '🌗', label: '切氛围 夜晚' },
      {
        command: { kind: 'setAmbience', ambience: 'night', fadeMs: 3200 },
        icon: '🌗',
        label: '切氛围 夜晚，等待 3200 毫秒',
      },
    ])
  })

  test('预制动作的循环、后台、等待与恢复方式有不同的可见摘要', () => {
    assertDescriptions([
      {
        command: {
          kind: 'playEntityAction',
          target: guard,
          sprite: 'walk',
          action: 'wave',
          loop: true,
        },
        icon: '▶',
        label: 'guard 播放预制动作',
        detail: '行走组 / wave · 循环',
      },
      {
        command: {
          kind: 'playEntityAction',
          target: guard,
          sprite: 'walk',
          action: 'wave',
          loop: false,
          wait: false,
          startAtMs: 120,
        },
        icon: '▶',
        label: 'guard 播放预制动作',
        detail: '行走组 / wave · 单次 · 后台 · 起始 120ms',
      },
      {
        command: {
          kind: 'playEntityAction',
          target: guard,
          sprite: 'walk',
          action: 'wave',
          loop: false,
        },
        icon: '▶',
        label: 'guard 播放预制动作',
        detail: '行走组 / wave · 单次 · 等待完成',
      },
      {
        command: { kind: 'stopEntityAction', target: guard, reset: true },
        icon: '⏹',
        label: 'guard 停止预制动作',
        detail: '页面默认动作从头恢复',
      },
      {
        command: { kind: 'stopEntityAction', target: guard, reset: false },
        icon: '⏹',
        label: 'guard 停止预制动作',
        detail: '恢复冻结的页面默认动作',
      },
      {
        command: { kind: 'stepEntity', target: guard, dir: 'up' },
        icon: '👣',
        label: 'guard 走一步',
        detail: '上 · 屏幕右上',
      },
      {
        command: { kind: 'animEntity', target: guard },
        icon: '🎞',
        label: 'guard 推进 PAL 兼容实例帧',
      },
    ])
  })

  test('战斗/场景/音乐与角色指令保留目标身份、选项和具体结果', () => {
    assertDescriptions([
      { icon: '👣', command: { kind: 'chasePlayer' }, label: '追逐玩家(范围 8 格 · 速度 4)' },
      {
        icon: '👣',
        command: { kind: 'chasePlayer', range: 3, speed: 2, floating: true },
        label: '追逐玩家(范围 3 格 · 速度 2 · 忽略障碍)',
      },

      {
        icon: '⏸',
        command: { kind: 'suspendEntity', target: guard, ticks: 6 },
        label: '暂停 guard',
        detail: '6 tick',
      },
      {
        icon: '🙈',
        command: { kind: 'hideEntity', target: guard, ticks: 7 },
        label: '隐藏 guard',
        detail: '7 tick 后允许离屏恢复',
      },
      { icon: '📂', command: { kind: 'loadLastSave' }, label: '读最近存档' },
      { icon: '💀', command: { kind: 'gameOver' }, label: '战败流程(渐红 + 文案 + 读档)' },
      { icon: '🌓', command: { kind: 'fade', dir: 'out' }, label: '淡出（黑）' },
      { icon: '🌓', command: { kind: 'fade', dir: 'in' }, label: '淡入' },
      {
        icon: '⬛',
        command: { kind: 'holdScreen', color: 'black', token: 'pause' },
        label: '保持黑屏',
        detail: '迁移演出事务',
      },
      {
        icon: '🌅',
        command: { kind: 'revealScreen', token: 'pause' },
        label: '恢复画面',
        detail: '迁移演出事务',
      },
      {
        icon: '🌅',
        command: { kind: 'revealScreen', token: 'dawn', ditherMs: 720 },
        label: '恢复画面',
        detail: '逐像素渐变 720ms',
      },
      { icon: '▦', command: { kind: 'ditherScreen', ms: 480 }, label: '逐像素渐变 480ms' },
      { icon: '🎬', command: { kind: 'playVideo', asset: 'video.1' }, label: '播放视频 开场影片' },
      { icon: '⏱', command: { kind: 'wait', ms: 160 }, label: '等待 160ms' },
      {
        icon: '📍',
        command: { kind: 'teleportParty', pos: { col: 3, row: -2, height: 0 } },
        label: '队伍瞬移',
        detail: '(3,-2)',
      },
      {
        icon: '🧭',
        command: { kind: 'setPartyFacing', facing: 'up' },
        label: '队伍转向',
        detail: '上 · 屏幕右上',
      },
      {
        icon: '🎭',
        command: { kind: 'setActorSprite', actor: 'hero', sprite: 'hero-walk' },
        label: '李逍遥 换精灵',
        detail: '逍遥行走',
      },
      { icon: '🏃', command: { kind: 'fleeBattle' }, label: '敌人逃离战场' },
      { icon: '🏁', command: { kind: 'endBattle', result: 'won' }, label: '战斗结束(判胜)' },
      { icon: '🏁', command: { kind: 'endBattle', result: 'lost' }, label: '战斗结束(判负)' },
      {
        icon: '🏁',
        command: { kind: 'endBattle', result: 'terminate' },
        label: '战斗结束(终止无奖励)',
      },
      {
        icon: '👁',
        command: { kind: 'setEntityState', target: aunt, state: 0 },
        label: 'aunt → 隐藏',
      },
      {
        icon: '📍',
        command: { kind: 'setEntityPos', target: aunt, pos: { col: 2, row: 4, height: 0 } },
        label: 'aunt 定位',
        detail: '(2,4)',
      },
      {
        icon: '📳',
        command: { kind: 'shakeScreen', frames: 4, level: 3 },
        label: '震屏 4 帧 · 幅 3',
      },
      {
        icon: '❤',
        command: { kind: 'increaseHpMp', pools: 'mp', delta: -10 },
        label: '全队 MP -10',
      },
      { icon: '❤', command: { kind: 'increaseHpMp', pools: 'hp', delta: 5 }, label: '全队 HP +5' },
      {
        icon: '📖',
        command: { kind: 'learnSkill', role: 0, skill: 'heal' },
        label: '原版角色槽位 0 习得 气疗术',
      },
      { icon: '👥', command: { kind: 'setFollowers', sprites: [] }, label: '清跟随者' },
      {
        icon: '👥',
        command: { kind: 'setFollowers', sprites: ['hero-walk'] },
        label: '编外跟随者 逍遥行走',
      },
      {
        icon: '🎁',
        command: { kind: 'giveItem', itemId: 'potion', count: 2 },
        label: '获得物品 止血草 ×2',
      },
      { icon: '📤', command: { kind: 'loseItem', itemId: 'potion' }, label: '失去物品 止血草' },
      { icon: '💰', command: { kind: 'giveMoney', delta: -20 }, label: '扣除 20 钱' },
      {
        icon: '🚩',
        command: { kind: 'setFlag', flag: 'opened', value: false },
        label: '旗标 opened = 假',
      },
      { icon: '🔢', command: { kind: 'setVar', var: 'doors', value: 3 }, label: '变量 doors = 3' },
      { icon: '🔢', command: { kind: 'addVar', var: 'doors', delta: 2 }, label: '变量 doors +2' },
      { icon: '🔒', command: { kind: 'takeEntity', target: aunt }, label: '接管 aunt' },
      { icon: '🔓', command: { kind: 'releaseEntity' }, label: '归还 (全部)' },
      {
        icon: '🚶',
        command: {
          kind: 'moveEntity',
          target: aunt,
          to: { col: 5, row: 6, height: 0 },
          speed: 'normal',
        },
        label: 'aunt 走到',
        detail: '(5, 6) · 正常',
      },
      {
        icon: '↔',
        command: { kind: 'nudgeEntity', target: aunt, dx: 4, dy: -2 },
        label: 'aunt 位移',
        detail: '(4,-2)px',
      },
      {
        icon: '🚶',
        command: { kind: 'moveParty', to: { col: 5, row: 6, height: 0 }, speed: 'slow' },
        label: '队伍走到',
        detail: '(5, 6) · 慢走',
      },
      {
        icon: '↔',
        command: { kind: 'nudgeParty', dx: 4, dy: -2, layer: 1 },
        label: '队伍位移',
        detail: '(4,-2)px · 层1',
      },
      {
        icon: '⚔',
        command: {
          kind: 'startBattle',
          enemyTeamId: '3',
          auto: true,
          onLose: [{ kind: 'wait', ms: 40 }],
        },
        label: '战斗 敌队 3 · 自动',
      },
      {
        icon: '🏪',
        command: { kind: 'openShop', shop: 4, mode: 'buy' },
        label: '商店 4',
        detail: '买',
      },
    ])
  })
  test('切场定位、朝向、帧区间和角色外观保留当前指令选项', () => {
    assertDescriptions([
      {
        icon: '🚪',
        command: { kind: 'loadScene', scene: 'room' },
        label: '切到场景 room',
        detail: '默认落点 · 现代过渡',
      },
      {
        icon: '🚪',
        command: { kind: 'loadScene', scene: 'room', entryId: 'door' },
        label: '切到场景 room',
        detail: '正门 · door · (1,2,h3) · 现代过渡',
      },
      {
        icon: '🚪',
        command: { kind: 'loadScene', scene: 'room', pos: { col: 7, row: 8, height: 0 } },
        label: '切到场景 room',
        detail: '临时坐标 (7,8,h0) · 现代过渡',
      },
      {
        icon: '🚪',
        command: { kind: 'loadScene', scene: 'room', pos: 'current' },
        label: '切到场景 room',
        detail: '沿用当前脚点 · 现代过渡',
      },
      {
        icon: '🧭',
        command: { kind: 'setPartyFacing', facing: 'left', gesture: 6, member: 1 },
        label: '队伍转向',
        detail: '左 · 屏幕左上',
      },
      {
        icon: '🎞',
        command: { kind: 'playFrameAnimation', asset: 'video.1' },
        label: '播放帧动画 开场影片',
        detail: '0..末帧',
      },
      {
        icon: '🎞',
        command: {
          kind: 'playFrameAnimation',
          asset: 'video.1',
          startFrame: 2,
          endFrame: 4,
          frameRate: 12,
        },
        label: '播放帧动画 开场影片',
        detail: '2..4 · 12fps',
      },
      {
        icon: '🎭',
        command: { kind: 'setActorAppearance', actor: 'hero', spriteId: 'hero-walk' },
        label: '李逍遥 换形象',
        detail: '逍遥行走',
      },
      {
        icon: '🎭',
        command: { kind: 'setActorAppearance', actor: 'hero', portrait: 'video.1' },
        label: '李逍遥 换形象',
        detail: '立绘 开场影片',
      },
      {
        icon: '🎭',
        command: { kind: 'setActorAppearance', actor: 'hero' },
        label: '李逍遥 换形象',
        detail: '',
      },
    ])
  })
  test('条件组合保留逻辑关系与引用身份，不把空值当数值门槛', () => {
    const conditions: [AuthorCondition, string][] = [
      [{ kind: 'flag', flag: 'opened', is: false }, '旗标 opened 为假'],
      [{ kind: 'var', var: 'doors', op: '>=', value: 2 }, '变量 doors >= 2'],
      [{ kind: 'currentScene', scene: 'room' }, '当前场景是 room'],
      [{ kind: 'entityState', target: aunt, is: 1 }, 'aunt 状态 = 1'],
      [{ kind: 'entityInScene', target: aunt }, 'aunt 在场'],
      [{ kind: 'chance', percent: 25 }, '25% 概率'],
      [{ kind: 'hasItem', itemId: 'potion' }, '持有物品 止血草'],
      [{ kind: 'itemEquipped', itemId: 'potion', atLeast: 1 }, '装备物品 止血草'],
      [{ kind: 'facingEntity', target: aunt }, '面向实体 aunt'],
      [{ kind: 'allFullHp' }, '全队满血'],
      [{ kind: 'hasMoney', atLeast: 10 }, '钱 ≥ 10'],
      [
        { kind: 'all', of: [{ kind: 'allFullHp' }, { kind: 'hasMoney', atLeast: 10 }] },
        '全队满血 且 钱 ≥ 10',
      ],
      [
        { kind: 'any', of: [{ kind: 'allFullHp' }, { kind: 'hasMoney', atLeast: 10 }] },
        '全队满血 或 钱 ≥ 10',
      ],
      [{ kind: 'not', cond: { kind: 'allFullHp' } }, '非（全队满血）'],
    ]

    for (const [cond, expected] of conditions) {
      const before = structuredClone(cond)
      const branch: AuthorCommand = { kind: 'branch', cond, then: [] }
      checkAuthorCommands([branch], 'body.condition')
      expect(describeCanonicalCommand(branch, context).label, cond.kind).toBe(`如果 ${expected}`)
      expect(cond).toEqual(before)
    }
  })
})
