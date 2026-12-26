/** JSON-value DAG: identical containers are stored once; every field, key order
 * and array entry remains represented. References only point backwards. This
 * function is self-contained so the recorder and offline reader use one codec. */
export function createSnapshotGraph({ maxBytes = 128 * 1024 * 1024, maxNodes = 1000000 } = {}) {
  const nodes = [],
    keys = new Map(),
    encoder = new TextEncoder(),
    lastFields = new Map()
  let bytes = 0
  const intern = (value) => {
    if (value === null || typeof value !== 'object') return value
    const node = Array.isArray(value)
      ? ['a', value.map(intern)]
      : ['o', Object.entries(value).map(([key, item]) => [key, intern(item)])]
    return store(node)
  }
  const store = (node) => {
    const key = JSON.stringify(node)
    if (keys.has(key)) return { ref: keys.get(key) }
    const size = encoder.encode(key).byteLength
    if (bytes + size > maxBytes || nodes.length >= maxNodes)
      throw new Error('snapshot graph capacity exceeded')
    const ref = nodes.length
    nodes.push(node)
    keys.set(key, ref)
    bytes += size
    return { ref }
  }
  // The recorder detaches each committed pose once. Any number of native
  // callbacks can then share the same snapshot between two commits.
  const poses = Object.freeze({})
  const pending = new Map(),
    table = new Map()
  let root = null
  function resetPoses() {
    pending.clear()
    table.clear()
    root = null
  }
  function commitPose(id, state, commitOrder) {
    pending.set(id, JSON.stringify({ state, commitOrder }))
  }
  function packPoses() {
    if (!pending.size && root) return root
    const delta = []
    for (const [id, json] of pending) {
      if (!table.has(id)) root = null
      const ref = intern(JSON.parse(json))
      table.set(id, ref)
      delta.push([id, ref])
    }
    pending.clear()
    // A new key or visit always starts a full table. A delta can only
    // replace values of existing keys, preserving their exact order.
    root =
      root && delta.length < table.size ? store(['p', [root, ...delta]]) : store(['o', [...table]])
    return root
  }
  // In long scenes each animated prop reports the same track before its
  // advance and again in the frame snapshot. Intern the complete JSON, not
  // just the visible pose. Keep non-action and legacy rows readable as-is.
  const common = ['world', 'poses', 'lifecycle']
  const actions = [...common, 'installed', 'state', 'clock', 'inputs']
  const fields = (event) =>
    event.engine === 'reforge' && event.phase?.startsWith('action-') ? actions : common
  const pack = (event) => {
    if (Object.hasOwn(event, 'snapshotRefs')) throw new Error('reserved snapshotRefs field')
    const packed = { ...event },
      snapshotRefs = {}
    for (const field of fields(event)) {
      if (!Object.hasOwn(event, field)) continue
      // Match the ordinary persisted JSON contract, including absent undefined
      // object properties and null array slots; never infer a missing field.
      if (field === 'poses' && event[field] === poses) {
        snapshotRefs.poses = packPoses()
        delete packed.poses
        continue
      }
      const json = JSON.stringify(event[field])
      if (json !== undefined) {
        const last = lastFields.get(field),
          ref = last?.json === json ? last.ref : intern(JSON.parse(json))
        lastFields.set(field, { json, ref })
        snapshotRefs[field] = ref
      }
      delete packed[field]
    }
    return { ...packed, snapshotRefs }
  }
  const unpack = (records, sourceNodes) => {
    if (!Array.isArray(records) || !Array.isArray(sourceNodes))
      throw new Error('invalid snapshot graph')
    if (sourceNodes.length > maxNodes) throw new Error('snapshot graph capacity exceeded')
    let decodedBytes = 0
    for (const node of sourceNodes) {
      decodedBytes += encoder.encode(JSON.stringify(node)).byteLength
      if (decodedBytes > maxBytes) throw new Error('snapshot graph capacity exceeded')
    }
    const values = []
    const value = (item) => {
      if (
        item === null ||
        ['string', 'boolean'].includes(typeof item) ||
        (typeof item === 'number' && Number.isFinite(item))
      )
        return item
      if (
        !item ||
        typeof item !== 'object' ||
        Array.isArray(item) ||
        Object.keys(item).length !== 1 ||
        !Number.isSafeInteger(item.ref) ||
        item.ref < 0 ||
        item.ref >= values.length
      )
        throw new Error('invalid or forward snapshot reference')
      return values[item.ref]
    }
    for (const node of sourceNodes) {
      if (!Array.isArray(node) || node.length !== 2 || !Array.isArray(node[1]))
        throw new Error('invalid snapshot node')
      if (node[0] === 'a') values.push(Object.freeze(node[1].map(value)))
      else if (node[0] === 'o') {
        const seen = new Set()
        values.push(
          Object.freeze(
            Object.fromEntries(
              node[1].map((entry) => {
                if (
                  !Array.isArray(entry) ||
                  entry.length !== 2 ||
                  typeof entry[0] !== 'string' ||
                  seen.has(entry[0])
                )
                  throw new Error('invalid snapshot property')
                seen.add(entry[0])
                return [entry[0], value(entry[1])]
              }),
            ),
          ),
        )
      } else if (node[0] === 'p') {
        const [base, ...changes] = node[1]
        const original = value(base)
        if (!original || typeof original !== 'object' || Array.isArray(original) || !changes.length)
          throw new Error('invalid pose table')
        const changed = { ...original },
          seen = new Set()
        for (const pair of changes) {
          if (
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            typeof pair[0] !== 'string' ||
            seen.has(pair[0]) ||
            !Object.hasOwn(original, pair[0])
          )
            throw new Error('invalid pose replacement')
          const item = value(pair[1])
          if (
            !item ||
            typeof item !== 'object' ||
            Array.isArray(item) ||
            !Number.isSafeInteger(item.commitOrder) ||
            item.commitOrder < 0 ||
            !Object.hasOwn(item, 'state')
          )
            throw new Error('invalid pose commit')
          seen.add(pair[0])
          changed[pair[0]] = item
        }
        values.push(Object.freeze(changed))
      } else throw new Error('unknown snapshot node kind')
    }
    return Object.freeze(
      records.map((event) => {
        const { snapshotRefs, ...plain } = event
        if (!snapshotRefs || typeof snapshotRefs !== 'object' || Array.isArray(snapshotRefs))
          throw new Error('missing snapshot references')
        for (const [field, ref] of Object.entries(snapshotRefs)) {
          if (!fields(event).includes(field) || Object.hasOwn(plain, field))
            throw new Error('conflicting snapshot field')
          plain[field] = value(ref)
        }
        return Object.freeze(plain)
      }),
    )
  }
  // A live tail may begin between commits, so resolve against the full source
  // list before slicing away a predecessor. Old, self-contained rows stay valid.
  // A state reference can skip intervening poses. It may not change owners
  // or form a chain. beforeSeq separately identifies the immediately prior commit.
  const actorState = (row, events) => {
    if (!Object.hasOwn(row, 'stateSeq')) return row.state
    const source = events[row.stateSeq]
    if (
      row.kind !== 'actor' ||
      row.id === 'party' ||
      Object.hasOwn(row, 'state') ||
      !Object.hasOwn(row, 'beforeSeq') ||
      !Number.isSafeInteger(row.stateSeq) ||
      row.stateSeq < 0 ||
      row.stateSeq >= row.seq ||
      source?.seq !== row.stateSeq ||
      source.kind !== 'actor' ||
      source.id !== row.id ||
      source.scene !== row.scene ||
      source.sceneVisit !== row.sceneVisit ||
      Object.hasOwn(source, 'stateSeq') ||
      !isRecord(source.state)
    )
      throw new Error('invalid actor state reference')
    return source.state
  }
  const expandActor = (event, events) => {
    const state = actorState(event, events)
    if (!Object.hasOwn(event, 'beforeSeq')) return event
    const { beforeSeq, stateSeq: _, ...row } = event
    const prior = events[beforeSeq]
    if (
      row.kind !== 'actor' ||
      row.id === 'party' ||
      Object.hasOwn(row, 'before') ||
      !Number.isSafeInteger(beforeSeq) ||
      beforeSeq < 0 ||
      beforeSeq >= row.seq ||
      prior?.seq !== beforeSeq ||
      prior.kind !== 'actor' ||
      prior.id !== row.id ||
      prior.scene !== row.scene ||
      prior.sceneVisit !== row.sceneVisit ||
      !actorState(prior, events)
    )
      throw new Error('invalid actor predecessor')
    return { ...row, state, before: actorState(prior, events) }
  }
  const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  const applyPatch = (previous, patch) => {
    if (
      !isRecord(patch) ||
      !isRecord(patch.set) ||
      !Array.isArray(patch.removed) ||
      patch.removed.some((key) => typeof key !== 'string' || Object.hasOwn(patch.set, key)) ||
      Object.keys(patch).some((key) => !['set', 'removed'].includes(key))
    )
      throw new Error('invalid progress patch')
    const next = { ...previous, ...patch.set }
    for (const key of patch.removed) delete next[key]
    return Object.freeze(next)
  }
  const expandEvents = (events) => {
    let previous = null
    const actors = new Map()
    return Object.freeze(
      events.map((event, index) => {
        if (
          event.kind === 'actor' ||
          Object.hasOwn(event, 'beforeSeq') ||
          Object.hasOwn(event, 'stateSeq')
        ) {
          const row = expandActor(event, events)
          const key = `${row.sceneVisit}/${row.scene}/${row.id}`
          if (row !== event && (row.seq !== index || actors.get(key) !== event.beforeSeq))
            throw new Error('nonconsecutive actor predecessor')
          actors.set(key, index)
          return Object.freeze(row)
        }
        if (event.kind !== 'progress') return Object.freeze(event)
        const { delta, ...base } = event,
          next = { ...(previous ?? {}) }
        if (!isRecord(delta) || Object.hasOwn(base, 'before') || Object.hasOwn(base, 'state'))
          throw new Error('invalid compact progress')
        if (Object.keys(delta).some((field) => !['money', 'persistent', 'hooks'].includes(field)))
          throw new Error('unsupported progress field')
        if (Object.hasOwn(delta, 'money')) next.money = delta.money
        for (const field of ['persistent', 'hooks']) {
          if (Object.hasOwn(delta, field)) next[field] = applyPatch(next[field], delta[field])
        }
        const result = Object.freeze({ ...base, before: previous, state: Object.freeze(next) })
        previous = next
        return result
      }),
    )
  }
  // The browser streams progress one point at a time. A fresh offline export
  // must use exactly the same key deltas as the recorder.
  const progressDelta = (before, state) => {
    const delta = {}
    for (const field of ['money', 'persistent', 'hooks']) {
      if (JSON.stringify(before?.[field]) === JSON.stringify(state[field])) continue
      if (field === 'money') {
        delta.money = state.money
        continue
      }
      const old = before?.[field] ?? {},
        next = state[field] ?? {}
      delta[field] = {
        set: Object.fromEntries(
          Object.entries(next).filter(
            ([key, item]) =>
              !Object.hasOwn(old, key) || JSON.stringify(old[key]) !== JSON.stringify(item),
          ),
        ),
        removed: Object.keys(old).filter((key) => !Object.hasOwn(next, key)),
      }
    }
    return delta
  }
  const compactProgress = (events) =>
    events.map((event) => {
      if (event.kind !== 'progress') return event
      const { before, state, ...base } = event
      if (
        !state ||
        Object.keys(state).some((field) => !['money', 'persistent', 'hooks'].includes(field)) ||
        Object.keys(before ?? {}).some((field) => !Object.hasOwn(state, field))
      )
        throw new Error('unsupported progress field')
      return { ...base, delta: progressDelta(before, state) }
    })
  return {
    pack,
    unpack,
    poses,
    resetPoses,
    commitPose,
    expandActor,
    expandEvents,
    progressDelta,
    compactProgress,
    nodes,
    stats: () => ({ bytes, nodes: nodes.length, maxBytes, maxNodes }),
  }
}
