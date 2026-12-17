import { isDeepStrictEqual as same } from 'node:util'
import { firstNumberDraws, playerPose } from './battle-rendered-frames.mjs'
import {
  actionByTurn,
  actionFrames,
  appearances,
  cuesDuringFrames,
  enemyHealth,
  fighterSpriteId,
  foe,
  hero,
  hpAndStatuses,
  itemAction,
  linger,
  mpChange,
  physicalOverlaySequence,
  player,
  queuedSpeeds,
  randomSamples,
  spellAction,
  statusAfterRounds,
} from './battle-status-observations.mjs'

export function checkPuppet(trace, id, frames, check) {
  check('自然倒地后才用傀儡虫', hpAndStatuses(itemAction(trace, '152', 2), hero, ['puppet']), [
    [0, 0],
    [0, 9],
  ])
  check(
    '倒地后不提交指令，不再抽入队身法',
    [
      trace.commands.filter(({ actorId }) => actorId === hero).map(({ turn }) => turn),
      queuedSpeeds(trace, 0).map(([turn]) => turn),
    ],
    [[1], [1]],
  )
  const counter = actionByTurn(trace, 2, hero)
  if (id === 'puppet-all-dead') {
    check(
      '最后活人倒下，倒地傀儡不补刀',
      [
        counter?.kind ?? null,
        trace.actions.at(-1).after.players.map(({ hp }) => hp),
        enemyHealth(trace.actions.at(-1).after),
      ],
      [null, [0, 0], [30]],
    )
    return
  }
  check(
    '傀儡队尾实际普攻',
    [
      counter?.kind,
      enemyHealth(counter?.before),
      enemyHealth(counter?.after),
      trace.actions.filter(({ turn }) => turn === 2).at(-1)?.actorId,
    ],
    ['attack', [30], [28], hero],
  )
  check(
    '倒地傀儡保留武器声',
    cuesDuringFrames(trace, actionFrames(frames, 2, hero, 'attack')).map(({ cue, starts }) => [
      cue,
      starts.length,
    ]),
    [[1, 1]],
  )
  check('还魂香恢复15 HP并清除傀儡', hpAndStatuses(itemAction(trace, '95', 3), hero, ['puppet']), [
    [0, 8],
    [15, 0],
  ])
}

export function checkTranceRevival(trace, frames, check) {
  const dream = spellAction(trace, '295')
  const death = actionByTurn(trace, 1, foe)
  const revive = itemAction(trace, '95', 2)
  check(
    '梦蛇施法后自然阵亡，还魂香保留装备连击',
    [
      [dream?.targetId, mpChange(dream, linger)],
      [death?.targetId, hpAndStatuses(death, linger, ['dualAttack'])],
      [revive?.targetId, hpAndStatuses(revive, linger, ['dualAttack'])],
      Boolean(dream && death && revive && dream.order < death.order && death.order < revive.order),
    ],
    [
      [linger, [100, 1]],
      [
        linger,
        [
          [30, 32760],
          [0, 32760],
        ],
      ],
      [
        linger,
        [
          [0, 32760],
          [24, 32760],
        ],
      ],
      true,
    ],
  )
  const fallen = frames
    .filter(({ payload }) => payload.turn === 1)
    .map((frame) => playerPose(frame, 0))
    .find((draw) => draw?.frameIndex === 2)
  const healed = firstNumberDraws(frames).find(
    ({ number }) => number.side === 'player' && number.slot === 0 && number.value === 24,
  )
  const standing = healed && playerPose(healed.frame, 0)
  check(
    '阵亡与复活首帧仍用梦蛇，黄字随复活出现',
    [
      appearances(
        frames.filter(({ payload }) => payload.turn === 1 && payload.selecting),
        0,
      ),
      [fighterSpriteId(fallen?.appearance), fallen?.frameIndex],
      [fighterSpriteId(standing?.appearance), standing?.frameIndex, healed?.number.tone],
    ],
    [[1], [5, 2], [5, 1, 'yellow']],
  )
  check(
    '复活当轮无选招、无入队身法抽样，下轮保留梦蛇身法并计算濒死减半',
    [
      trace.commands.filter(({ actorId }) => actorId === linger).map(({ turn }) => turn),
      queuedSpeeds(trace, 0),
      trace.actions.filter(({ turn }) => turn === 2).at(-1)?.actorId,
    ],
    [
      [1, 3],
      [
        [1, 249],
        [3, 163],
      ],
      linger,
    ],
  )
  for (const [turn, before, damage, after] of [
    [2, 1065, [142, 140], 783],
    [3, 783, [142, 137], 504],
  ]) {
    const attack = actionByTurn(trace, turn, linger)
    const swings = actionFrames(frames, turn, linger, 'attack')
    check(
      `第 ${turn} 轮复活后的梦蛇双击、受击数字与实际音画`,
      [
        [attack?.kind, attack?.targetId, enemyHealth(attack?.before), enemyHealth(attack?.after)],
        appearances(swings, 0),
        physicalOverlaySequence(swings).flatMap((drawing) => drawing.map(([, , frame]) => frame)),
        firstNumberDraws(swings).map(({ number }) => [number.value, number.right, number.y]),
        cuesDuringFrames(trace, swings).map(({ cue, starts }) => [cue, starts.length]),
      ],
      [
        ['attack', foe, [before], [after]],
        [5],
        [9, 10, 11, 9, 10, 11],
        [
          [damage[0], 106, 10],
          [damage[1], 100, 10],
        ],
        [
          [38, 1],
          [2, 1],
          [38, 1],
          [2, 1],
        ],
      ],
    )
  }
}

export function checkRevivalPortraits(trace, frames, trance, expires, check) {
  const deathTurn = trance ? 2 : 3
  // The first four points are opaque in PAL UI frames 48/49. The last two
  // are holes and must retain the destination pixel underneath the portrait.
  const opaque = trance ? [2, 11, 3, 0] : [9, 5, 1, 0]
  const levels = [0, 24, 40, 56, 73, 89, 105, 121, 138, 154, 170, 186]
  const source = trace.engine === 'game' ? 'game:blitPortrait' : 'reforge:drawPlayerInfoBox'
  const portraits = frames.flatMap(({ payload }) =>
    payload.portrait
      ? [{ ...payload.portrait, turn: payload.turn, selecting: payload.selecting }]
      : [],
  )
  const byte = (value) => Number.isInteger(value) && value >= 0 && value <= 255
  const pixel = (value) =>
    Array.isArray(value?.rgba) &&
    value.rgba.length === 4 &&
    value.rgba.every(byte) &&
    (trace.engine !== 'game' || byte(value.index))
  const valid = (view) =>
    view?.source === source &&
    view.slot === 0 &&
    view.width === 36 &&
    view.height === 35 &&
    Array.isArray(view.samples) &&
    view.samples.length === 6 &&
    view.samples.every((p) => pixel(p?.before) && pixel(p.after))
  if (!portraits.every(valid)) {
    check('实际选招头像的绘制来源和前后六点采样', false, true)
    return
  }
  const fallen = portraits.find(({ turn }) => turn === deathTurn)
  check(
    '首个倒地选招的实绘头像保持原始明暗档和透明像素',
    [
      [fallen?.source, fallen?.slot, fallen?.hp, fallen?.width, fallen?.height, fallen?.selecting],
      fallen?.samples.map(({ x, y }) => [x, y]),
      fallen?.samples.slice(0, 4).map(({ after }) => after.rgba),
      fallen?.samples.slice(4).map(({ before, after }) => same(before, after)),
      ...(trace.engine === 'game'
        ? [fallen?.samples.slice(0, 4).map(({ after }) => after.index)]
        : []),
    ],
    [
      [source, 0, 0, 36, 35, true],
      [
        [12, 14],
        [20, 14],
        [24, 14],
        [16, 8],
        [0, 0],
        [33, 18],
      ],
      opaque.map((index) => [levels[index], levels[index], levels[index], 255]),
      [true, true],
      ...(trace.engine === 'game' ? [opaque] : []),
    ],
  )
  if (!expires) {
    const firstLiving = portraits.find(({ turn, hp }) => turn > deathTurn && hp > 0)
    const rgb = trance
      ? [
          [60, 40, 24],
          [219, 170, 150],
          [56, 56, 56],
          [20, 12, 8],
        ]
      : [
          [203, 146, 121],
          [174, 101, 77],
          [113, 52, 32],
          [0, 0, 0],
        ]
    check(
      '复活后的实际选招头像恢复原色',
      [
        [firstLiving?.turn, firstLiving?.hp, firstLiving?.selecting],
        firstLiving?.samples.slice(0, 4).map(({ after }) => after.rgba),
      ],
      [[trance ? 3 : 5, trance ? 24 : 18, true], rgb.map((color) => [...color, 255])],
    )
  }
}

export function checkBuffedPuppet(trace, expires, frames, check) {
  const tracked = ['bravery', 'dualAttack', 'puppet']
  const bravery = spellAction(trace, '311')
  const dual = spellAction(trace, '390')
  const death = actionByTurn(trace, 2, foe)
  const hp = expires ? 86 : 87
  check(
    '两种临时增益来自实际施法，敌人命中后才用傀儡虫',
    [
      [bravery?.targetId, mpChange(bravery, hero), hpAndStatuses(bravery, hero, tracked)],
      [dual?.targetId, mpChange(dual, hero), hpAndStatuses(dual, hero, tracked)],
      [death?.targetId, hpAndStatuses(death, hero, tracked)],
      hpAndStatuses(itemAction(trace, '152', 3), hero, tracked),
    ],
    [
      [
        hero,
        [100, 87],
        [
          [180, 0, 0, 0],
          [180, 7, 0, 0],
        ],
      ],
      [
        hero,
        [87, 65],
        [
          [hp, 6, 0, 0],
          [hp, 6, 5, 0],
        ],
      ],
      [
        hero,
        [
          [hp, 6, 5, 0],
          [0, 6, 5, 0],
        ],
      ],
      [
        [0, 5, 4, 0],
        [0, 5, 4, 9],
      ],
    ],
  )
  const selected = expires ? [1, 2] : [1, 2, 5]
  check(
    '逍遥在倒地和复活当轮均无手选指令或队列身法抽样',
    [
      trace.commands.filter(({ actorId }) => actorId === hero).map(({ turn }) => turn),
      queuedSpeeds(trace, 0).map(([turn]) => turn),
    ],
    [selected, selected],
  )
  const strikes = expires
    ? [[13, 12], [13, 13], [16, 15], [13, 13], [16], [4], [4], [4], [4]]
    : [[12, 16], [4]]
  let remaining = 900
  for (const [index, hits] of strikes.entries()) {
    const turn = index + 3
    const after = remaining - hits.reduce((sum, damage) => sum + damage, 0)
    const attack = actionByTurn(trace, turn, hero)
    const swings = actionFrames(frames, turn, hero, 'attack')
    const revived = !expires && turn === 4
    check(
      `第 ${turn} 轮队尾普攻、实际掉血与武器声`,
      [
        [attack?.kind, attack?.targetId, enemyHealth(attack?.before), enemyHealth(attack?.after)],
        trace.actions.filter(({ turn: round }) => round === turn).at(-1)?.actorId,
        firstNumberDraws(swings).map(({ number }) => [number.value, number.right, number.y]),
        cuesDuringFrames(trace, swings).map(({ cue, starts }) => [cue, starts.length]),
      ],
      [
        ['attack', foe, [remaining], [after]],
        hero,
        hits.map((damage, hit) => [damage, hit === 0 ? 106 : 100, 10]),
        revived
          ? [
              [37, 1],
              [1, 1],
            ]
          : hits.map(() => [1, 1]),
      ],
    )
    remaining = after
  }
  const crit = randomSamples(trace, 'strike-critical')
    .slice(0, 2)
    .map((value) => Math.floor(value * 6))
  const bonus = randomSamples(trace, 'strike-hero-critical')
    .slice(0, 2)
    .map((value) => Math.floor(value * 12))
  check(
    '首轮两击避开随机暴击与逍遥倍击，验证勇气强制暴击',
    [crit, bonus],
    expires
      ? [
          [4, 5],
          [1, 7],
        ]
      : [
          [2, 1],
          [6, 2],
        ],
  )
  if (expires) {
    check(
      '双动、勇气、傀儡依次到期，第十二轮仍倒地且没有逍遥攻击',
      [
        tracked.map((key) => statusAfterRounds(trace, hero, key)),
        actionByTurn(trace, 12, hero)?.kind ?? null,
        actionFrames(frames, 12, hero, 'attack').length,
        player(trace.actions.at(-1)?.before, hero)?.hp,
      ],
      [
        [
          [6, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0],
          [0, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0],
        ],
        null,
        0,
        0,
      ],
    )
  } else {
    const revive = itemAction(trace, '95', 4)
    check(
      '还魂香当场清除三个临时状态并恢复 18 HP',
      [
        revive?.targetId,
        hpAndStatuses(revive, hero, tracked),
        player(trace.actions.at(-1)?.before, hero)?.hp,
      ],
      [
        hero,
        [
          [0, 4, 3, 8],
          [18, 0, 0, 0],
        ],
        18,
      ],
    )
  }
}
