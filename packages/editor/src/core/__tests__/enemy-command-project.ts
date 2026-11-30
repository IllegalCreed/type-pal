import type { EnemyDef, EnemyTeamDef } from '@type-pal/content'
import type { EditorState } from '../edit-session.js'
import { assertProjectSaveValid } from '../project-diagnostics.js'
import { loadBlankCommandProject } from './blank-command-project.js'
import { withSharedEnemyBattleSprite } from './shared-sprite-fixtures.js'

const enemySpriteId = 'enemy-shape'

export async function loadEnemyCommandState(
  definitions: { enemies?: EnemyDef[]; enemyTeams?: EnemyTeamDef[] } = {},
): Promise<EditorState> {
  const { source, state } = await loadBlankCommandProject('enemy-commands')
  const registered = await withSharedEnemyBattleSprite(source, state, enemySpriteId)
  const author = { ...registered, ...definitions }
  assertProjectSaveValid(author)
  return author
}

export const makeEnemyDefinition = (id: string): EnemyDef => ({
  id,
  name: `name.${id}`,
  battleSprite: enemySpriteId,
  yPosOffset: 0,
  stats: {
    health: 10,
    level: 1,
    exp: 1,
    cash: 1,
    attackStrength: 5,
    magicStrength: 0,
    defense: 0,
    dexterity: 5,
    fleeRate: 0,
    physicalResistance: 0,
    poisonResistance: 0,
    elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
    dualMove: false,
    collectValue: 0,
  },
  ai: { resistanceToSorcery: 5 },
  sounds: {},
})
