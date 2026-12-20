import type { ActorDef, EntityBase, Locale } from '@type-pal/content'
import { lookupText } from '@type-pal/content'

type NamedEntity = Pick<EntityBase, 'id' | 'label'> & { actor?: string }

function definedName(
  entity: NamedEntity,
  actors: Readonly<Record<string, ActorDef>>,
  locale: Locale,
): string | undefined {
  if (entity.label) return entity.label
  const actorId = entity.actor
  const actor = actorId && Object.hasOwn(actors, actorId) ? actors[actorId] : undefined
  return actor ? lookupText(actor.name, locale) : undefined
}

/** 唯一作者显示解析：实例名称 > 关联人物名称 > 稳定ID；不从共享精灵推定身份。 */
export function entityDisplayName(
  entity: NamedEntity,
  actors: Readonly<Record<string, ActorDef>> = {},
  locale: Locale = {},
): string {
  return definedName(entity, actors, locale) ?? entity.id
}

/** 预览需区分无名称和作者显式把名称设为 ID 两种情况。 */
export function previewEntityName(
  entity: NamedEntity,
  actors: Readonly<Record<string, ActorDef>>,
  locale: Locale,
): string {
  return definedName(entity, actors, locale) ?? `未命名对象 · ${entity.id}`
}

/** 引用/选项/图例保留次要ID，避免同名实例混淆；选择值始终是entity.id。 */
export function entityDisplayLabel(
  entity: NamedEntity,
  actors: Readonly<Record<string, ActorDef>> = {},
  locale: Locale = {},
): string {
  const name = entityDisplayName(entity, actors, locale)
  return name === entity.id ? name : `${name} · ${entity.id}`
}
