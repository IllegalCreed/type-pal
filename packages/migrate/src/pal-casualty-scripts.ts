import type {
  ActorDef,
  CasualtyBranch,
  CasualtyEffect,
  CasualtyLine,
  CasualtyScript,
} from '@type-pal/content'
import type { SourceCmd } from './source-facts.js'

/**
 * 将原版 OBJECT_PLAYER 的队友阵亡和濒死脚本译成第二阶段的结构化分支。
 *
 * - object-players.json：obj[0] 李逍遥 friendDeath=43445、obj[1] 赵灵儿 dying=43374、
 *   obj[2] 林月如 friendDeath=43474 + dying=43400；
 * - 0x06 = 顺序概率门（r≥阈值跳分支，命中即停，不再掷后续门）；
 * - 0x1B/0x1C = 回体力/真气满；0x30 = 临时百分比 buff（17=attack、18=magic、20=speed、
 *   21=luck；delta = 未 buff 运行时值 × percent/100，战内有效、战后清空）；
 * - showDialog 引用 `dlg.<messageIndex>`。源文本用于核对翻译结果，现行发布保留作者 locale。
 *
 * 只翻译这四个原盘脚本的指令子集。遇到未知指令或结构漂移时停止发布。
 */

const STAT_INDEX_TO_NAME = {
  17: 'attack',
  18: 'magic',
  20: 'speed',
  21: 'luck',
} as const

type DialogStyle = CasualtyLine['style']

/**
 * 四份原盘伤亡脚本使用的 36 个台词键。发布器用集合比对来检出源脚本漂移。
 */
export const PAL_CASUALTY_LOCALE_KEYS: readonly string[] = [
  13470, 13471, 13472, 13473, 13474, 13475, 13476, 13477, 13478, 13479, 13480, 13481, 13482, 13483,
  13484, 13485, 13486, 13487, 13488, 13489, 13490, 13491, 13499, 13500, 13501, 13502, 13503, 13504,
  13505, 13506, 13507, 13508, 13509, 13510, 13511, 13512,
].map((index) => `dlg.${index}`)

function parseBranch(
  commands: readonly SourceCmd[],
  from: number,
  locale: Record<string, string>,
): CasualtyBranch {
  const lines: CasualtyLine[] = []
  const effects: CasualtyEffect[] = []
  let style: DialogStyle = 'bottom'
  let portrait: CasualtyLine['portrait']
  let continuesCue = false
  let clearBefore = false
  for (let ip = from; ip < commands.length; ip++) {
    const command = commands[ip]
    if (!command) throw new Error(`B11-1 casualty: branch @${from} 越界`)
    switch (command.op) {
      case 'setDialogStyleBottom':
      case 'setDialogStyleTop': {
        style = command.op === 'setDialogStyleTop' ? 'top' : 'bottom'
        const face = 'arg0' in command ? command.arg0 : 0
        if (typeof face !== 'number' || !Number.isSafeInteger(face) || face < 0)
          throw new Error(`PAL casualty: invalid portrait at ${ip}`)
        portrait = face
          ? {
              asset: `portrait.pal.${String(face).padStart(3, '0')}`,
              side: style === 'top' ? 'left' : 'right',
            }
          : undefined
        continuesCue = false
        break
      }
      case 'setDialogStyleNarration':
        style = 'narration'
        portrait = undefined
        continuesCue = false
        break
      case 'showDialog': {
        const { messageIndex } = command
        if (typeof messageIndex !== 'number' || typeof command.text !== 'string')
          throw new Error(`B11-1 casualty: branch @${from} showDialog 缺 messageIndex/text`)
        const key = `dlg.${messageIndex}`
        const tail = command.text.match(/~(\d+)$/u)
        // PAL_DialogWaitForKeyWithMaximumSeconds and PAL_ShowDialogText in SDLPal text.c.
        const autoAdvance =
          style === 'narration' ? 1400 : tail ? Math.floor((Number(tail[1]) * 80) / 7) : undefined
        lines.push({
          text: key,
          style,
          ...(clearBefore ? { clearBefore: true } : {}),
          ...(continuesCue ? { sameCue: true } : portrait ? { portrait } : {}),
          ...(autoAdvance === undefined ? {} : { autoAdvance }),
        })
        clearBefore = false
        continuesCue = style !== 'narration' && autoAdvance === undefined
        locale[key] = tail ? command.text.slice(0, -tail[0].length) : command.text
        break
      }
      case 'end':
        return { lines, effects }
      case 'raw': {
        const operands = command.operands ?? []
        switch (command.opcode) {
          case 0x1b:
            effects.push({ kind: 'heal', resource: 'hp' })
            break
          case 0x1c:
            effects.push({ kind: 'heal', resource: 'mp' })
            break
          case 0x30: {
            const stat = STAT_INDEX_TO_NAME[operands[0] as keyof typeof STAT_INDEX_TO_NAME]
            const percent = operands[1]
            if (
              !stat ||
              typeof percent !== 'number' ||
              !Number.isSafeInteger(percent) ||
              percent < 0
            )
              throw new Error(
                `B11-1 casualty: branch @${from} 0x30 参数无效 ${JSON.stringify(operands)}`,
              )
            effects.push({ kind: 'tempStatBuff', stat, percent })
            break
          }
          case 0x05:
            // 重绘会同时清空上下栏。切换说话人后仍须保留这条边界。
            if ((operands[1] ?? 0) !== 0 || (operands[2] ?? 0) !== 0)
              throw new Error(
                `B11-1 casualty: branch @${from} 0x05 参数非空 ${JSON.stringify(operands)}`,
              )
            continuesCue = false
            clearBefore = true
            break
          default:
            throw new Error(
              `B11-1 casualty: branch @${from} 不支持的 opcode 0x${(command.opcode ?? 0).toString(16)}`,
            )
        }
        break
      }
      default:
        throw new Error(`B11-1 casualty: branch @${from} 不支持的指令 ${command.op}`)
    }
  }
  throw new Error(`B11-1 casualty: branch @${from} 未以 end 结束`)
}

export function translateCasualtyScript(
  commands: readonly SourceCmd[],
  entry: number,
  locale: Record<string, string>,
): CasualtyScript {
  const gates: CasualtyScript['gates'] = []
  let ip = entry
  for (;;) {
    const command = commands[ip]
    if (!command || command.op !== 'raw' || command.opcode !== 0x06) break
    const operands = command.operands ?? []
    const chance = operands[0]
    const target = operands[1]
    if (
      typeof chance !== 'number' ||
      !Number.isSafeInteger(chance) ||
      typeof target !== 'number' ||
      !Number.isSafeInteger(target) ||
      (operands[2] ?? 0) !== 0
    )
      throw new Error(`B11-1 casualty: 0x06 门 @${ip} 参数无效 ${JSON.stringify(operands)}`)
    gates.push({ chance, branch: parseBranch(commands, target, locale) })
    ip++
  }
  if (!gates.length) throw new Error(`B11-1 casualty: entry @${entry} 缺 0x06 概率门`)
  return { gates, fallback: parseBranch(commands, ip, locale) }
}

export function applyPalCasualtyOverlays(
  actors: readonly ActorDef[],
  commands: readonly SourceCmd[],
  objectPlayers: readonly { scriptOnFriendDeath: number; scriptOnDying: number }[],
): { actors: ActorDef[]; locale: Record<string, string> } {
  // 两个提取表都以 roleId 排列。0–2 对应李逍遥、赵灵儿、林月如。
  const expected = [
    {
      roleIndex: 0,
      kind: 'friendDeath' as const,
      entry: objectPlayers[0]?.scriptOnFriendDeath ?? 0,
    },
    { roleIndex: 1, kind: 'dying' as const, entry: objectPlayers[1]?.scriptOnDying ?? 0 },
    {
      roleIndex: 2,
      kind: 'friendDeath' as const,
      entry: objectPlayers[2]?.scriptOnFriendDeath ?? 0,
    },
    { roleIndex: 2, kind: 'dying' as const, entry: objectPlayers[2]?.scriptOnDying ?? 0 },
  ]
  const locale: Record<string, string> = {}
  const output = actors.map((actor) => structuredClone(actor))
  for (const { roleIndex, kind, entry } of expected) {
    if (!Number.isSafeInteger(entry) || entry <= 0)
      throw new Error(`B11-1 casualty: 期望角色 ${roleIndex} ${kind} 入口缺失`)
    const actor = output[roleIndex]
    if (!actor?.battler) throw new Error(`B11-1 casualty: 角色 ${roleIndex} 缺 battler`)
    const script = translateCasualtyScript(commands, entry, locale)
    const casualty = { ...(actor.battler.casualty ?? {}) }
    casualty[kind] = script
    actor.battler = { ...actor.battler, casualty }
  }
  const parsedKeys = Object.keys(locale).sort()
  const expectedKeys = [...PAL_CASUALTY_LOCALE_KEYS].sort()
  if (
    parsedKeys.length !== expectedKeys.length ||
    parsedKeys.some((key, index) => key !== expectedKeys[index])
  )
    throw new Error('B11-1 casualty: 台词 locale 键与 P0 冻结集合漂移')
  return { actors: output, locale }
}
