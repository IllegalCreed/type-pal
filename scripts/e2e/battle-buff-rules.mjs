import { isDeepStrictEqual as same } from 'node:util'
import { firstNumberDraws } from './battle-rendered-frames.mjs'
import {
  actionByTurn,
  actionFrames,
  anu,
  appearances,
  confirmKey,
  cuesDuringFrames,
  drawnAmounts,
  drawPosition,
  enemyHealth,
  fighterSpriteId,
  hero,
  linger,
  mpChange,
  physicalOverlaySequence,
  player,
  queuedSpeeds,
  randomSamples,
  spellAction,
  status,
  statusAfterRounds,
} from './battle-status-observations.mjs'

export function checkBuffs(trace, id, frames, check) {
  if (id === 'bravery-expires') {
    const magic = spellAction(trace, '311')
    check(
      '天罡战气真气、回合',
      [mpChange(magic, hero), status(player(magic?.after, anu), 'bravery')],
      [[100, 87], 7],
    )
    check('勇气逐轮耗尽', statusAfterRounds(trace, anu, 'bravery'), [6, 5, 4, 3, 2, 1, 0, 0])
    check(
      '勇气下两次强制暴击，到期后恢复普通伤害',
      [1, 7, 8].map((turn) => drawnAmounts(actionFrames(frames, turn, anu, 'attack'))),
      [[207], [216], [72]],
    )
    return
  }
  if (id === 'haste-and-dual-expire') {
    const haste = spellAction(trace, '393'),
      dual = spellAction(trace, '390')
    check(
      '两种增益分别扣真气并写入目标',
      [
        [mpChange(haste, hero), status(player(haste?.after, anu), 'haste')],
        [mpChange(dual, hero), status(player(dual?.after, anu), 'dualAttack')],
      ],
      [
        [[100, 92], 9],
        [[92, 70], 5],
      ],
    )
    check('加速逐轮耗尽', statusAfterRounds(trace, anu, 'haste'), [8, 7, 6, 5, 4, 3, 2, 1, 0, 0])
    check(
      '双动逐轮耗尽',
      statusAfterRounds(trace, anu, 'dualAttack'),
      [0, 4, 3, 2, 1, 0, 0, 0, 0, 0],
    )
    check(
      '实际入队身法',
      queuedSpeeds(trace, 1).filter(([turn]) => [1, 2, 6, 7, 9, 10].includes(turn)),
      [
        [1, 20],
        [2, 60],
        [6, 60],
        [7, 60],
        [9, 60],
        [10, 20],
      ],
    )
    check(
      '连击首轮、最后一轮及到期后的真实飘字',
      [2, 6, 7].map((turn) => drawnAmounts(actionFrames(frames, turn, anu, 'attack'))),
      [[44, 42], [44, 46], [130]],
    )
    return
  }
  const dream = spellAction(trace, '295'),
    attack = actionByTurn(trace, 2, linger)
  check(
    '梦蛇使用实际绘制的变身资源',
    [
      appearances(
        frames.filter(({ payload }) => payload.turn === 1 && payload.selecting),
        1,
      ),
      appearances(actionFrames(frames, 2, linger, 'attack'), 1),
    ],
    [[1], [5]],
  )
  check('梦蛇实际施法对象与真气', [dream?.targetId, mpChange(dream, linger)], [linger, [100, 1]])
  check(
    '梦蛇入队身法按裸属性增益',
    queuedSpeeds(trace, 1).find(([turn]) => turn === 2),
    [2, 166],
  )
  check(
    '梦蛇武术只叠裸属性',
    [enemyHealth(attack?.before), enemyHealth(attack?.after)],
    [[1065], [790]],
  )
  check('梦蛇后两次实际伤害', drawnAmounts(actionFrames(frames, 2, linger, 'attack')), [138, 137])
  const attackFrames = actionFrames(frames, 2, linger, 'attack')
  check('变身后使用本形象的物理特效并跟随受击位置', physicalOverlaySequence(attackFrames), [
    [[100, 101, 9]],
    [[84, 117, 10]],
    [[68, 133, 11]],
    [[94, 98, 9]],
    [[78, 114, 10]],
    [[62, 130, 11]],
  ])
  check(
    '梦蛇双击数字随实际受击锚',
    firstNumberDraws(attackFrames).map(({ number: { right, y } }) => [right, y]),
    [
      [106, 10],
      [100, 10],
    ],
  )
}

export function checkGroupAttack(trace, scenario, frames, inputs, check) {
  const strike = actionByTurn(trace, 1, anu)
  const critical = scenario.seed === 5
  const swing = actionFrames(frames, 1, anu, 'attack')
  check(
    '装备授予永久连击，群攻保留原敌槽',
    [
      status(player(trace.start.state, anu), 'dualAttack'),
      strike?.targetId,
      strike?.targetSide,
      enemyHealth(strike?.before),
      enemyHealth(strike?.after),
    ],
    [32760, null, 'enemy', [540, 540], critical ? [1, 0] : [498, 456]],
  )
  const index = scenario.commands.findIndex(({ targetSide }) => targetSide === 'enemy')
  check(
    '群攻一次确认直接提交',
    inputs.filter(({ commandIndex }) => commandIndex === index).map(({ key }) => key),
    [confirmKey(trace)],
  )
  check(
    '两挥独立暴击抽样',
    randomSamples(trace, 'group-strike-critical').map((value) => Math.floor(value * 6)),
    critical ? [0, 3] : [1, 3],
  )
  const numbers = firstNumberDraws(swing).map(({ number: n }) => [
    n.slot,
    n.value,
    n.right,
    n.y,
    n.tone,
  ])
  check(
    '两次独立命中及当前受击位置',
    numbers,
    critical
      ? [
          [1, 807, 146, 10, 'blue'],
          [0, 404, 76, 15, 'blue'],
          [1, 269, 140, 10, 'blue'],
          [0, 135, 70, 15, 'blue'],
        ]
      : [
          [1, 42, 146, 10, 'blue'],
          [0, 21, 76, 15, 'blue'],
          [1, 42, 140, 10, 'blue'],
          [0, 21, 70, 15, 'blue'],
        ],
  )
  check(
    '每挥三个实际特效帧分别覆盖两敌',
    physicalOverlaySequence(swing),
    [0, 1, 2, 0, 1, 2].map((i) => [
      [70, 130, i],
      [140, 106, i],
    ]),
  )
  const poses = swing.flatMap(({ payload }) => payload.players.filter(({ slot }) => slot === 1))
  check(
    '双挥出剑起点、踏步及归位',
    [
      drawPosition(poses.find(({ frameIndex }) => frameIndex === 7)),
      [
        ...new Map(
          poses
            .filter(({ frameIndex }) => frameIndex === 8)
            .map((pose) => [pose.x, drawPosition(pose)]),
        ).values(),
      ],
      poses.some(({ x, y, frameIndex }) => x === 250 && y === 149 && frameIndex === 9),
      poses.some(({ x, y, frameIndex }) => x === 238 && y === 141 && frameIndex === 9),
      drawPosition(poses.at(-1)),
    ],
    [
      [256, 152],
      [
        [248, 148],
        [236, 140],
      ],
      true,
      true,
      [256, 152],
    ],
  )
  check(
    '两次独立攻击声与武器声',
    cuesDuringFrames(trace, swing).map(({ cue, starts }) => [cue, starts.length]),
    [
      [critical ? 8 : 40, 1],
      [4, 1],
      [40, 1],
      [4, 1],
    ],
  )
}

export function checkTrancePresentation(trace, frames, slot, check) {
  const cast = actionFrames(frames, 1, linger, 'cast')
  const [x, y, rest] = slot === 0 ? [200, 176, 1] : [256, 152, 0]
  const pose = ({ payload }) => {
    const draw = payload.players.find((player) => player.slot === slot)
    return [fighterSpriteId(draw?.appearance), draw?.frameIndex, draw?.x, draw?.y, draw?.colorShift]
  }
  const firstBlend = cast.findIndex(({ payload }) => payload.appearanceTransition)
  const beforeBlend = cast.slice(0, Math.max(0, firstBlend))
  const changes = beforeBlend.map(pose).filter((draw, index, all) => !same(draw, all[index - 1]))
  check('梦蛇旧形态前移四步，施法姿与六拍闪色依次实绘', changes, [
    [1, rest, x - 4, y - 2, 0],
    [1, rest, x - 7, y - 3, 0],
    [1, rest, x - 9, y - 4, 0],
    [1, rest, x - 10, y - 4, 0],
    ...[0, 2, 4, 6, 8, 10].map((shift) => [1, 5, x - 10, y - 4, shift]),
  ])
  const blends = cast.slice(Math.max(0, firstBlend))
  const steps = blends.map(({ payload }) => payload.appearanceTransition?.step)
  const final = frames.find(
    ({ order }) => order > (blends.at(-1)?.order ?? Number.POSITIVE_INFINITY),
  )
  check(
    '梦蛇由原色末闪错相溶到原站位新施法姿，收招恢复待机姿势',
    [
      steps.length >= 12 &&
        steps[0] <= 4 &&
        steps.at(-1) >= 68 &&
        blends.every(
          ({ payload }, index) =>
            payload.appearanceTransition?.total === 72 &&
            Number.isInteger(steps[index]) &&
            steps[index] >= 1 &&
            steps[index] <= 72 &&
            (index === 0 || steps[index] >= steps[index - 1]),
        ),
      [...new Set(blends.map((frame) => JSON.stringify(pose(frame))))].map(JSON.parse),
      final ? pose(final) : null,
    ],
    [true, [[5, 5, x, y, 0]], [5, rest, x, y, 0]],
  )
  if (trace.engine === 'reforge') {
    const sources = blends.map(({ payload }) => payload.appearanceTransition?.source)
    check(
      'Reforge 溶解源保留旧形态末闪的坐标、姿势和色值',
      [...new Set(sources.map((source) => JSON.stringify(source ?? null)))].map(JSON.parse),
      [
        {
          slot,
          x: x - 10,
          y: y - 4,
          frameIndex: 5,
          colorShift: 10,
          appearance: 'player-fighter-1',
        },
      ],
    )
  }
  const first = cast[0]
  const firstCast = beforeBlend.find((frame) => pose(frame)[1] === 5)
  const firstFade = blends[0]
  const sounds = cuesDuringFrames(trace, cast)
  const timing = [
    firstCast?.atMs - first?.atMs,
    firstFade?.atMs - first?.atMs,
    final?.atMs - firstFade?.atMs,
    sounds[0]?.starts[0] - firstCast?.atMs,
  ]
  const windows = [
    [190, 290],
    [895, 1045],
    [1050, 1250],
    [-35, 65],
  ]
  check(
    '梦蛇各边界节拍和唯一实际施法音',
    [
      sounds.map(({ cue, starts }) => [cue, starts.length]),
      timing.map((ms, index) => ms >= windows[index][0] && ms <= windows[index][1]),
    ],
    [[[10, 1]], [true, true, true, true]],
  )
}
