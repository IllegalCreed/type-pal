import { battleSourceFile, observationAnchors } from './battle-source-file.mts'

const { replaceOnce } = observationAnchors('Game battle dialogue draw')
const settlement = '    const settlement = state.settlement'

// The battle renderer draws its own boxes, bypassing the world overlay.
// Submit the slots only after both draws succeed and before settlement panels.
export function observeGameBattleDialogue(source: string, id: string) {
  if (battleSourceFile(id, 'game') !== 'present/battle/present-battle.ts') return null
  return {
    code: replaceOnce(
      source,
      settlement,
      `    globalThis.__openingCauseDialogueDraw?.('game', gs, assets.dialogAssets)
${settlement}`,
    ),
    map: null,
  }
}
