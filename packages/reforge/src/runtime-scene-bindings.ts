import type {
  BaseSceneDef,
  BaseSceneEntity,
  EntityAddress,
  RuntimeEntityDef,
  RuntimeSceneDef,
} from '@type-pal/content'

export function entityAt(scene: RuntimeSceneDef, target: EntityAddress): RuntimeEntityDef {
  if (scene.id !== target.scene)
    throw new Error(`script target scene 不匹配: ${target.scene} / ${scene.id}`)
  const entity = scene.entities.find((candidate) => candidate.id === target.entity)
  if (!entity) throw new Error(`script entity 不存在: ${target.scene}/${target.entity}`)
  return entity
}

// Only the binding coordinator reads these views. Reuse its page and cursor logic on
// loader-validated definitions. Execution always selects the body from the runtime definition.
export function validatedBaseScene(scene: RuntimeSceneDef): BaseSceneDef {
  return scene as unknown as BaseSceneDef
}

export function validatedBaseEntity(entity: RuntimeEntityDef): BaseSceneEntity {
  return entity as unknown as BaseSceneEntity
}
