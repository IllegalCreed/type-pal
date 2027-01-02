import { describe, it } from 'vitest'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { type Command, checkCommands, checkEntityPages, checkStages } from './script.js'

const checkProjected = (commands: unknown) => checkCommands(commands, 'script')

describe('projected timing and presentation fields', () => {
  it('preserves an optional ambience wait and rejects an explicit zero or unbounded wait', () => {
    const change = { kind: 'setAmbience', ambience: 'dusk' }
    expectAcceptsUnchanged(checkProjected, [change, { ...change, fadeMs: 3200 }])
    for (const fadeMs of [0, -1, Number.POSITIVE_INFINITY]) {
      expectRejectUnchanged(
        checkProjected,
        [change, { ...change, fadeMs }],
        'script[1].fadeMs: 氛围渐变需要正的有限毫秒数',
      )
    }
  })

  it('distinguishes an ordinary clear from an explicit stop at a dialogue boundary', () => {
    const clear = { kind: 'clearDialog' }
    expectAcceptsUnchanged(checkProjected, [clear, { ...clear, settleParty: true }])
    expectRejectUnchanged(
      checkProjected,
      [clear, { ...clear, settleParty: false }],
      'script[1].settleParty: 期望 true',
    )
  })

  it('preserves explicit RGB channels at both palette endpoints', () => {
    expectAcceptsUnchanged(checkProjected, [
      { kind: 'fade', dir: 'out', ms: 320, color: [0, 128, 255] },
    ])
  })

  it.each([
    { sample: 'alpha channel', color: [0, 128, 255, 255] },
    { sample: 'string channel', color: [0, '128', 255] },
    { sample: 'fractional channel', color: [0, 1.5, 255] },
    { sample: 'negative channel', color: [-1, 128, 255] },
    { sample: 'overflowing channel', color: [0, 128, 256] },
  ])('reports an invalid $sample at the RGB field', ({ color }) => {
    expectRejectUnchanged(
      checkProjected,
      [{ kind: 'fade', dir: 'out', ms: 320, color }],
      'script[0].color: 期望 black|red|三个 0–255 的 RGB 整数',
    )
  })

  it('rejects a same-frame pan that cannot advance on that frame', () => {
    const pan = { kind: 'cameraPan', dx: 4, dy: 2, frames: 1, startImmediately: true }
    expectAcceptsUnchanged(checkProjected, [pan])
    const carry = { kind: 'cameraPan', dx: 0, dy: -4, frames: 16, carryParty: true }
    expectAcceptsUnchanged(checkProjected, [carry])
    expectRejectUnchanged(
      checkProjected,
      [{ ...carry, carryParty: false }],
      'script[0].carryParty: 期望 true',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...carry, frames: 0 }],
      'script[0].frames: 携带队伍至少需要一步',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...pan, startImmediately: false }],
      'script[0].startImmediately: 期望 true',
    )
    for (const frames of [0, '2', 1.5]) {
      expectRejectUnchanged(
        checkProjected,
        [{ ...pan, frames }],
        'script[0].frames: 同帧起步至少需要一步',
      )
    }
  })

  it('validates the optional arrival pose and sound without modifying the fallback branch', () => {
    const command = {
      kind: 'teleportOut',
      gatherParty: true,
      arrivalSound: 'sound.arrival',
      onFail: [{ kind: 'wait', ms: 40 }],
    }
    expectAcceptsUnchanged(checkProjected, [command])
    expectRejectUnchanged(
      checkProjected,
      [{ ...command, gatherParty: 1 }],
      'script[0].gatherParty: 期望 boolean',
    )
    for (const arrivalSound of ['', 45]) {
      expectRejectUnchanged(
        checkProjected,
        [{ ...command, arrivalSound }],
        'script[0].arrivalSound: 期望非空 AssetId',
      )
    }
  })
})

describe('投影命令的嵌套和换页', () => {
  const jump: Command = { kind: 'loadScene', scene: 's002' }
  const branch: Command = {
    kind: 'branch',
    cond: { kind: 'flag', flag: 'ready', is: true },
    then: [jump],
  }
  const stages = [{ body: [branch] }]
  it('换页只按新通道判断能否切场，不继承调用方限制', () => {
    const install = { entity: 'guard', stages }
    expectAcceptsUnchanged(
      (value) => checkCommands(value, 'owner', { forbidLoadScene: true }),
      [{ kind: 'setEntityTrigger', ...install }],
    )
    expectRejectUnchanged(
      checkProjected,
      [{ kind: 'setEntityAuto', ...install }],
      'script[0].stages[0].body[0].then[0]: auto 脚本禁止 loadScene，请由 trigger/onEnter 切换场景',
    )
    expectAcceptsUnchanged(checkProjected, [{ kind: 'setEntityAuto', entity: 'guard', stages: [] }])
  })

  it('内联调用与尾转移都要求完整的脚本引用，安装时不能同时提供步骤', () => {
    const ref = { chunk: 'scene/s001', id: 'scene/s001/root' }
    const binding = { kind: 'setEntityTrigger', entity: 'guard', script: ref }
    expectAcceptsUnchanged(checkProjected, [
      { kind: 'callScript', ref },
      { kind: 'jumpScript', ref },
      binding,
    ])
    expectRejectUnchanged(
      checkProjected,
      [{ kind: 'jumpScript', ref: { ...ref, chunk: '' } }],
      'script[0].ref: 期望 {chunk,id} ScriptRef',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...binding, stages }],
      'script[0]: stages 与 script 不能同时存在',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...binding, script: { ...ref, id: '' } }],
      'script[0].script: 期望 {chunk,id} ScriptRef',
    )
  })

  it('只有场景进入钩子能安装含准备段的步骤', () => {
    const entry = {
      prepare: [{ kind: 'playMusic', asset: 'music.pal.031' }],
      reveal: { kind: 'dither', ms: 2160, source: 'previousPresentedFrame' },
    }
    const slot = { scene: 's001', stages: [{ entry, body: [] }] }
    expectAcceptsUnchanged(checkProjected, [{ kind: 'setSceneOnEnter', ...slot }])
    expectRejectUnchanged(
      checkProjected,
      [{ kind: 'setSceneOnTeleport', ...slot }],
      'script[0].stages[0].entry: 只允许出现在场景 onEnter stage',
    )
    expectRejectUnchanged(
      (value) => checkStages(value, 'scene.onEnter', { allowSceneEntry: true }),
      [{ entry: { ...entry, reveal: { ...entry.reveal, ms: -1 } }, body: [] }],
      'scene.onEnter[0].entry.reveal.ms: 期望非负有限数',
    )
  })

  it('页上直接声明的自动行为也要限制嵌套切场', () => {
    const validate = (value: unknown) => checkEntityPages(value, 'entity.pages')
    expectAcceptsUnchanged(validate, [{ trigger: { on: 'interact', stages } }])
    expectRejectUnchanged(
      validate,
      [{ auto: { stages } }],
      'entity.pages[0].auto.stages[0].body[0].then[0]: auto 脚本禁止 loadScene，请由 trigger/onEnter 切换场景',
    )
  })
})

describe('投影命令的资源与呈现边界', () => {
  it('拒绝未转换指令和已退役的片段播放方式', () => {
    expectRejectUnchanged(
      checkProjected,
      [{ kind: 'unmigrated', opcode: 0x78, operands: [0, 0, 0] }],
      'script[0]: 旧工程产物,请用迁移器重新生成',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ kind: 'playRng', chunkIdx: 3, speed: 25 }],
      'script[0].kind: 未知命令 "playRng"',
    )
    const animation = {
      kind: 'playFrameAnimation',
      asset: 'frame-animation.pal.003',
      startFrame: 2,
      endFrame: 8,
      frameRate: 25,
    }
    expectAcceptsUnchanged(checkProjected, [
      { kind: 'playVideo', asset: 'video.pal.001' },
      animation,
    ])
    expectRejectUnchanged(
      checkProjected,
      [{ ...animation, endFrame: -1 }],
      'script[0].endFrame: 期望非负整数',
    )
  })

  it('keeps the fade duration and terminal hold distinct when presenting a cutscene', () => {
    const play = {
      kind: 'playFrameAnimation',
      asset: 'frame-animation.pal.003',
      initialFadeInMs: 0,
      holdLastFrame: true,
    }
    expectAcceptsUnchanged(checkProjected, [play])
    expectRejectUnchanged(
      checkProjected,
      [{ ...play, holdLastFrame: 1 }],
      'script[0].holdLastFrame: 期望 boolean',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...play, initialFadeInMs: -1 }],
      'script[0].initialFadeInMs: 期望非负有限数',
    )
  })

  it('音效要求非空资源编号，旧数字字段不能混用', () => {
    const sound = { kind: 'playSound', asset: 'sound.pal.045' }
    expectAcceptsUnchanged(checkProjected, [sound])
    expectRejectUnchanged(
      checkProjected,
      [{ ...sound, soundId: 45 }],
      'script[0].soundId: 旧数字音效字段已退役，请升级为 asset',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...sound, asset: '' }],
      'script[0].asset: 期望非空 AssetId',
    )
  })

  it('编外跟随者最多两个，按精灵编号引用', () => {
    const followers = { kind: 'setFollowers', sprites: ['sprite-82', 'sprite-83'] }
    expectAcceptsUnchanged(checkProjected, [followers])
    expectRejectUnchanged(
      checkProjected,
      [{ ...followers, sprites: ['sprite-82', 83] }],
      'script[0].sprites[1]: 期望非空 SpriteDef.id',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...followers, sprites: [...followers.sprites, 'sprite-84'] }],
      'script[0].sprites: 最多允许 2 个编外跟随者',
    )
  })

  it('对白头像与角色形象分别检查立绘资源编号', () => {
    const portrait = { asset: 'portrait.pal.001', side: 'left' }
    const dialog = { kind: 'dialog', cue: { rows: [{ text: 'dlg.test' }], portrait } }
    const appearance = {
      kind: 'setActorAppearance',
      actor: 'li-xiaoyao',
      portrait: 'portrait.pal.002',
    }
    expectAcceptsUnchanged(checkProjected, [dialog, appearance])
    expectRejectUnchanged(
      checkProjected,
      [{ ...dialog, cue: { ...dialog.cue, portrait: { ...portrait, icon: 1 } } }],
      'script[0].cue.portrait.icon: 旧数字字段已退役，请升级为 asset',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...appearance, portrait: 2 }],
      'script[0].portrait: 期望非空 AssetId',
    )
  })

  it('命名落点不能与坐标同时指定', () => {
    const load = { kind: 'loadScene', scene: 's001' }
    const pos = { col: 1, row: 2, height: 0 }
    const named = { ...load, entryId: 'pal-entry-a1' }
    expectAcceptsUnchanged(checkProjected, [
      load,
      named,
      { ...load, pos },
      { ...load, pos: 'current' },
    ])
    expectRejectUnchanged(
      checkProjected,
      [{ ...named, pos }],
      'script[0]: entryId 与 pos 不能同时存在',
    )
    expectRejectUnchanged(
      checkProjected,
      [{ ...named, entryId: '' }],
      'script[0].entryId: 期望非空命名落点 id',
    )
  })

  it('标准切场固定为黑色各 260 毫秒', () => {
    const transition = { kind: 'modern', outMs: 260, inMs: 260, color: 'black' }
    const load = { kind: 'loadScene', scene: 's001', transition }
    expectAcceptsUnchanged(checkProjected, [load])
    expectRejectUnchanged(
      checkProjected,
      [{ ...load, transition: { ...transition, outMs: 300 } }],
      'script[0].transition: modern 必须是 260/260 black',
    )
  })

  it('持有黑屏必须有标记，指定揭幕时长时须为正有限值', () => {
    const hold = { kind: 'holdScreen', color: 'black', token: 'fbp-1' }
    const reveal = { kind: 'revealScreen', token: hold.token }
    expectAcceptsUnchanged(checkProjected, [hold, reveal])
    expectAcceptsUnchanged(checkProjected, [hold, { ...reveal, ditherMs: 2880 }])
    expectRejectUnchanged(
      checkProjected,
      [{ ...hold, token: '' }],
      'script[0].token: 期望非空 token',
    )
    for (const ditherMs of [0, Number.POSITIVE_INFINITY, '2880'])
      expectRejectUnchanged(
        checkProjected,
        [{ ...reveal, ditherMs }],
        'script[0].ditherMs: 期望正数毫秒',
      )
  })

  it('循环动作不能等待，停止时须明确是否重置', () => {
    const play = {
      kind: 'playEntityAction',
      entity: 'e1',
      sprite: 'sprite-8',
      action: 'idle',
      loop: true,
      startAtMs: 200,
    }
    const stop = { kind: 'stopEntityAction', entity: 'e1', reset: true }
    expectAcceptsUnchanged(checkProjected, [play, stop])
    expectRejectUnchanged(checkProjected, [{ ...play, wait: true }], 'script[0]: 循环动作不得 wait')
    expectRejectUnchanged(
      checkProjected,
      [{ kind: stop.kind, entity: stop.entity }],
      'script[0].reset: 期望 boolean',
    )
    const validate = (value: unknown) => checkEntityPages(value, 'entity.pages')
    const animation = { sprite: play.sprite, action: play.action, loop: true, startAtMs: 100 }
    expectAcceptsUnchanged(validate, [{ animation }])
    expectRejectUnchanged(
      validate,
      [{ animation: { ...animation, index: 0 } }],
      'entity.pages[0].animation.index: 未知字段',
    )
  })
})
