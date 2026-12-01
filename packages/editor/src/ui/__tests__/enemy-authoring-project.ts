import type { EnemyDef, EnemyTeamDef, ItemData } from '@type-pal/content'
import { encodeWavPcm16 } from '../../__tests__/audio-fixtures.js'
import { withSharedEnemyBattleSprite } from '../../core/__tests__/shared-sprite-fixtures.js'
import {
  AddEnemyCommand,
  AddEnemyTeamCommand,
  AddItemCommand,
  AddSkillCommand,
  UpdateLocaleCommand,
} from '../../core/commands.js'
import { assertProjectSaveValid } from '../../core/project-diagnostics.js'
import { loadLegalUiProject } from './authoring-project-fixture.js'
import { createAssetSeedCommand } from './authoring-session-fixture.js'

export const enemySpriteId = 'authoring-enemy-sprite'

export function enemyDefinition(id: string, patch?: Partial<EnemyDef>): EnemyDef {
  return {
    id,
    name: `name.${id}`,
    battleSprite: enemySpriteId,
    yPosOffset: 0,
    stats: {
      health: 50,
      level: 2,
      exp: 6,
      cash: 3,
      attackStrength: 10,
      magicStrength: 8,
      defense: 14,
      dexterity: 12,
      fleeRate: 10,
      physicalResistance: 0,
      poisonResistance: 0,
      elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
      dualMove: false,
      collectValue: 0,
    },
    ai: { resistanceToSorcery: 5 },
    sounds: {},
    ...patch,
  }
}

export interface EnemyAuthoringSeed {
  name: string
  withEnemySprite?: boolean
  enemies?: readonly EnemyDef[]
  enemyTeams?: readonly EnemyTeamDef[]
  items?: readonly ItemData[]
  skills?: readonly (readonly [string, string])[]
  sounds?: readonly { id: string; label: string; samples: readonly number[] }[]
  locale?: Record<string, string>
}

export async function loadEnemyAuthoringProject(seed: EnemyAuthoringSeed) {
  const project = await loadLegalUiProject(seed.name)
  let state =
    seed.withEnemySprite === false
      ? project.state
      : await withSharedEnemyBattleSprite(project.source, project.state, enemySpriteId)
  for (const enemy of seed.enemies ?? []) state = new AddEnemyCommand(enemy).apply(state)
  for (const [key, text] of Object.entries(seed.locale ?? {}))
    state = new UpdateLocaleCommand(key, text).apply(state)
  for (const team of seed.enemyTeams ?? []) state = new AddEnemyTeamCommand(team).apply(state)
  for (const item of seed.items ?? []) state = new AddItemCommand(item).apply(state)
  for (const [id, name] of seed.skills ?? []) state = new AddSkillCommand(id, name).apply(state)
  for (const sound of seed.sounds ?? []) {
    const { command } = await createAssetSeedCommand({
      id: sound.id,
      kind: 'sound',
      extension: 'wav',
      mediaType: 'audio/wav',
      directory: 'sounds',
      label: sound.label,
      ref: sound.id,
      bytes: encodeWavPcm16(sound.samples),
    })
    state = command.apply(state)
  }
  assertProjectSaveValid(state)
  return { ...project, state }
}
