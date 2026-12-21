import { isDeepStrictEqual } from 'node:util'
import type { AuthorSceneDef, SpriteDef } from '@type-pal/content'
import { migratedSpriteId } from './pal-world-sprite-registry.js'

export interface PalWorldSceneSemanticSpriteAlias {
  semanticId: string
  references: readonly { sceneId: string; entityId: string }[]
  evidence: string
}

function comparableDefinition(sprite: SpriteDef): unknown {
  // Compare published JSON values with ordered action steps and unordered object keys.
  return JSON.parse(
    JSON.stringify({ asset: sprite.asset, layout: sprite.layout, poses: sprite.poses ?? null }),
  )
}

function definitionsEquivalent(left: SpriteDef, right: SpriteDef): boolean {
  return isDeepStrictEqual(comparableDefinition(left), comparableDefinition(right))
}

function assertEquivalentDefinition(label: string, left: SpriteDef, right: SpriteDef): void {
  if (!definitionsEquivalent(left, right))
    throw new Error(`${label}: 资源、布局或动作容器不严格等价`)
}

function entitySpriteReferences(
  scenes: ReadonlyMap<string, { id: string; entities: readonly { id: string; sprite: string }[] }>,
  spriteId: string,
): string[] {
  const references: string[] = []
  for (const [sceneId, scene] of scenes)
    for (const entity of scene.entities) {
      if (entity.sprite === spriteId) references.push(`${sceneId}/${entity.id}`)
    }
  return references.sort()
}

function expectedReferenceKeys(alias: PalWorldSceneSemanticSpriteAlias): string[] {
  const keys = alias.references.map(({ sceneId, entityId }) => `${sceneId}/${entityId}`).sort()
  if (new Set(keys).size !== keys.length)
    throw new Error(`${alias.semanticId}: 语义别名引用清单含重复项`)
  return keys
}

/** Compare raw bindings and current semantic definitions without rewriting author scenes. */
export function assertPalWorldSpriteBindings(args: {
  currentSprites: readonly SpriteDef[]
  generatedSprites: readonly SpriteDef[]
  currentScenes: ReadonlyMap<string, AuthorSceneDef>
  generatedScenes: ReadonlyMap<
    string,
    { id: string; entities: readonly { id: string; sprite: string }[] }
  >
  roleSpritesByNumber: ReadonlyMap<number, SpriteDef>
  aliases: readonly PalWorldSceneSemanticSpriteAlias[]
}): void {
  const currentById = new Map(args.currentSprites.map((sprite) => [sprite.id, sprite]))
  const generatedById = new Map(args.generatedSprites.map((sprite) => [sprite.id, sprite]))
  const roleBySemanticId = new Map(
    [...args.roleSpritesByNumber].map(([spriteNum, sprite]) => [sprite.id, { spriteNum, sprite }]),
  )
  const aliasBySemanticId = new Map(args.aliases.map((alias) => [alias.semanticId, alias]))
  if (aliasBySemanticId.size !== args.aliases.length)
    throw new Error('PAL 场景角色语义别名清单含重复 semanticId')
  for (const alias of args.aliases) {
    if (!roleBySemanticId.has(alias.semanticId))
      throw new Error(`${alias.semanticId}: 语义别名不属于完整角色精灵域`)
    if (!alias.references.length) throw new Error(`${alias.semanticId}: 语义别名缺逐引用证据`)
  }
  for (const [spriteNum, roleSprite] of [...args.roleSpritesByNumber].sort(
    ([left], [right]) => left - right,
  )) {
    const semanticId = roleSprite.id
    const legacyId = migratedSpriteId(spriteNum)
    const currentSemantic = currentById.get(semanticId)
    const generatedSemantic = generatedById.get(semanticId)
    if (!currentSemantic || !generatedSemantic)
      throw new Error(`${semanticId}: current/generated 缺完整角色域语义 SpriteDef`)
    assertEquivalentDefinition(
      `${semanticId}: current/generated`,
      currentSemantic,
      generatedSemantic,
    )
    assertEquivalentDefinition(`${semanticId}: role/generated`, roleSprite, generatedSemantic)
    const alias = aliasBySemanticId.get(semanticId)
    const currentLegacy = currentById.get(legacyId)
    const generatedLegacy = generatedById.get(legacyId)
    if (
      (currentLegacy && (alias || definitionsEquivalent(currentLegacy, currentSemantic))) ||
      (generatedLegacy && (alias || definitionsEquivalent(generatedLegacy, generatedSemantic)))
    )
      throw new Error(`${semanticId}: 重复角色精灵定义 ${legacyId}`)
    if (!alias) continue
    const expected = expectedReferenceKeys(alias)
    const generated = entitySpriteReferences(args.generatedScenes, semanticId)
    if (!isDeepStrictEqual(generated, expected))
      throw new Error(
        `${semanticId}: 原盘场景引用集合漂移，期望 ${expected.join(',')}，实际 ${generated.join(',')}`,
      )
    for (const { sceneId, entityId } of alias.references) {
      const scene = args.currentScenes.get(sceneId)
      if (!scene) throw new Error(`${semanticId}: current 缺场景 ${sceneId}`)
      const entity = scene.entities.find((candidate) => candidate.id === entityId)
      if (!entity) throw new Error(`${semanticId}: current 场景 ${sceneId} 缺实体 ${entityId}`)
      if (!('sprite' in entity)) throw new Error(`${sceneId}/${entityId}: 不是 SpriteDef 场景实体`)
      if (entity.sprite !== semanticId)
        throw new Error(`${sceneId}/${entityId}: 期望 ${semanticId}，实际 ${entity.sprite}`)
    }
  }
}
