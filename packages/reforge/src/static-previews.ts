import type { Palette } from '@type-pal/shared'
import {
  type LoadedSprite,
  loadBattleBgFull,
  loadBattleSpriteDefinition,
  loadSpriteAsset,
  loadStandardPalette,
} from './assets.js'
import { getEnemyBasePos, getPlayerBasePos } from './battle/battle-positions.js'
import { type BattleSpriteDraw, renderBattleScene } from './battle/present-battle.js'
import { Canvas2DRenderer } from './render.js'
import type { RuntimeProjectView } from './runtime-project-view.js'
import { readOwnEntry } from './scene-entity-values.js'
import { requireDefaultEntry } from './startup-entry.js'

type BattlePreviewProject = Pick<
  RuntimeProjectView,
  | 'manifest'
  | 'actorsById'
  | 'battleFields'
  | 'enemiesById'
  | 'battleSpritesById'
  | 'battleSpriteCache'
  | 'assetResolver'
  | 'assetBase'
>

async function enemyFormation(project: BattlePreviewProject, enemyIds: readonly string[]) {
  const enemies: BattleSpriteDraw[] = []
  for (const [i, enemyId] of enemyIds.entries()) {
    const enemy = readOwnEntry(project.enemiesById, enemyId)
    const definitionId = enemy?.battleSprite ?? enemyId
    const definition = readOwnEntry(project.battleSpritesById, definitionId)
    if (!definition) throw new Error(`battle preview 敌人/战斗精灵定义 "${enemyId}" 不存在`)
    const loaded = await loadBattleSpriteDefinition(
      project.battleSpriteCache,
      project.assetResolver,
      definition,
      'enemy',
    )
    if (loaded.definition.profile.kind !== 'enemy') throw new Error('enemy preview profile 漂移')
    const pos = getEnemyBasePos(enemyIds.length, i, enemy?.yPosOffset ?? 0) ?? { x: 160, y: 80 }
    enemies.push({
      sprite: loaded.sprite,
      x: pos.x,
      y: pos.y,
      frame: loaded.definition.profile.idle.start,
    })
  }

  return enemies
}

async function playerFormation(project: BattlePreviewProject) {
  const party = requireDefaultEntry(project.manifest).startWorld.party.slice(0, 3)
  const players: BattleSpriteDraw[] = []
  for (const [i, actorId] of party.entries()) {
    const definitionId = readOwnEntry(project.actorsById, actorId)?.battler?.battleSprite
    if (!definitionId) throw new Error(`battle preview 队员 "${actorId}" 没有 battleSprite`)
    const definition = readOwnEntry(project.battleSpritesById, definitionId)
    if (!definition) throw new Error(`battle preview 战斗精灵定义 "${definitionId}" 不存在`)
    const loaded = await loadBattleSpriteDefinition(
      project.battleSpriteCache,
      project.assetResolver,
      definition,
      'player-fighter',
    )
    if (loaded.definition.profile.kind !== 'player-fighter')
      throw new Error('player preview profile 漂移')
    const pos = getPlayerBasePos(party.length, i) ?? { x: 240, y: 170 }
    players.push({
      sprite: loaded.sprite,
      x: pos.x,
      y: pos.y,
      frame: loaded.definition.profile.frames.idle,
    })
  }

  return players
}

/** 预览只使用入口队伍。省略 enemies 时取工程前三个，显式空串则只画队员。 */
export async function renderBattlePreview(
  ctx: CanvasRenderingContext2D,
  project: BattlePreviewProject,
  params: URLSearchParams,
): Promise<void> {
  const { canvas } = ctx
  const WORLD_SCALE = 4
  canvas.width = 320 * WORLD_SCALE
  canvas.height = 200 * WORLD_SCALE
  const palette = await loadStandardPalette(project.assetBase)
  const requestedField = Number(params.get('battle-preview'))
  const field = requestedField > 0 ? requestedField : 24
  const fieldDef = project.battleFields.find((candidate) => Number(candidate.id) === field)
  const bg = fieldDef?.background
    ? await loadBattleBgFull(project.assetBase, fieldDef.background, palette).then(
        (loaded) => loaded.canvas,
      )
    : undefined
  const enemyIds = (params.get('enemies') ?? Object.keys(project.enemiesById).slice(0, 3).join(','))
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  const enemies = await enemyFormation(project, enemyIds)
  const players = await playerFormation(project)
  renderBattleScene(ctx, { bg, enemies, players, palette }, WORLD_SCALE)
  console.log(
    `[reforge] battle preview: field ${field}, ${enemies.length} 敌 / ${players.length} 队员`,
  )
}

/** 调试速查：按 catalog 的 sprite AssetId 浏览全部一等资源，不猜编号或物理路径。 */
export async function renderSpriteGallery(
  ctx: CanvasRenderingContext2D,
  project: Pick<RuntimeProjectView, 'assetCatalog' | 'assetResolver'>,
  palette: Palette,
): Promise<void> {
  const { canvas } = ctx
  const COLS = 8
  const CELL = 80
  const assets = Object.entries(project.assetCatalog.assets)
    .filter(([, record]) => record.kind === 'sprite')
    .sort(([left], [right]) => left.localeCompare(right))
  canvas.width = COLS * CELL
  canvas.height = Math.max(CELL, Math.ceil(assets.length / COLS) * CELL)
  const renderer = new Canvas2DRenderer(ctx, palette, new Map())
  renderer.clear()
  for (const [index, [asset, record]] of assets.entries()) {
    let sprite: LoadedSprite | undefined
    try {
      sprite = await loadSpriteAsset(project.assetResolver, asset)
    } catch {
      // 损坏的素材只保留标签，后续素材仍在各自的格子里。
      sprite = undefined
    }
    const col = index % COLS
    const row = Math.floor(index / COLS)
    ctx.fillStyle = '#7a9'
    ctx.font = '10px monospace'
    ctx.fillText(asset, col * CELL + 4, row * CELL + 12, CELL - 8)
    ctx.fillText(record.label ?? '', col * CELL + 4, row * CELL + 23, CELL - 8)
    const frame = sprite?.frames[0]
    if (sprite && frame)
      renderer.drawSprite(
        frame,
        col * CELL + CELL / 2,
        row * CELL + CELL - 14,
        sprite.anchorX,
        sprite.anchorY,
        { x: 0, y: 0 },
      )
  }
  console.log(`[reforge] sprite gallery ${assets.length} catalog assets rendered`)
}
