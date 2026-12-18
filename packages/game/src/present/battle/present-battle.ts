/**
 * 战斗一帧装配(M3 T28)。
 *
 * Phase E 收口:消费 PresentCommand → 画 bg → sprite → 数字弹幕 → UI overlay。
 * BattleAssets 由 dev panel(T29)或 bootstrap 注入。
 *
 * 命令消费(视觉层只取两个 op;其余 op 的去向见下方消费循环注释):
 *   - `showDamageNum`     → FloatingNumsLayer.emit(数字弹幕)
 *   - `showBattleMessage` → 单行消息条(步骤 5.5)
 *   - `playEnemyAttack` / `playPlayerAttack` / `playEnemyDeath`:本层不消费 —— 声音由
 *     shell 解析(bootstrap → audio.sfxForBattleEvent 映射 per-单位声),画面由动画
 *     时间线(battleAnim frames)驱动。
 *   对白读 gs.dialogBox；法术动画与受击色闪读 battleAnim 帧链，不经通知通道。
 *
 * 绘制顺序(对照 sdlpal `battle.c::PAL_BattleMakeScene`):
 *   1. 战斗背景(底)
 *   2. 我方 + 敌方精灵
 *   3. 数字弹幕(在精灵之上)
 *   4. UI overlay(主菜单 / 二级菜单 / 目标光标 / HP/MP 状态栏)
 *   5. 战斗内对话框 / 胜利结算 overlay(覆于场景与 UI 之上)
 */

import type { EnemyPosTable, Item, PlayerRoles, Spell } from '@type-pal/shared'
import type { IndexedImage } from '../../assets/png.js'
import { SUMMON_FADE_STEP_MS, SUMMON_FADE_STEPS } from '../../core/battle/animation/summon.js'
import {
  stepBattleAnimRender,
  stepEnemySummonFadeRender,
} from '../../core/battle/battle-anim-driver.js'
import type { BattleState, SummonFrameState } from '../../core/battle/battle-state.js'
import {
  getBattleLiveRoles,
  stepDeathFadeRender,
  stepSummonLoopRender,
} from '../../core/battle/battle-system.js'
import type { BusEntry } from '../../core/command-bus.js'
import type { GameState } from '../../core/game-state.js'
import { stepPaletteFade } from '../../core/palette-fade.js'
import { type DialogBoxDrawCtx, drawDialogBox } from '../dialog-box.js'
import type { GlyphTable } from '../font.js'
import { renderText } from '../font.js'
import { createFramebuffer, type Framebuffer } from '../framebuffer.js'
import { applyScreenShake } from '../screen-shake.js'
import { applyScreenWave } from '../screen-wave.js'
import { type BattleBgAsset, drawBattleBg } from './draw-battle-bg.js'
import { drawBattleEffectOverlay, drawBattleMagicOverlay } from './draw-battle-effect.js'
import { FloatingNumsLayer } from './draw-battle-num.js'
import { drawBattleSettlement } from './draw-battle-settlement.js'
import {
  blitFrame,
  computeEnemyAnchor,
  computePlayerAnchor,
  drawBattleSprites,
  type SpriteAsset,
} from './draw-battle-sprites.js'
import { drawBattleUI } from './draw-battle-ui.js'

export interface BattleAssets {
  /** sprite key 规约见 draw-battle-sprites:`player-${spriteNumInBattle}` / `enemy-${enemy.id}`。 */
  battleSprites: Map<string, SpriteAsset>
  /** key = BattleField.id;M3 dev fixture 用 id 0。 */
  battleBgs: Map<number, BattleBgAsset>
  playerRoles: PlayerRoles
  spells: Spell[]
  items: Item[]
  /** M3.5:ENEMYPOS table 真值(DATA.MKF chunk 13)— drawBattleSprites enemy 位置。 */
  enemyPos?: EnemyPosTable
  /** M4 P4.T3: Unifont glyph table(启动时 loadGlyphs 注入,缺省则战斗文字渲染为 tofu)。 */
  glyphs?: GlyphTable
  /**
   * D17b:SPRITEUI(DATA.MKF chunk 9)全 frame —— 伤害数字弹幕用 drawNumber(UI sprite
   * 数字帧 1:1,对照 sdlpal `PAL_BattleUIUpdate` → `PAL_DrawNumber`)。缺省则数字不画。
   */
  uiSpriteFrames?: IndexedImage[]
  /** BALL.MKF 物品图标(bitmap chunk → image),战斗使用/投掷物品菜单的选中预览。 */
  itemIcons?: Map<number, IndexedImage>
  /**
   * D17a:lpEffectSprite(DATA.MKF chunk 10)全 frame —— 物理攻击命中特效 overlay 用
   * (state.battleAnim.overlay.spriteChunk=10,frameIdx 取帧)。缺省则 overlay 不画
   * (loader 加载 effect.rle 后经 bootstrap 注入)。
   */
  effectSprite?: SpriteAsset
  /**
   * D17:FIRE.MKF magic sprite 表 —— 法术特效 overlay 用(kind='magic',
   * key = chunk index = magic.effect)。state.battleAnim.overlays[].spriteChunk 取 chunk,
   * frameIdx 取帧。缺省则法术 overlay 不画(loader 注入)。
   */
  magicSprites?: Map<number, SpriteAsset>
  /**
   * 战斗内对话(scriptOnReady / scriptOnTurnStart 的 0xFFFF showDialog)渲染资源 —— 复用大世界
   * dialog 渲染(portraitFrames / iconFrames),drawDialogBox 用。缺省则对话框只画文字 + 边框(无头像)。
   */
  dialogAssets?: DialogBoxDrawCtx
  /**
   * 毒 OBJECT 头像染色表(id→{level,color})—— PAL_PlayerInfoBox 中毒/死亡头像 mono 重染用
   * (uibattle.c:114-162)。缺省则头像恒满色(无中毒变色)。由 bootstrap/dev-panel 从 objectPoisons 构建。
   */
  objectPoisons?: Map<number, { level: number; color: number }>
}

/**
 * 战斗 Present —— 持有跨帧状态:数字弹幕层、单行消息条、召唤 fade 快照/累积缓冲、
 * 入场 fade backup。一帧装配:`draw(fb, gs, state, commands, assets, currentFrame, advanceEffects)`;
 * 缓存绑定 BattleState 身份；换战自动重置，退出由 presentBattleFrame 调 reset。
 * 战中状态页保留同一 BattleState，暂停绘制时不清理。
 */
export class BattlePresent {
  private activeBattle: BattleState | undefined
  private readonly floatingNums = new FloatingNumsLayer()
  /** 战斗单行消息条(逃跑失败等);currentFrame >= expiryFrame 时消失。 */
  private battleMsg:
    | { text: string; expiryFrame: number; pos?: { x: number; y: number } }
    | undefined
  /** 召唤 crossfade(PAL_BattleFadeScene)用:上一帧渲染快照(fade 起手 = 对侧"from"场景)。 */
  private lastFrameBuf: Uint8Array | undefined
  private enemySummonFadeTarget: Uint8Array | undefined

  /** 入场整像素切换的旧画面快照；introFade 清除时释放。 */
  private introBackup: Uint8Array | undefined
  /** 召唤 crossfade 累积态(from 逐步 dither 逼近 to,显示此 buf);+ 已应用到第几步。 */
  private summonFadeBuf: Uint8Array | undefined
  private summonFadeApplied = -1

  /**
   * 画一帧战斗画面 + drain 战斗命令到弹幕层。
   *
   * @param fb           屏幕 framebuffer(320×200 索引)
   * @param gs           GameState(itemMenu 读 inventory)
   * @param state        BattleState(uiState / uiCursor / players / enemies 等)
   * @param commands     bus.drain() 一次性给本帧的命令列表
   * @param assets       战斗专用资源(sprites / bgs / 表)
   * @param currentFrame 当前 tick 帧号(gs.frameNum),用于 floating nums 寿命
   */
  draw(
    fb: Framebuffer,
    gs: GameState,
    state: BattleState,
    commands: BusEntry[],
    assets: BattleAssets,
    currentFrame: number,
    advanceEffects = true, // DM32:fade-only 补帧不推进 wave 计数
  ): void {
    if (this.activeBattle !== state) {
      this.reset()
      this.activeBattle = state
    }

    // D17 死亡淡出渲染细分:每 rAF(含非 tick 的 fade-only 补帧)按 wall-clock 把 deathFadeStep 推到
    //   62.5fps(对齐 sdlpal PAL_BattleFadeScene 16ms/步)。无 battleFade 时早退,纯 no-op。
    stepDeathFadeRender(state, performance.now())
    // 召唤 loop wall-clock 细分:loop 帧(summon.loop)按真实时间精确推进 iSummonFrame,绕开 40ms 逻辑 tick
    //   对 50ms 召唤帧的拍频(user 报"刚变成剑卡顿")。非 loop 帧时早退,纯 no-op。
    stepSummonLoopRender(state, performance.now())
    // 战斗动画 wall-clock 视觉帧细分:法术效果帧 (speed+5)*10ms 在 40ms 逻辑 tick 下抖成拍频(普通仙术/回复/
    //   合体/召唤攻击的"施法慢"根因)。按真实时间推 renderIdx,present 据此画特效/精灵/抖屏,平滑到刷新率。
    //   逻辑 idx 仍管副作用与完成判定(确定性不变);loop/fade 帧交各自专驱早退。无动画时纯 no-op。
    stepBattleAnimRender(state, performance.now())
    const enemySummonFade = stepEnemySummonFadeRender(state, performance.now())

    // 战斗脚本 palette ramp fade(0x50/0x51/0x80/0x8C/0x93):每帧 ramp gs.palette.colors —— 与大世界
    //   presentFrame 对称(此前只此处漏调 stepPaletteFade → 战斗内 palette fade 不动画、只 snap)。
    //   生命周期(等完 → finalize + 清)归 tickBattlePaletteFade(battle-system.ts);present 只染色。
    //   time-based → fade-only 补帧(advanceEffects=false)重复调也安全。dither 系(death/intro/summon)
    //   是另一套 battleFade,不走此处。
    if (gs.paletteFadeState && gs.palette) {
      stepPaletteFade(gs.palette.colors, gs.paletteFadeState, performance.now())
    }

    // PAL_BattleMain 先备份屏幕再构建战场；清屏必须在捕获之后。
    // 同一场入场的后续补帧复用快照，introFade 清除或换战时释放。
    if (state.introFade) {
      if (!this.introBackup) {
        this.introBackup = new Uint8Array(fb.indices)
      }
    } else {
      this.introBackup = undefined
    }

    fb.clear()

    // 1. 消费战斗命令 —— 视觉层只取 showDamageNum(弹幕)与 showBattleMessage(消息条),
    //    其余 op 的去向见模块头注释。
    for (const { cmd } of commands) {
      if (cmd.op === 'showDamageNum') {
        // D17b:逻辑 target → 屏幕坐标(与精灵共用 computeEnemyAnchor/computePlayerAnchor,杜绝漂移)。
        // sdlpal `fight.c:640-708` 真值 offset(基于精灵底锚 pos):
        //   enemy:     x = anchor.x - 9, y = max(anchor.y - 115, 10)
        //   player HP: x = anchor.x - 9, y = max(anchor.y - 75, 10)
        //   player MP: x = anchor.x - 9, y = max(anchor.y - 67, 10)  (cyan)
        // 再经 PAL_BattleUIShowNum(`uibattle.c:1801`)x -= 15 → 最终 x = anchor.x - 24。
        // 吸星锁的回血在投掷者仍保持出手姿势时显示(fight.c:4369–4372)。库存不足
        // 降级的普攻不会给该行动者产生黄色回血数字。
        const actor = state.actionQueue[state.currentActionIndex]
        const thrower =
          cmd.target.kind === 'player' &&
          cmd.color === 'yellow' &&
          state.battleAnim &&
          actor?.isEnemy === false &&
          actor.idx === cmd.target.idx &&
          state.pendingActions.get(actor.idx)?.type === 'throw-item'
            ? state.players[actor.idx]
            : undefined
        const anchor =
          cmd.anchor ??
          (cmd.target.kind === 'enemy'
            ? computeEnemyAnchor(state, cmd.target.idx, assets.enemyPos)
            : (thrower?.pos ?? computePlayerAnchor(state, cmd.target.idx)))
        if (anchor) {
          const x = anchor.x - 24
          let yOff: number
          if (cmd.target.kind === 'enemy') yOff = 115
          else yOff = cmd.color === 'cyan' ? 67 : 75 // cyan = MP(-67),HP(-75)
          const y = Math.max(anchor.y - yOff, 10)
          this.floatingNums.emit({ x, y, value: cmd.value, color: cmd.color, currentFrame })
        }
      } else if (cmd.op === 'showBattleMessage') {
        // 战斗单行消息条(逃跑失败等);显示 durationMs(缺省 800ms,battle tick 40ms/帧)。
        const frames = Math.ceil((cmd.durationMs ?? 800) / 40)
        this.battleMsg = { text: cmd.text, expiryFrame: currentFrame + frames, pos: cmd.pos }
      }
      // 攻击/阵亡通知由 shell 映射 SFX；对白与动画分别从状态/帧链绘制。
    }

    // 召唤演出(state.battleAnim.summon):in/loop 期画召唤神替换队员 + 背景染色;out 期(淡出)正常画队员。
    //   crossfade(淡入/淡出)在场景完成后、UI 之前处理(applySummonFade)。
    const summon = state.battleAnim?.summon
    const summonGodMode = summon !== undefined && summon.fadeDir !== 'out'

    // 2. 战斗背景(召唤期按 sBackgroundColorShift 染色,battle.c:62-76)
    const bg = assets.battleBgs.get(state.field.id)
    if (bg) drawBattleBg(fb, bg, summonGodMode ? summon.bgColorShift : 0)

    // 2.1 W4 keepEffect:烙进背景的魔法精灵(persistentBgBlits)— 画在 bg 上、精灵之下(对齐 sdlpal
    //     lpBackground 永久 blit,fight.c:2757-2762)。每帧重画(战斗结束随 BattleState 清)。
    for (const blit of state.persistentBgBlits ?? []) {
      drawBattleMagicOverlay(fb, { kind: 'magic', ...blit }, assets.magicSprites)
    }

    // 2.2 屏波(战场常驻波 / 法术帧临时叠加)—— **在精灵之前、只波动背景**。
    //   sdlpal battle.c:583 PAL_BattleMakeScene 先 PAL_BattleDrawBackground(内含 :82 PAL_ApplyWave),
    //   再 PAL_BattleDrawAllSprites(:605):屏波只扭曲背景(含 keepEffect 烙印),精灵/法术特效画在
    //   扭曲后的背景上、自身笔直。早先误放到精灵**之后** → boss 等被横向撕裂(user 2026-06-16 报)。
    //   wScreenWave 进战斗设为 field.wScreenWave(battle.c:1563;水下/幻境战场常驻荡漾);法术帧临时
    //   叠加 frame.screenWave(fight.c:2667 `wScreenWave += magic.wWave`,:2835 直接恢复旧值;战斗中
    //   progression 恒 0,叠加窗内无推进可丢)。
    {
      // renderIdx(present wall-clock 视觉帧)优先,回落 idx(headless/loop/fade 段)。屏波/抖屏同源,杜绝拍频。
      const animFrame = state.battleAnim?.frames[state.battleAnim.renderIdx ?? state.battleAnim.idx]
      const baseWave = gs.wScreenWave
      const animWave = animFrame?.screenWave ?? 0
      if (animWave > 0) gs.wScreenWave = baseWave + animWave
      if (gs.wScreenWave > 0) applyScreenWave(fb.indices, gs, advanceEffects)
      if (animWave > 0) gs.wScreenWave = baseWave // fight.c:2835 直接恢复旧值
    }

    // 战斗实时 roles(伤害/死亡写于此;死员据此画倒下帧)。无战斗资源(单测/兜底)→ static 基线。
    //   修"起立":精灵 + UI 都读 live,死员 hp==0 → 倒下帧 2(draw-battle-sprites)/ HP 条显实时血。
    const liveRoles = getBattleLiveRoles(gs) ?? assets.playerRoles

    // DM9:kind='magic' overlay 与敌我精灵统一 z 排序(battle.c:441-442 PAL_Y+sLayerOffset);
    //   kind='effect'(物理命中特效)C 为 scene 后直接 blit gpScreen 恒最上,保持 3.5 区单独画。
    const magicOverlayEntries: Array<{ x: number; sortY: number; draw: (f: Framebuffer) => void }> =
      []
    const collectMagicOv = (ov: NonNullable<BattleState['battleAnim']>['overlay']): void => {
      if (!ov || ov.kind !== 'magic') return
      magicOverlayEntries.push({
        x: ov.x,
        sortY: ov.y + (ov.layerOffset ?? 0),
        draw: (f) => drawBattleMagicOverlay(f, ov, assets.magicSprites),
      })
    }
    collectMagicOv(state.battleAnim?.overlay)
    for (const ov of state.battleAnim?.overlays ?? []) collectMagicOv(ov)

    const summonRestore =
      enemySummonFade?.phase === 'release' &&
      !this.reusableSummonFadeBuffer(fb.indices.length, enemySummonFade.step, true)
        ? this.createSummonRestoreSource(fb, state)
        : undefined

    // 3. 双方精灵(死员画倒下帧 2;召唤 god 模式隐队员)+ 法术精灵(统一排序)
    drawBattleSprites(
      fb,
      state,
      assets.battleSprites,
      liveRoles,
      assets.enemyPos,
      summonGodMode, // 召唤神出场 → 隐队员
      magicOverlayEntries.length > 0 ? magicOverlayEntries : undefined,
      summonRestore,
    )

    // 3.1 召唤神精灵(替换队员;battle.c:163-212/386-405 lpSummonSprite!=NULL)。pos = posSummon 底中锚。
    if (summonGodMode) {
      const god = assets.battleSprites.get(summon.spriteKey)
      const frame = god?.frames[summon.frame] ?? god?.frames[0]
      if (frame) blitFrame(fb, frame, summon.pos.x, summon.pos.y)
    }

    // 3.5 D17a/D17:战斗动画 overlay(物理攻击命中特效 / 法术 FIRE.MKF sprite),sprite 之上 UI 之下。
    //     applyAnimFrame 写当前帧的 overlay(单数,effect)+ overlays(复数,magic AttackAll 三落点)。
    //     两者可并存(理论上不会同帧),都画;magic overlays 逐个 blit。
    // DM9:magic 类已并入上方精灵排序;此处只画 effect(物理命中特效,C scene 后直接 blit 恒最上)。
    if (state.battleAnim?.overlay && state.battleAnim.overlay.kind === 'effect') {
      drawBattleEffectOverlay(fb, state.battleAnim.overlay, assets.effectSprite)
    }
    if (state.battleAnim?.overlays) {
      for (const ov of state.battleAnim.overlays) {
        if (ov.kind === 'effect') drawBattleEffectOverlay(fb, ov, assets.effectSprite)
      }
    }

    // 3.9 召唤 crossfade(PAL_BattleFadeScene)—— **在 UI/对话之前**对**场景层**(bg+精灵+召唤神+特效)做
    //   dither 渐变;UI 随后画在渐变后的场景上(对齐 sdlpal battle.c:665-671 PAL_BattleFadeScene 后
    //   PAL_BattleUIUpdate 重画 UI,fade 期 UI 始终清晰不被卷进渐变)。非 fade 帧只快照场景供下次 fade 起手。
    const keepScene =
      state.battleAnim?.hasSummonFade === true ||
      state.phase === 'preBattle' ||
      state.phase === 'selectAction' ||
      state.phase === 'performAction'
    if (summonRestore) this.beginSummonFade(summonRestore.framebuffer.indices)
    const hidingFade = state.hidingFade
    let hidingStep: number | undefined
    if (hidingFade && !state.battleFade && (state.roundEndDelayTicks ?? 0) <= 0) {
      const now = performance.now()
      hidingFade.startMs ??= now
      hidingStep = Math.min(
        SUMMON_FADE_STEPS - 1,
        Math.floor(Math.max(hidingFade.elapsedMs, now - hidingFade.startMs) / SUMMON_FADE_STEP_MS),
      )
    }
    this.applySummonFade(fb, summon, keepScene, enemySummonFade?.step ?? hidingStep)

    // 入场先按六轮整像素置换揭示战斗场景，随后绘制 UI/弹幕；与召唤的 nibble 渐变分开。
    if (state.introFade && this.introBackup) {
      // DL29:进战斗揭场 = VIDEO_SwitchScreen(5)(video.c:1092-1126):6 轮 stride-6 **整像素置换**
      //   (rgIndex={0,3,1,5,2,4}),每轮把新画面中 k%6==rgIndex[i] 的像素拷入旧画面,每轮 60ms 共
      //   360ms ——"纱窗式"粗粒度切换,非 nibble dither 平滑渐变(那是 VIDEO_FadeScreen)。
      //   fb 当前 = 新战斗帧;completedRounds 未覆盖的像素显示旧画面(introBackup)。
      const { step, total } = state.introFade
      const completedRounds = Math.floor((total > 0 ? step / total : 1) * 6)
      const SWITCH_POS = [0, 2, 4, 1, 5, 3] // k%6 → 该像素被换入的轮次(rgIndex 逆)
      const buf = fb.indices
      const old = this.introBackup
      for (let k = 0; k < buf.length; k++) {
        if (SWITCH_POS[k % 6]! >= completedRounds) buf[k] = old[k]!
      }
    }

    // 4. 数字弹幕(在精灵之上;过期数字自动清理)。D17b:用 UI sprite 数字帧(drawNumber)。
    this.floatingNums.draw(fb, currentFrame, assets.uiSpriteFrames)

    // 5. UI overlay(4 图标主菜单 / 杂项盒 / 物品二级 / 法术物品网格 / target 箭头 / HP/MP 状态栏)
    drawBattleUI(
      fb,
      state,
      liveRoles,
      assets.spells,
      assets.items,
      gs,
      assets.glyphs,
      assets.uiSpriteFrames,
      assets.objectPoisons,
      assets.itemIcons,
    )

    // 5.5 战斗单行消息条 —— sdlpal 逃跑失败 label 31 @(130,75)、投掷/用物品名 @(210,50),均色15。
    //   pos 缺省回落逃跑失败位(130,75);currentFrame 过期自动消失。
    if (this.battleMsg) {
      if (currentFrame < this.battleMsg.expiryFrame && assets.glyphs)
        renderText(
          fb,
          this.battleMsg.text,
          this.battleMsg.pos?.x ?? 130,
          this.battleMsg.pos?.y ?? 75,
          15,
          assets.glyphs,
          true,
        )
      else if (currentFrame >= this.battleMsg.expiryFrame) this.battleMsg = undefined
    }

    // 6. 战斗内对话框(scriptOnReady / scriptOnTurnStart 0xFFFF showDialog)——
    //    复用大世界 gs.dialogBox 渲染,**覆于战斗场景之上**(sdlpal text.c:1687 box 不擦底,
    //    战斗精灵仍可见)。tickBattleDialog hold 期间填充 gs.dialogBox;战斗结束 finalizeBattle 清。
    // 上下同屏共存:先画反位置的冻结框(dialogBoxKept,如林月如 top),再画活动框(如李逍遥 bottom)。
    //   sdlpal upper/lower 两框同屏共存(PAL_StartDialog 不擦旧框);present 画两次即可。
    if (gs.dialogBoxKept) {
      drawDialogBox(
        fb,
        gs.dialogBoxKept,
        assets.glyphs,
        { ...assets.dialogAssets, uiSpriteFrames: assets.uiSpriteFrames },
        'retained',
      )
    }
    if (gs.dialogBox) {
      drawDialogBox(fb, gs.dialogBox, assets.glyphs, {
        ...assets.dialogAssets,
        uiSpriteFrames: assets.uiSpriteFrames,
      })
    }

    // 7. D11b 胜利结算演出(PAL_BattleWon 多屏)—— settlement active 时叠当前一屏 box 于战斗场景上。
    const settlement = state.settlement
    if (settlement && settlement.index < settlement.screens.length) {
      drawBattleSettlement({
        fb,
        screen: settlement.screens[settlement.index]!,
        roleNames: gs.PlayerRolesRuntime.rgwName,
        uiSpriteFrames: assets.uiSpriteFrames,
        glyphs: assets.glyphs,
      })
    }

    // 8. 屏幕摇晃 —— 在整帧合成后(所有图层+精灵+召唤fade+UI+对话+结算之上)施加,对齐 sdlpal
    //    video.c VIDEO_UpdateScreen shake 分支(输出阶段)。战斗法术 shake 区(magic.shake,fight.c:2716)
    //    经 anim-timeline 生成当前帧 frame.shake;0x35 设的 gs.shakeTime 优先。纯垂直跳动。
    //    **修**:此前 frame.shake 只在大世界 presentFrame 施加,战斗走 presentBattleFrame/draw 漏掉 →
    //    山神/泰山压顶等振屏不显示(user 2026-06-05 报)。
    if (gs.shakeTime !== 0) {
      applyScreenShake(fb.indices, gs)
    } else {
      const fshake =
        state.battleAnim?.frames[state.battleAnim.renderIdx ?? state.battleAnim.idx]?.shake
      if (fshake && fshake.level > 0) {
        applyScreenShake(fb.indices, { shakeTime: fshake.time, shakeLevel: fshake.level })
      }
    }
  }

  /**
   * 召唤 crossfade —— port sdlpal PAL_BattleFadeScene(battle.c:608-682)的 rgIndex stride-6 dither blend。
   * fade 起手快照"from"场景(上一帧),逐步把低 nibble dither 逼近本帧渲染的"to"场景,显示累积态。
   * 高 nibble(调色板块)立即切换,低 nibble(亮度)渐变 → PAL 特征淡变。
   */
  private createSummonRestoreSource(fb: Framebuffer, state: BattleState) {
    const arrivals = state.battleAnim?.frames.find(
      (frame) => frame.enemySummonFade === 'arrival',
    )?.fighters
    if (!arrivals?.length) return undefined
    // The second idle tick has already updated the poses. Repaint those poses with
    // their arrival tints, as the last PAL_BattleDelay blit does before restoring colors.
    const enemyColorShifts = new Map<number, number>()
    for (const delta of arrivals) {
      if (delta.side === 'enemy' && delta.iColorShift !== undefined)
        enemyColorShifts.set(delta.idx, delta.iColorShift)
    }
    const framebuffer = createFramebuffer(fb.width, fb.height)
    framebuffer.indices.set(fb.indices)
    return { framebuffer, enemyColorShifts }
  }

  private reusableSummonFadeBuffer(length: number, step: number, enemyFade: boolean) {
    const buffer = this.summonFadeBuf
    const restarted = enemyFade ? step < this.summonFadeApplied : step === 0
    return !restarted && buffer?.length === length ? buffer : undefined
  }

  private beginSummonFade(source: Uint8Array): void {
    this.summonFadeBuf = source
    this.summonFadeApplied = -1
    this.enemySummonFadeTarget = undefined
  }

  private applySummonFade(
    fb: Framebuffer,
    summon: SummonFrameState | undefined,
    keepScene: boolean,
    enemyFadeStep?: number,
  ): void {
    const current = fb.indices
    const fadeStep = enemyFadeStep ?? summon?.fadeStep
    if (fadeStep === undefined) {
      if (keepScene) {
        if (!this.lastFrameBuf || this.lastFrameBuf.length !== current.length)
          this.lastFrameBuf = new Uint8Array(current.length)
        this.lastFrameBuf.set(current)
      }
      this.enemySummonFadeTarget = undefined
      this.summonFadeBuf = undefined
      this.summonFadeApplied = -1
      return
    }
    const rgIndex = [0, 3, 1, 5, 2, 4] as const
    // fade 起手:morphing buf = 上一帧快照("from")。
    let buf = this.reusableSummonFadeBuffer(current.length, fadeStep, enemyFadeStep !== undefined)
    if (!buf) {
      // Consecutive 0x9E instructions can start a new dissolve without a normal frame.
      // The previous target is complete at that boundary even if rendering skipped its last step.
      if (this.enemySummonFadeTarget) this.lastFrameBuf = this.enemySummonFadeTarget
      buf = new Uint8Array(
        this.lastFrameBuf && this.lastFrameBuf.length === current.length
          ? this.lastFrameBuf
          : current,
      )
      this.beginSummonFade(buf)
    }
    // Enemy 0x9E runs PAL_BattleMakeScene once per dissolve (script.c:2936, 2947).
    if (enemyFadeStep !== undefined) this.enemySummonFadeTarget ??= new Uint8Array(current)
    const target = this.enemySummonFadeTarget ?? current
    // 应用 dither 步 (applied+1 .. fadeStep):累积把 buf 的低 nibble 逼近 current("to",battle.c:639-661)。
    for (let s = this.summonFadeApplied + 1; s <= fadeStep; s++) {
      const outerI = Math.floor(s / 6)
      const phaseOffset = rgIndex[s % 6]!
      for (let k = phaseOffset; k < current.length; k += 6) {
        const a = target[k]!
        let b = buf[k]!
        if (outerI > 0) {
          const aLow = a & 0x0f
          const bLow = b & 0x0f
          if (aLow > bLow) b++
          else if (aLow < bLow) b--
        }
        buf[k] = ((a & 0xf0) | (b & 0x0f)) & 0xff
      }
    }
    this.summonFadeApplied = fadeStep
    current.set(buf) // 显示累积态(from 渐变到 to)
    if (enemyFadeStep === SUMMON_FADE_STEPS - 1) {
      current.set(target)
      this.lastFrameBuf = target
    }
  }

  /** 释放一场战斗拥有的全部呈现状态；可重复调用，不影响 framebuffer 或核心状态。 */
  reset(): void {
    this.activeBattle = undefined
    this.floatingNums.clear()
    this.battleMsg = undefined
    this.introBackup = undefined
    this.lastFrameBuf = undefined
    this.enemySummonFadeTarget = undefined
    this.summonFadeBuf = undefined
    this.summonFadeApplied = -1
  }
}
