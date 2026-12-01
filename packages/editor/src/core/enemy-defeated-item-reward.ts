import type { AuthorEnemyDef } from '@type-pal/content'

export type AuthorEnemyDefeatedCommand = NonNullable<AuthorEnemyDef['onDefeated']>[number]

export interface EnemyDefeatedItemReward {
  itemId: string
  count: number
  probability: number
}

interface EditableEnemyDefeatedItemReward extends EnemyDefeatedItemReward {
  startIndex: number
  endIndex: number
  dialog?: Extract<AuthorEnemyDefeatedCommand, { kind: 'dialog' }>
}

function rewardSkipPercent(command: AuthorEnemyDefeatedCommand | undefined): number | undefined {
  if (
    command?.kind !== 'branch' ||
    command.cond.kind !== 'chance' ||
    command.else?.length ||
    command.then.length !== 1 ||
    command.then[0]?.kind !== 'returnScript'
  )
    return undefined
  return command.cond.percent
}

function chanceItemReward(command: AuthorEnemyDefeatedCommand | undefined) {
  if (command?.kind !== 'branch' || command.cond.kind !== 'chance' || command.else?.length)
    return undefined
  const [give, dialog] = command.then
  if (
    give?.kind !== 'giveItem' ||
    (command.then.length > 1 && (command.then.length !== 2 || dialog?.kind !== 'dialog'))
  )
    return undefined
  return {
    itemId: give.itemId,
    count: give.count ?? 1,
    probability: command.cond.percent,
    ...(dialog?.kind === 'dialog' ? { dialog } : {}),
  }
}

export function findExactEnemyDefeatedItemReward(
  commands: readonly AuthorEnemyDefeatedCommand[],
): EnemyDefeatedItemReward | undefined {
  if (commands.length === 1) {
    const reward = chanceItemReward(commands[0])
    if (reward && reward.probability > 0)
      return { itemId: reward.itemId, count: reward.count, probability: reward.probability }
  }
  if (commands.length === 2 && commands[0]?.kind === 'giveItem' && commands[1]?.kind === 'dialog')
    return {
      itemId: commands[0].itemId,
      count: commands[0].count ?? 1,
      probability: 100,
    }
  if (
    commands.length === 3 &&
    // The exact three-command summary recognizes the original guard shape.
    commands[0]?.kind === 'branch' &&
    commands[0].else === undefined &&
    commands[1]?.kind === 'giveItem' &&
    commands[2]?.kind === 'dialog'
  ) {
    const skipPercent = rewardSkipPercent(commands[0])
    if (skipPercent === undefined) return undefined
    return {
      itemId: commands[1].itemId,
      count: commands[1].count ?? 1,
      probability: 100 - skipPercent,
    }
  }
  return undefined
}

export function findEditableEnemyDefeatedItemReward(
  commands: readonly AuthorEnemyDefeatedCommand[] | undefined,
): EditableEnemyDefeatedItemReward | undefined {
  if (!commands?.length) return undefined
  const giveIndexes = commands.flatMap((command, index) =>
    command.kind === 'giveItem' || chanceItemReward(command) ? [index] : [],
  )
  if (giveIndexes.length !== 1) return undefined
  const giveIndex = giveIndexes[0]!
  const give = commands[giveIndex]
  const chanceReward = chanceItemReward(give)
  if (chanceReward) {
    if (
      commands
        .slice(0, giveIndex)
        .some((command) => command.kind === 'branch' || command.kind === 'returnScript')
    )
      return undefined
    return { startIndex: giveIndex, endIndex: giveIndex + 1, ...chanceReward }
  }
  if (give?.kind !== 'giveItem') return undefined
  const skipPercent = rewardSkipPercent(commands[giveIndex - 1])
  if (commands[giveIndex - 1]?.kind === 'branch' && skipPercent === undefined) return undefined
  const startIndex = skipPercent === undefined ? giveIndex : giveIndex - 1
  if (
    commands
      .slice(0, startIndex)
      .some((command) => command.kind === 'branch' || command.kind === 'returnScript')
  )
    return undefined
  const following = commands[giveIndex + 1]
  const dialog = following?.kind === 'dialog' ? following : undefined
  return {
    startIndex,
    endIndex: giveIndex + (dialog ? 2 : 1),
    itemId: give.itemId,
    count: give.count ?? 1,
    probability: skipPercent === undefined ? 100 : 100 - skipPercent,
    ...(dialog ? { dialog } : {}),
  }
}

export function replaceEditableEnemyDefeatedItemReward(
  commands: readonly AuthorEnemyDefeatedCommand[] | undefined,
  current: EditableEnemyDefeatedItemReward | undefined,
  next: EnemyDefeatedItemReward | undefined,
): AuthorEnemyDefeatedCommand[] | undefined {
  const result = [...(commands ?? [])]
  let replacement: AuthorEnemyDefeatedCommand[] = []
  if (next) {
    const reward: AuthorEnemyDefeatedCommand[] = [
      { kind: 'giveItem', itemId: next.itemId, count: next.count },
    ]
    if (current?.dialog) reward.push(current.dialog)
    replacement = reward
    if (next.probability < 100) {
      const skip = current && rewardSkipPercent(result[current.startIndex])
      // A failure guard on an existing script also skips later commands. Preserve that flow when editing it.
      replacement =
        skip === undefined
          ? [{ kind: 'branch', cond: { kind: 'chance', percent: next.probability }, then: reward }]
          : [
              {
                kind: 'branch',
                cond: { kind: 'chance', percent: 100 - next.probability },
                then: [{ kind: 'returnScript' }],
              },
              ...reward,
            ]
    }
  }
  if (current)
    result.splice(current.startIndex, current.endIndex - current.startIndex, ...replacement)
  else result.push(...replacement)
  return result.length ? result : undefined
}
