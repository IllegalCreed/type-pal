import { NIGHT_CASES, NIGHT_START } from '../night-exit-route.mjs'
import { SUZHOU_ROUTE, SUZHOU_START } from '../suzhou-arrival-route.mjs'
import { departurePharmacyRoute } from './pharmacy.mjs'
import { cityBranches } from './suzhou-city.mjs'
import { suzhouBranches } from './suzhou-market.mjs'

const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }

export function sideLeg(id, scene, start, holds, to, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: holds.map(([direction, steps]) => [keys[direction], steps]),
    completion: { scene: to, position, mode },
  }
}

const island = 's014'
const sailorStart = { scene: island, position: [74, 27], facing: 'down' }
const sailorApproach = sideLeg('approach-zhang-si', island, [74, 27], [['D', 2]], island, [74, 29])
const afterWine = { scene: 's003', position: [137, 72], facing: 'left' }

function local(id, scene, start, holds, position) {
  return sideLeg(id, scene, start, holds, scene, position)
}

async function firstVillage({ follow, face, interact }) {
  await follow('005', 'kitchen-entry')
  await follow('005', 'aunt')
  await face('ArrowUp', 'up')
  await interact('buy-shrimp-errand', 19, [
    '船家们问看看',
    '得到五十文钱',
    '还好',
    '你在嘀咕什么',
    '我马上就去',
    '要新鲜的才买',
  ])
  await follow('005', 'kitchen-exit')
  await follow('005', 'inn-exit')
}

const dingEntry = sideLeg(
  'enter-ding-house',
  's004',
  [95, 17],
  [
    ['D', 20],
    ['R', 16],
    ['D', 15],
    ['R', 24],
    ['D', 1],
    ['R', 9],
    ['D', 4],
    ['R', 6],
    ['U', 1],
  ],
  's008',
  [52, 11],
)
const reachXianglan = local(
  'reach-ding-xianglan',
  's008',
  [52, 11],
  [
    ['R', 1],
    ['U', 19],
    ['R', 4],
    ['U', 6],
    ['R', 3],
    ['U', 1],
  ],
  [60, -15],
)
const dingExitApproach = local(
  'reach-ding-house-exit',
  's008',
  [60, -15],
  [
    ['D', 1],
    ['L', 5],
    ['D', 24],
    ['L', 2],
    ['D', 1],
  ],
  [53, 11],
)
const leaveDing = sideLeg('leave-ding-house', 's008', [53, 11], [['D', 1]], 's004', [151, 58])

const miaoNightPages = [
  '求得灵药了吧',
  '什么灵药',
  '现在是什么时辰了',
  '三更天了',
  '是时候了',
  '不必等我们了',
  '三位要上哪去呀',
  '可以活久一点',
  '哈～',
  '一定不是去干啥好事',
  '客人的闲事少管',
]

const diagnoseAuntPages = [
  '病倒了你知不知道',
  '她还好好的啊',
  '只是她一直瞒着你',
  '你一定要医好她',
  '没指望了',
  '大夫你一定要救我婶婶',
  '抓药吧',
]

async function leaveInnAtNight({ walk, press, control, speak }) {
  for (const leg of NIGHT_CASES.story.route.slice(0, 6)) {
    await walk(leg)
    if (leg.id === 'approach-secret-passage') {
      await press('Enter', 'open the genuine secret-passage cover')
      await control()
    }
    if (leg.id === 'meet-miao-leader') await speak('miao-night-departure', 59, miaoNightPages)
  }
}

export const sideStories = {
  ...suzhouBranches(sideLeg),
  ...cityBranches(sideLeg),
  '005-shoes': {
    preceding: '004',
    scenes: ['s001', 's003', 's004'],
    patrolMap: 'projects/pal/content/maps/map-001.json',
    patrolSprites: [32],
    start: afterWine,
    fresh: local('boot-reward-fresh-control', 's004', [137, 44], [['U', 1]], [137, 43]),
    async play(api) {
      const { walk, face, waitForActor, waitForActors, speak, interact, countItem, expectGain } =
        api
      await firstVillage(api)
      const previous = await countItem('237')
      await walk(
        local(
          'first-meeting-with-xiulan',
          's004',
          [95, 17],
          [
            ['D', 18],
            ['R', 12],
            ['D', 1],
          ],
          [107, 36],
        ),
      )
      await waitForActor(84, [106, 36])
      await face('ArrowLeft', 'left')
      // Turning and speaking consume separate inputs. In both recordings
      // Xiulan took her first southbound step before accepting the greeting.
      await interact(
        'xiulan-promises-a-gift',
        84,
        ['今天怎么起的这么早啊', '帮丁伯伯挑水浇菜', '弄给谁吃的', '你等会再来找我拿'],
        [[106, 36.25], 'down'],
      )
      await expectGain('237', previous, 0)
      if (!api.recording) {
        await interact(
          'xiulan-replies-before-invitation',
          84,
          ['李大哥．．早'],
          [[106, 36.75], 'down'],
        )
        await expectGain('237', previous, 0)
      }
      await walk(
        local(
          'follow-village-road-to-xianglan',
          's004',
          [107, 36],
          [
            ['D', 16],
            ['R', 13],
            ['D', 1],
            ['R', 17],
            ['D', 3],
          ],
          [137, 56],
        ),
        // The road crosses e76's southbound patrol at [122,53]. Let him
        // clear the two-cell touch range, including on a slower capture
        // where he may already be on the return path along row 68.
        { meet: [76, ([col, row]) => (col === 122 && row >= 56) || row >= 68] },
      )
      await walk(
        local(
          'wait-outside-xianglan-touch-range',
          's004',
          [137, 56],
          [
            ['D', 3],
            ['R', 2],
          ],
          [139, 59],
        ),
        { meet: [83, ([col, row]) => col === 142 && row >= 52 && row <= 58.5, 'down'] },
      )
      // Xiulan's route phase must match while Xianglan briefly pauses next to the lane.
      await waitForActors(
        [
          [
            83,
            ([col, row]) => {
              if (col !== 142 || row > 59)
                throw new Error('Xianglan has passed the invitation point')
              return row === 59
            },
            'down',
          ],
          [84, ([col, row]) => col >= 106 && col < 128 && row === 40, 'right'],
        ],
        8000,
      )
      await walk(
        sideLeg(
          'approach-xianglan-as-she-pauses',
          's004',
          [139, 59],
          [['R', 1]],
          's004',
          [140, 59],
          'dialogue',
        ),
      )
      await speak('xianglan-invitation', 83, ['尝尝我的手艺', '嘴巴直甜到现在呢'])
      await walk(
        local(
          'meet-xiulan-on-her-way-home',
          's004',
          [140, 59],
          [
            ['U', 15],
            ['L', 3],
          ],
          [137, 44],
        ),
      )
      await face('ArrowLeft', 'left')
      await interact('xiulan-gives-boots', 84, ['你的脚', '谢谢'], [[136, 44], 'right'])
      await expectGain('237', previous, 1)
      await interact(
        'xiulan-repeats-after-giving-boots',
        84,
        ['我替你缝制布靴的事'],
        [[136, 44.75], 'down'],
      )
      await expectGain('237', previous, 1)
    },
  },
  '005-shoes-revisit': {
    preceding: '005-shoes',
    scenes: ['s004'],
    patrolMap: 'projects/pal/content/maps/map-001.json',
    patrolSprites: [32, 35, 4],
    start: { scene: 's004', position: [137, 44], facing: 'left' },
    fresh: local('revisit-fresh-control', 's004', [149, 60], [['U', 1]], [149, 59]),
    async play({ walk, interact, expectGain }) {
      await expectGain('237', 1, 0)
      await walk(
        local(
          'return-to-xianglan-village-lane',
          's004',
          [137, 44],
          [
            ['R', 7],
            ['D', 13],
            ['R', 4],
            ['D', 3],
            ['R', 1],
          ],
          [149, 60],
        ),
      )
      await interact('xianglan-notices-missing-sack', 83, ['麻布袋怎么少了一个'], [[151, 60], 'up'])
      await expectGain('237', 1, 0)
      // The two identical reminders belong to different passes. Wait for
      // the next northbound step, then the return from the west.
      await interact('xianglan-reminds-about-invitation', 83, ['一定要来喔'], [[151, 59.75], 'up'])
      await interact(
        'xianglan-repeats-the-invitation-reminder',
        83,
        ['一定要来喔'],
        [[151, 60], 'right'],
      )
      await expectGain('237', 1, 0)
    },
  },
  '005-fence-day': {
    preceding: '005',
    scenes: ['s004'],
    start: { scene: 's004', position: [140, 31], facing: 'down' },
    fresh: local('fresh-move-away-from-the-carpenter', 's004', [102, 79], [['R', 1]], [103, 79]),
    async play({ walk, interact, blockFence, waitForActor }) {
      await walk(
        local(
          'follow-the-village-fence',
          's004',
          [140, 31],
          [
            ['D', 48],
            ['L', 37],
          ],
          [103, 79],
        ),
      )
      await walk(local('last-open-step-left', 's004', [103, 79], [['L', 1]], [102, 79]))
      await blockFence('westward-step-is-blocked-before-speaking')
      // Observe the preceding pose so the interaction uses a fresh frame 4.
      await waitForActor(112, [101, 79], 'down', 5)
      await interact(
        'speak-to-lin-repairing-the-fence',
        112,
        [
          '啊～逍遥，你来的正好\n过来帮帮我吧．．',
          '喔．．林师父，对不起啦\n我家里头还有事，帮不了您了',
        ],
        [[101, 79], 'down', 4],
      )
      await blockFence('westward-step-is-blocked-after-speaking')
    },
  },
  '005-blacksmith': {
    preceding: '004',
    scenes: ['s001', 's003', 's004', 's005', 's012'],
    shopId: 2,
    start: afterWine,
    fresh: local('fresh-step-away-from-zeng', 's012', [63, 10], [['D', 1]], [63, 11]),
    async play(api) {
      const { follow, face, interact, walk, waitHidden, shop } = api
      await firstVillage(api)
      await follow('005', 'dock-entry')
      await walk(
        local(
          'walk-the-market-lane-to-the-smith',
          's005',
          [111, 95],
          [
            ['U', 37],
            ['L', 13],
          ],
          [98, 58],
        ),
      )
      await face('ArrowUp', 'up')
      await interact('open-the-smith-door', 137, [])
      await waitHidden(137)
      await waitHidden(138)
      await walk(sideLeg('enter-zeng-smithy', 's005', [98, 58], [['U', 1]], 's012', [59, 16]))
      await walk(
        local(
          'approach-zeng',
          's012',
          [59, 16],
          [
            ['U', 5],
            ['R', 4],
            ['U', 1],
          ],
          [63, 10],
        ),
      )
      await shop('talk-to-zeng-and-open-buy-list', 197, ['要买什么就自个儿挑吧．．'])
    },
  },
  '005-huangfu': {
    preceding: '004',
    scenes: ['s001', 's003', 's004', 's005', 's009'],
    start: afterWine,
    fresh: local('huangfu-fresh-control', 's009', [82, 49], [['D', 1]], [82, 50]),
    async play(api) {
      const { follow, walk, tellHuangfu } = api
      await firstVillage(api)
      await follow('005', 'dock-entry')
      await walk(
        sideLeg(
          'enter-huangfu-house',
          's005',
          [111, 95],
          [
            ['R', 2],
            ['U', 2],
            ['R', 12],
            ['U', 7],
          ],
          's009',
          [94, 56],
        ),
      )
      await walk(
        local(
          'approach-huangfu',
          's009',
          [94, 56],
          [
            ['L', 12],
            ['U', 7],
          ],
          [82, 49],
        ),
      )
      await tellHuangfu()
    },
  },
  '006-doctor': {
    preceding: '005',
    scenes: ['s002', 's003', 's004', 's010'],
    start: { scene: 's004', position: [140, 31], facing: 'down' },
    fresh: local('ganoderma-fresh-control', 's010', [115, 66], [['D', 1]], [115, 67]),
    async play({ follow, walk, speak, press, waitHidden, interact, shop, countItem, expectGain }) {
      await follow('006', 's004/e94')
      await follow('006', 's003/e49')
      await follow('006', 's002/e35')
      await speak('aunt-diagnosis', 35, diagnoseAuntPages)
      await walk(
        sideLeg(
          'leave-aunt-for-the-pharmacy',
          's002',
          [88, 3],
          [
            ['D', 6],
            ['L', 1],
            ['D', 2],
          ],
          's003',
          [132, 51],
        ),
      )
      await follow('006', 'miao-leader-approach')
      await walk(
        sideLeg(
          'leave-through-the-inn-front',
          's003',
          [134, 72],
          [
            ['R', 2],
            ['D', 2],
          ],
          's004',
          [95, 17],
        ),
      )
      await walk(
        local(
          'reach-the-pharmacy-door',
          's004',
          [95, 17],
          [
            ['R', 15],
            ['D', 1],
            ['R', 9],
            ['D', 6],
            ['R', 13],
            ['D', 17],
            ['R', 6],
            ['D', 18],
            ['L', 1],
          ],
          [137, 59],
        ),
      )
      await press('Enter', 'open the two-part pharmacy door')
      await waitHidden(103)
      await waitHidden(104)
      await walk(sideLeg('enter-pharmacy', 's004', [137, 59], [['L', 1]], 's010', [127, 65]))
      await walk(
        local(
          'approach-doctor-hong',
          's010',
          [127, 65],
          [
            ['D', 1],
            ['L', 1],
            ['D', 1],
            ['L', 11],
            ['U', 1],
          ],
          [115, 66],
        ),
      )
      const previous = await countItem('107')
      await interact('doctor-gives-ganoderma', 191, ['娘的病，恕我爱莫能助'])
      await expectGain('107', previous, 1)
      await shop('doctor-offers-medicine-shop', 191, ['还想要抓那些药方'])
      await expectGain('107', previous, 1)
    },
  },
  '007-sailor': {
    preceding: '006',
    scenes: [island],
    start: sailorStart,
    fresh: sideLeg('read-back-control', island, [74, 29], [['U', 1]], island, [74, 28]),
    async play({ walk, interact, countItem, expectGain }) {
      const previous = await countItem('100')
      await walk(sailorApproach)
      await interact('island-encouragement', 201, ['找到菩萨娘娘了吗'])
      await expectGain('100', previous, 0)
      await interact('island-medicine', 201, ['药，你带着或许用的上'])
      await expectGain('100', previous, 1)
      await interact('island-follow-up', 201, ['村里那些三姑六婆捏造出来的', '我绝不放弃'])
      await expectGain('100', previous, 1)
    },
  },
  '014-doctor': {
    preceding: '013',
    scenes: ['s001', 's003', 's004', 's008'],
    start: { ...NIGHT_START, facing: 'down' },
    fresh: local('ding-house-fresh-control', 's008', [57, -17], [['U', 1]], [57, -18]),
    async play(api) {
      const { walk, interact, waitForActor, waitForActors, knock } = api
      await leaveInnAtNight(api)
      await walk(dingEntry)
      await walk(reachXianglan)
      // Observe a whole ordinary patrol before opening the request dialogue.
      await waitForActor(177, [56, -17], 'right')
      await waitForActors([[177, [56, -16], 'down']], 12_000)
      await waitForActor(177, [56, -17], 'right')
      await interact('xianglan-asks-for-a-doctor', 176, ['帮我们把洪大夫请过来'])
      await walk(dingExitApproach)
      await walk(leaveDing, { meet: [177, [56, -17], 'right'] })
      await walk(
        local(
          'reach-the-closed-pharmacy',
          's004',
          [151, 58],
          [
            ['D', 2],
            ['L', 14],
          ],
          [137, 60],
        ),
      )
      await knock()
      await walk(
        local(
          'visit-xiulan-after-treatment',
          's008',
          [58, -16],
          [
            ['U', 1],
            ['L', 1],
          ],
          [57, -17],
        ),
      )
      await interact('xiulan-after-treatment', 177, [
        '你留下来陪我们好不好',
        '山神庙走一趟',
        '很可怕呢',
        '你也信',
        '他要教我剑法',
        '讲的话你也当真',
      ])
    },
  },
  '014-night-market': {
    preceding: '013',
    scenes: ['s001', 's003', 's004', 's005'],
    start: { ...NIGHT_START, facing: 'down' },
    fresh: local('market-closure-fresh-control', 's004', [139, 31], [['D', 1]], [139, 32]),
    async play(api) {
      const { walk, speak } = api
      await leaveInnAtNight(api)
      await walk(
        local(
          'approach-the-market-at-night',
          's004',
          [95, 17],
          [
            ['R', 5],
            ['D', 20],
            ['D', 1],
            ['R', 1],
            ['D', 3],
            ['R', 38],
            ['U', 11],
          ],
          [139, 30],
        ),
      )
      await walk(
        sideLeg(
          'step-into-the-market-closure',
          's004',
          [139, 30],
          [['U', 1]],
          's004',
          [139, 29],
          'dialogue',
        ),
        { standingGait: 2 },
      )
      await speak('market-closed-at-night', 95, ['半夜三更的，菜市场早打烊了'])
    },
  },
  '017-carpenter': {
    shopId: 3,
    preceding: '017',
    scenes: ['s004', 's005', 's013'],
    start: { scene: 's004', position: [95, 16], facing: 'up' },
    fresh: local('woodshop-fresh-control', 's013', [76, 23], [['D', 1]], [76, 24]),
    async play({ walk, interact, shop, waitForActor, waitHidden }) {
      await waitHidden(112)
      await walk(
        sideLeg(
          'enter-the-daytime-market',
          's004',
          [95, 16],
          [
            ['D', 21],
            ['R', 5],
            ['D', 1],
            ['R', 1],
            ['D', 3],
            ['R', 10],
            ['U', 2],
            ['R', 6],
            ['D', 2],
            ['R', 22],
            ['U', 12],
          ],
          's005',
          [111, 95],
        ),
      )
      await walk(
        local(
          'approach-the-carpenter-door',
          's005',
          [111, 95],
          [
            ['U', 20],
            ['L', 7],
            ['U', 2],
            ['L', 8],
            ['U', 1],
          ],
          [96, 72],
        ),
      )
      await interact('open-the-carpenter-door', 134, [])
      await waitHidden(134)
      await waitHidden(135)
      await walk(sideLeg('enter-the-woodshop', 's005', [96, 72], [['U', 1]], 's013', [76, 34]))
      await waitForActor(199, [76, 21], 'right')
      await walk(local('approach-lin-the-carpenter', 's013', [76, 34], [['U', 11]], [76, 23]))
      await interact('carpenter-remembers-the-fence', 199, ['材料不够', '捕蝉找鸟窝'])
      await shop('open-lin-carpenters-shop', 199, ['你要买啥'])
    },
  },
  '024-pharmacy': departurePharmacyRoute(sideLeg),
  '024-farewell': {
    preceding: '023',
    scenes: ['s002', 's003', 's004', 's008'],
    start: SUZHOU_START,
    fresh: local('farewell-fresh-control', 's008', [60, -15], [['D', 1]], [60, -14]),
    async play({ engine, walk, speak, interact, face }) {
      await walk(SUZHOU_ROUTE.approachLinger)
      await interact('depart-with-linger', 37, ['咱们走吧', '嗯'])
      await walk(SUZHOU_ROUTE.leaveRoom)
      const village = SUZHOU_ROUTE.village
      const approach = [136, 73]
      await walk({
        ...village,
        id: 'approach-inn-door',
        holds: village.holds.slice(0, -2),
        completion: { scene: village.scene, position: approach, mode: 'ready' },
      })
      // Game carries this walking phase through the door into the first scripted step.
      await walk(
        { ...village, start: approach, holds: village.holds.slice(-2) },
        engine === 'game' ? { standingGait: 2 } : undefined,
      )
      await speak('leave-inn-for-good', null, ['我自由了'])
      await walk(
        local(
          'visit-wang-xiaohu',
          's004',
          [95, 19],
          [
            ['R', 7],
            ['U', 1],
          ],
          [102, 18],
        ),
      )
      await interact('xiaohu-farewell', 76, ['我要跟你去'])
      await interact('xiaohu-farewell-repeat', 76, ['逍遥哥哥都不理人家了'])
      await walk(
        local(
          'visit-ding-xiulan',
          's004',
          [102, 18],
          [
            ['R', 2],
            ['U', 3],
            ['L', 2],
          ],
          [102, 15],
        ),
      )
      await face('ArrowDown', 'down')
      await interact('xiulan-farewell', 84, ['人家会想你呢'])
      await walk(
        sideLeg(
          'visit-ding-house-before-sailing',
          's004',
          [102, 15],
          [
            ['R', 1],
            ['D', 1],
            ['R', 16],
            ['D', 8],
            ['R', 13],
            ['D', 17],
            ['R', 12],
            ['D', 16],
            ['R', 6],
            ['U', 1],
          ],
          's008',
          [52, 11],
        ),
      )
      await walk(reachXianglan)
      await interact('xianglan-farewell', 176, ['听说．．你要远行吗'])
      await interact('xianglan-farewell-repeat', 176, ['要记得我喔'])
    },
  },
}
