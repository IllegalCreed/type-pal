/**
 * 顶层模式调度：统一推进逻辑帧和允许的场景自动脚本，再交给当前模式的 Owner。
 * 战斗/菜单返回事件脚本时同帧续跑到等待点，避免呈现一帧未推进的场景。
 */

import type { InputSnapshot } from '@type-pal/shared'
import { isBattleContact } from './battle/battle-entry.js'
import { tickBattle } from './battle/battle-system.js'
import type { CommandBus } from './command-bus.js'
import { resolveTargetNpc } from './event-object-scope.js'
import {
  OP_FADE_OUT,
  OP_HIDE_OBJECT,
  OP_SET_SCENE_OBJECT_STATE,
  tickAutoScripts,
  tickChaseTimer,
  tickEventSystem,
  tickSceneAutoFadeIn,
} from './event-system.js'
import type { EventCursor, GameState } from './game-state.js'
import { tickMenu } from './menu/menu-mode.js'
import type { PaletteFadeState } from './palette-fade.js'
import { tickSceneSystem } from './scene-system.js'
import { getCmds } from './script-catalog.js'

/** Read the fade whose root trigger can return directly to the current map. */
export function pendingEncounterFadeOut(
  gs: GameState,
): { fade: PaletteFadeState; cursor: EventCursor } | undefined {
  const fade = gs.paletteFadeState
  const cursor = gs.eventCursor
  if (gs.mode !== 'event' || fade?.fade60 !== 'out' || cursor?.waiting !== 'palette-fade') {
    return
  }
  if (
    cursor.triggerOwnerId === undefined ||
    cursor.triggerOwnerId !== cursor.currentEventObjectId ||
    cursor.callStack?.length ||
    cursor.reloadSlotAfterFade !== undefined ||
    gs.pendingSceneLoad !== undefined ||
    gs.sceneLoading ||
    gs.suspendRaf ||
    gs.blackScreenHold ||
    gs.gameOverActive ||
    gs.deathHoldActive ||
    gs.fadeState ||
    gs.dialogBox ||
    gs.menuStack.length ||
    !gs.needToFadeIn
  ) {
    return
  }
  // The native encounter returns after self-hide, 0x50 and 0x00 (SSS 41127–41129).
  const commands = getCmds(cursor)
  const hide = commands[cursor.ip - 1]
  const fadeOut = commands[cursor.ip]
  const end = commands[cursor.ip + 1]
  if (
    hide?.op === 'raw' &&
    hide.opcode === OP_HIDE_OBJECT &&
    fadeOut?.op === 'raw' &&
    fadeOut.opcode === OP_FADE_OUT &&
    end?.op === 'end' &&
    !end.advance &&
    !end.reset
  ) {
    return { fade, cursor }
  }
}

/** Continue the encounter on the frame after its final frozen draw (play.c:534–546). */
export function resumeEncounterAfterFadeOut(gs: GameState): void {
  tickEventSystem(gs, { held: new Set(), pressed: new Set(), frameNum: gs.frameNum })
  tickSceneAutoFadeIn(gs)
}

// The final PAL_GameUpdate of 0x09 must submit an actor's new pose to
// VIDEO_UpdateScreen before the foreground script can remove it (script.c:3343–3370).
function retiringActor(gs: GameState, cursor: EventCursor | undefined) {
  if (cursor?.waiting !== 'frame-wait' || cursor.waitFramesRemaining !== 1) return
  const next = getCmds(cursor)[cursor.ip + 1]
  if (next?.op !== 'raw' || next.opcode !== OP_SET_SCENE_OBJECT_STATE) return
  const [id, state] = next.operands
  if (!id || state !== 0) return
  const npc = resolveTargetNpc(gs, id, cursor.currentEventObjectId, 'setSceneObjectState')
  if (npc && (npc.sState ?? 1) > 0 && npc.spriteNum && gs.npcs.includes(npc)) return npc
}

export function tickByMode(
  gs: GameState,
  input: InputSnapshot,
  bus: CommandBus,
  waitForEncounterFadeDraw = false,
): void {
  gs.frameNum++ // 全局逻辑帧计数器(D13);所有模式都推进
  if (waitForEncounterFadeDraw) return // 浏览器宿主在黑帧绘制后续跑这个等待中的 trigger。

  // PAL_MakeScene 的自动淡入可能冻结探索；先交给 event-system 判断当前等待点是否会绘制场景。
  const paletteWasFading = gs.paletteFadeState !== undefined
  tickSceneAutoFadeIn(gs)
  const beganAutoFade = !paletteWasFading && gs.paletteFadeState !== undefined

  // PAL_GameUpdate 每次调用都跑自动脚本和追逐计时（play.c:169-238）。探索模式由 scene-system
  // 按 trigger→autoScript→party 的顺序处理；相对滚屏在解释器移动镜头后推进世界。
  // 对话、delay、fadeScreen、paletteFade 和场景重载是阻塞操作，不能偷跑 NPC 或消耗追逐周期。
  // Newly claimed triggers run synchronously up to their first yield (play.c:153–183).
  // A door can leave this scene before its automatic scripts ever get another world beat.
  const prevMode = gs.mode
  const cursor = gs.eventCursor
  const firstTrigger =
    prevMode === 'event' &&
    cursor?.triggerOwnerId !== undefined &&
    !cursor.startedExecution &&
    cursor.waiting === undefined
  if (firstTrigger) tickEventSystem(gs, input, beganAutoFade)
  const waiting = gs.eventCursor?.waiting
  const shouldRunAutoScripts =
    !gs.sceneLoading &&
    gs.mode === 'event' &&
    (!firstTrigger || (gs.eventCursor === cursor && waiting === undefined)) &&
    !isBattleContact(cursor) &&
    !(waiting === 'frame-wait' && (paletteWasFading || cursor?.waitFramesRemaining === 0)) &&
    (waiting === undefined || waiting === 'frame-wait' || waiting === 'scene-fade')
  if (shouldRunAutoScripts) {
    const retiring = retiringActor(gs, cursor)
    const frame = retiring?.scriptedFrame
    tickAutoScripts(gs)
    tickChaseTimer(gs)
    if (cursor && retiring && frame !== retiring.scriptedFrame && !beganAutoFade) {
      // Resume without a second world update or another chase tick.
      cursor.waitFramesRemaining = 0
      return
    }
  }

  if (firstTrigger) return
  switch (gs.mode) {
    case 'explore':
      tickSceneSystem(gs, input)
      break
    case 'event':
      tickEventSystem(gs, input, beganAutoFade)
      break
    case 'battle':
      tickBattle(gs, input, bus)
      break
    case 'menu':
      tickMenu(gs, input)
      break
  }

  // 原 C 的战斗/菜单同步返回后，调用栈会立即续跑事件。这里同帧推进到首个等待点，
  // 让战后隐藏怪物、菜单物品效果等先于下一次呈现生效，避免露出一帧旧场景或消失的菜单。
  // tickEventSystem 新建对话时会先设置 waiting，不会再消费本帧已用于确认菜单的按键。
  if ((prevMode === 'battle' || prevMode === 'menu') && gs.mode === 'event') {
    tickEventSystem(gs, input)
  }
}
