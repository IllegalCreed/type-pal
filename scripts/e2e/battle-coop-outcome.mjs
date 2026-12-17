import assert from 'node:assert/strict'

export function verifyCoopOutcome(trace, { selection, skillId, predecessor }) {
  const summon = skillId === '351'
  assert(trace && !trace.overflow && trace.errors.length === 0, JSON.stringify(trace?.errors))
  const command = trace.commands.find(({ kind }) => kind === 'coop')
  const cast = trace.actions.find(({ kind }) => kind === 'coop')
  assert(command && cast, 'native cooperative command or core action missing')
  assert.equal(command.skillId, skillId)
  assert.equal(cast.skillId, skillId)
  assert.equal(cast.actorId, 'li-xiaoyao')
  assert.deepEqual(cast.native.lastAction.coopContributors, [0, 1])
  assert.deepEqual(
    cast.before.players.map(({ hp }) => hp),
    [90, 130, 1],
  )
  assert.deepEqual(
    cast.after.players.map(({ mp }) => mp),
    [4, 3, 5],
  )
  assert.deepEqual(cast.after.inventory, cast.before.inventory)
  assert.equal(cast.after.money, cast.before.money)
  assert.deepEqual(cast.native.growthAfter, cast.native.growthBefore)
  const frames = trace.presentations.filter(
    (event) =>
      event.kind === 'battle-frame' &&
      event.payload.turn === 1 &&
      event.payload.animation?.kind === 'coop',
  )
  const fire = frames.flatMap(({ payload }) =>
    (payload.magicOverlays ?? []).filter(({ spriteChunk }) => spriteChunk === (summon ? 13 : 27)),
  )
  assert(fire.length, 'missing actually painted skill FIRE frames')
  const settledHp = cast.after.players.map(({ hp }) => hp)
  if (summon) {
    assert.equal(selection.phase, 'menu')
    assert.equal(command.targetId, null)
    assert.equal(command.targetSide, 'enemy')
    assert.deepEqual(settledHp, [2, 42, 1])
    const hits = cast.native.lastAction.magicHits
    assert.deepEqual(
      hits.map(({ idx }) => idx),
      [0, 1],
    )
    assert(cast.after.enemies.filter(Boolean).every(({ hp }) => hp === 0))
    assert(
      trace.audioEvents.some(
        ({ kind, assetId }) => kind === 'sfx-start' && assetId === 'sound.pal.303',
      ),
      'missing real summon sound',
    )
    assert(
      frames.some(({ payload }) => payload.players.length === 0),
      'missing summon fade',
    )
    const spirit = frames.flatMap(({ payload }) => (payload.summon ? [payload.summon] : []))
    assert(spirit.length > 1 && spirit[0].frameIndex === 0, 'missing actual 武神 sprite draws')
    assert(
      spirit.every(({ x, y }) => x === 232 && y === 187),
      '武神出场偏移应独立于 FIRE13',
    )
    return {
      selection,
      settledHp,
      hits,
      summon: {
        first: spirit[0],
        distinctFrames: new Set(spirit.map((draw) => draw.frameIndex)).size,
      },
      firstFire: fire[0],
    }
  }
  assert.deepEqual(cast.after.enemies, cast.before.enemies)
  const recovery = trace.presentations.find(
    ({ kind, payload }) =>
      kind === 'battle-frame' &&
      payload.turn === 1 &&
      payload.numbers.some(
        ({ side, tone, value }) => side === 'player' && tone === 'yellow' && value === 37,
      ),
  )
  if (predecessor) {
    assert.equal(selection.targetSide, 'enemy')
    assert.equal(command.targetId, 'bee-2')
    assert.deepEqual(settledHp, [1, 10, 1])
    assert.equal(recovery, undefined)
  } else {
    assert.equal(selection.targetSide, 'ally')
    assert.equal(command.targetId, 'zhao-linger')
    assert.equal(cast.targetId, command.targetId)
    assert.equal(cast.native.lastAction.targetAllyIdx, 1)
    assert.deepEqual(cast.native.lastAction.hpAfterContribution, [1, 10, 1])
    assert.deepEqual(settledHp, [1, 47, 1])
    const firstFire = fire[0]
    assert.deepEqual([firstFire.frameIndex, firstFire.x, firstFire.y], [0, 224, 164])
    assert(fire.every(({ x, y }) => x === firstFire.x && y === firstFire.y))
    assert(recovery, 'missing target recovery number')
    assert(recovery.payload.numbers.some(({ slot, age }) => slot === 1 && age === 0))
    assert.deepEqual(
      recovery.payload.players.map(({ x, y }) => [x, y]),
      [
        [180, 180],
        [234, 170],
        [270, 146],
      ],
      'recovery must appear after party poses return',
    )
    assert.equal(recovery.payload.magicOverlays, undefined)
    assert(
      !frames.some(({ payload }) => payload.numbers.some(({ tone }) => tone === 'blue')),
      'HP contribution damage was rendered as a hit',
    )
    assert(
      trace.audioEvents.some(
        ({ kind, assetId }) => kind === 'sfx-start' && assetId === 'sound.pal.138',
      ),
      'missing started authored skill effect sound',
    )
    const otherActions = trace.actions.filter(
      ({ turn, actorId, actorSide }) => turn === 1 && !actorSide && actorId !== cast.actorId,
    )
    assert.deepEqual(
      otherActions.map(({ actorId, kind }) => [actorId, kind]),
      [
        ['zhao-linger', 'pass'],
        ['lin-yueru', 'pass'],
      ],
    )
  }
  return {
    selection,
    settledHp,
    targetId: cast.targetId,
    firstFire: fire[0],
    recovery: recovery?.payload.numbers[0],
  }
}
