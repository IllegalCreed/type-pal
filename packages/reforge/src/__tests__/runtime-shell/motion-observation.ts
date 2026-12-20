/** 只用游戏发布的只读观测端口。每个调用者按自己消费的字段校验读数。 */
function observation() {
  const hooks: unknown = Reflect.get(window, '__tpE2e')
  if (
    !hooks ||
    typeof hooks !== 'object' ||
    !('dumpMotionState' in hooks) ||
    typeof hooks.dumpMotionState !== 'function'
  )
    throw new Error('missing motion observer')
  const data: unknown = hooks.dumpMotionState()
  if (!data || typeof data !== 'object') throw new Error('missing motion state')
  return data
}

export function pendingChase() {
  const data = observation()
  if (!('pendingChase' in data) || !Array.isArray(data.pendingChase))
    throw new Error('missing pending chase')
  return data.pendingChase.map((id: unknown) => {
    if (typeof id !== 'string') throw new Error('invalid pending chase id')
    return id
  })
}

export function hostileEncounterClaimed() {
  const data = observation()
  if (!('hostileBusy' in data) || typeof data.hostileBusy !== 'boolean')
    throw new Error('missing encounter status')
  return data.hostileBusy
}

export function gaitOf(id: string) {
  const data = observation()
  if (!('entities' in data) || !Array.isArray(data.entities))
    throw new Error('missing motion entities')
  const entities: readonly unknown[] = data.entities
  for (const entity of entities) {
    if (!entity || typeof entity !== 'object' || !('id' in entity) || typeof entity.id !== 'string')
      throw new Error('invalid motion entity')
    if (entity.id !== id) continue
    if ('gait' in entity && (entity.gait === null || typeof entity.gait === 'number'))
      return entity.gait
    throw new Error(`invalid gait for ${id}`)
  }
  throw new Error(`missing gait for ${id}`)
}
