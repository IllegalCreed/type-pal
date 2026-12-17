import { firstNumberDraws } from './battle-rendered-frames.mjs'
import {
  actionByTurn,
  actionFrames,
  anu,
  cuesDuringFrames,
  drawnAmounts,
  enemyHealth,
  foe,
  hero,
  hpAndStatuses,
  itemAction,
  linger,
  mpChange,
  randomSamples,
  spellAction,
  status,
  statusAfterRounds,
} from './battle-status-observations.mjs'

export function checkConfusion(trace, scenario, frames, check) {
  if (scenario.id === 'confusion-resisted') {
    const use = itemAction(trace, '128', 1)
    check(
      '灯笼抵抗紫罂粟',
      [
        enemyHealth(use?.before),
        enemyHealth(use?.after),
        status(use?.after.enemies[0], 'confused'),
        randomSamples(trace, 'status-resistance').map((value) => Math.floor(value * 10)),
      ],
      [[30], [30], 0, [2]],
    )
    return
  }
  if (scenario.id === 'enemy-ghost-curse') {
    const magic = spellAction(trace, '305')
    check(
      '鬼降实际命中与首轮计数',
      [
        magic?.targetId,
        hpAndStatuses(magic, hero, ['confused']),
        statusAfterRounds(trace, hero, 'confused'),
      ],
      [
        hero,
        [
          [800, 0],
          [799, 3],
        ],
        [2],
      ],
    )
    check(
      '鬼降后队友实际被误击',
      [
        actionByTurn(trace, 2, hero)?.kind,
        actionByTurn(trace, 2, hero)?.targetId,
        hpAndStatuses(actionByTurn(trace, 2, hero), anu, []),
      ],
      ['attack-mate', anu, [[800], [799]]],
    )
    return
  }
  if (scenario.id === 'confused-party-and-cleanse') {
    const misfire = actionByTurn(trace, 1, hero)
    check(
      '已排队的防御被混乱改为打友',
      [
        misfire?.kind,
        misfire?.targetId,
        hpAndStatuses(itemAction(trace, '128', 1), hero, ['confused']),
        hpAndStatuses(misfire, anu, []),
      ],
      [
        'attack-mate',
        anu,
        [
          [150, 0],
          [149, 3],
        ],
        [[150], [149]],
      ],
    )
    check(
      '解混后同回合自动恢复攻击敌方',
      [
        hpAndStatuses(itemAction(trace, '65', 2), hero, ['confused']),
        actionByTurn(trace, 2, hero)?.targetId,
      ],
      [
        [
          [149, 2],
          [149, 0],
        ],
        foe,
      ],
    )
    check(
      '混乱实抽目标',
      randomSamples(trace, 'player-confusion-target').map((value) => Math.floor(value * 1000)),
      [875],
    )
    const mate = actionFrames(frames, 1, hero, 'attack-mate')
    const draws = firstNumberDraws(frames).filter(
      ({ frame, number }) =>
        frame.payload.animation?.kind === 'attack-mate' &&
        frame.payload.animation.actorId === hero &&
        frame.payload.turn === 1 &&
        number.side === 'player' &&
        number.slot === 2,
    )
    const at = (frame) => frame?.atMs ?? NaN
    const struck = mate.find(
      ({ payload }) =>
        payload.players.some(({ slot, frameIndex }) => slot === 0 && frameIndex === 9) &&
        payload.players.some(({ slot, x }) => slot === 2 && x === 258),
    )
    const flashed = mate.find(({ payload }) =>
      payload.players.some(({ slot, colorShift }) => slot === 2 && colorShift === 6),
    )
    const [{ request, starts, cue }] = cuesDuringFrames(trace, mate)
      .filter(({ cue: sound }) => sound === 1)
      .concat([{ request: NaN, starts: [], cue: null }])
    check(
      '混乱打友挥击同时击退并响兵器',
      [
        cue,
        starts.length,
        Math.abs(request - at(struck)) <= 45,
        Math.abs(starts[0] - at(struck)) <= 85,
      ],
      [1, 1, true, true],
    )
    const numbers = draws.map(({ number: n }) => [n.slot, n.value, n.right, n.y, n.tone])
    check('受击位置首次画蓝字', numbers, [[2, 1, 264, 65, 'blue']])
    const drawn = draws[0]?.frame
    const recovered = mate.find(
      (frame) =>
        frame.order > (drawn?.order ?? Infinity) &&
        frame.payload.players.some(({ slot, x, y }) => slot === 2 && x === 270 && y === 146),
    )
    check(
      '击退、闪色、出字、复位的画帧顺序',
      [
        at(flashed) > at(struck),
        at(drawn) > at(flashed),
        at(recovered) - at(drawn) >= 110 && at(recovered) - at(drawn) <= 210,
      ],
      [true, true, true],
    )
    return
  }
  const hit = itemAction(trace, '128', 1),
    confused = actionByTurn(trace, 1, foe)
  const self = scenario.id === 'confused-enemy-draws-self'
  check(
    '蜜蜂受混乱并逐轮衰减',
    [
      enemyHealth(hit?.after),
      status(hit?.after.enemies[0], 'confused'),
      (trace.rounds ?? []).map(({ after }) => status(after.enemies[0], 'confused')),
    ],
    [[29, 32], 3, [2]],
  )
  check(
    '混乱抽到自己则跳过，抽到同伴则击中正确原槽',
    [
      confused?.kind,
      confused?.targetId,
      enemyHealth(confused?.after),
      randomSamples(trace, 'enemy-confusion-target').map((value) => Math.floor(value * 2)),
    ],
    self ? ['pass', null, [29, 32], [0]] : ['attack-mate', 'foe-1', [29, 0], [1]],
  )
  if (!self)
    check(
      '敌方误击实际伤害',
      firstNumberDraws(frames)
        .filter(
          ({ frame, number }) =>
            frame.payload.animation?.kind === 'attack-mate' &&
            frame.payload.animation.actorId === foe &&
            frame.payload.turn === 1 &&
            number.side === 'enemy' &&
            number.slot === 1,
        )
        .map(({ number }) => number.value),
      [48],
    )
}

export function checkAttackStatusEffect(trace, id, frames, check) {
  const hit = actionByTurn(trace, 1, foe),
    spider = id.startsWith('spider-')
  const resist = id.endsWith('-resisted')
  const key = spider ? 'sleep' : 'silence'
  check(
    '原物攻实际血量、附带状态与抗性抽样',
    [
      hpAndStatuses(hit, linger, [key]),
      randomSamples(trace, 'enemy-equivalent-poison-resist').map(
        (value) => 1 + Math.floor(value * 100),
      ),
    ],
    [
      [
        [220, 0],
        [spider && !resist ? 218 : 219, resist ? 0 : 3],
      ],
      [spider ? 28 : resist ? 27 : 56],
    ],
  )
  if (resist) check('实际使用大蒜作抗性对照', itemAction(trace, '84', 1)?.targetId, linger)
  if (spider) {
    check(
      '附带减 HP 保留一次原物理飘字',
      firstNumberDraws(actionFrames(frames, 1, foe, 'attack')).map(({ number: n }) => [
        n.slot,
        n.value,
        n.right,
        n.y,
        n.tone,
      ]),
      [[0, 1, 246, 95, 'blue']],
    )
    check(
      '睡眠时跳过行动，计数结束才可选招',
      [
        trace.actions
          .filter(({ actorId, kind }) => actorId === linger && kind === 'pass')
          .map(({ turn }) => turn),
        statusAfterRounds(trace, linger, 'sleep'),
      ],
      resist
        ? [[], [0]]
        : [
            [2, 3],
            [2, 1, 0],
          ],
    )
    return
  }
  const cast = actionByTurn(trace, 1, linger)
  const kind =
    id === 'queued-offense-silenced'
      ? 'attack'
      : id === 'queued-support-silenced'
        ? 'defend'
        : 'cast'
  check(
    '已排队仙术在执行时根据封咒降级或施放',
    [cast?.kind, cast?.skillId ?? null, mpChange(cast, linger)],
    [kind, kind === 'cast' ? '312' : null, kind === 'cast' ? [100, 95] : [100, 100]],
  )
  if (id === 'queued-spell-cleansed')
    check('同回合灵心符解除封咒', hpAndStatuses(itemAction(trace, '65', 1), linger, ['silence']), [
      [219, 3],
      [219, 0],
    ])
}

export function checkOverlappingStatuses(trace, id, frames, inputs, menu, check) {
  if (id === 'enemy-sleep-reapply') {
    const first = itemAction(trace, '135', 1),
      second = itemAction(trace, '127', 1)
    check(
      '敌方再施短睡眠覆盖原计数',
      [
        first?.after.enemies[0].hp,
        status(first?.after.enemies[0], 'sleep'),
        second?.after.enemies[0].hp,
        status(second?.after.enemies[0], 'sleep'),
        (trace.rounds ?? []).map(({ after }) => status(after.enemies[0], 'sleep')),
        trace.actions
          .filter(({ actorId, kind }) => actorId === foe && kind === 'pass')
          .map(({ turn }) => turn),
      ],
      [329, 5, 328, 3, [2, 1, 0], [1, 2, 3]],
    )
    return
  }
  const tracked = ['sleep', 'silence', 'dualAttack']
  check(
    '同轮叠加与重施短睡眠，装备连击保持',
    [
      hpAndStatuses(itemAction(trace, '127', 1), linger, tracked),
      hpAndStatuses(itemAction(trace, '127', 2), linger, tracked),
      hpAndStatuses(itemAction(trace, '255', 2), linger, tracked),
    ],
    [
      [
        [220, 0, 3, 32760],
        [219, 3, 3, 32760],
      ],
      [
        [218, 2, 2, 32760],
        [217, 2, 2, 32760],
      ],
      [
        [217, 2, 2, 32760],
        [208, 0, 2, 32760],
      ],
    ],
  )
  check(
    '选择性解除后当轮恢复装备两击',
    [
      actionByTurn(trace, 1, linger)?.kind,
      actionByTurn(trace, 2, linger)?.kind,
      drawnAmounts(actionFrames(frames, 2, linger, 'attack')),
      mpChange(actionByTurn(trace, 2, linger), linger),
    ],
    ['pass', 'attack', [2, 1], [100, 100]],
  )
  check(
    '封咒禁用菜单，实际左键不会进入仙术',
    [menu, inputs.filter(({ commandIndex }) => commandIndex === 5).map(({ key }) => key)],
    [
      {
        turn: 3,
        actorId: linger,
        before: 0,
        after: 0,
        phase: trace.engine === 'game' ? 'main' : 'menu',
      },
      ['ArrowLeft', 'KeyD'],
    ],
  )
  check(
    '封咒自然到期后同一角色可施法',
    [
      statusAfterRounds(trace, linger, 'silence'),
      actionByTurn(trace, 4, linger)?.skillId,
      mpChange(actionByTurn(trace, 4, linger), linger),
    ],
    [[2, 1, 0, 0], '312', [100, 95]],
  )
}
