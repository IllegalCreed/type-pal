import { NIGHT_START } from '../night-exit-route.mjs'
import { SUZHOU_START } from '../suzhou-arrival-route.mjs'
import { departurePharmacyRoute } from './pharmacy.mjs'
import { cityBranches } from './suzhou-city.mjs'
import { suzhouBranches } from './suzhou-market.mjs'
import * as paths from './village-walks.mjs'

const { sideLeg, local } = paths

export { sideLeg }

const island = 's014'
const sailorStart = { scene: island, position: [74, 27], facing: 'down' }
const sailorApproach = sideLeg('approach-zhang-si', island, [74, 27], [['D', 2]], island, [74, 29])
const afterWine = { scene: 's003', position: [137, 72], facing: 'left' }

async function firstVillage({ walk, face, interact }) {
  await walk(paths.morningErrand.kitchen)
  await walk(paths.morningErrand.aunt)
  await face('ArrowUp', 'up')
  await interact('buy-shrimp-errand', 19, [
    '船家们问看看',
    '得到五十文钱',
    '还好',
    '你在嘀咕什么',
    '我马上就去',
    '要新鲜的才买',
  ])
  await walk(paths.morningErrand.kitchenExit)
  await walk(paths.morningErrand.innExit)
}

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
  for (const leg of paths.nightDeparture) {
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
    walks: Object.values(paths.boots),
    async play(api) {
      const { walk, face, waitForActor, waitForActors, speak, interact, countItem, expectGain } =
        api
      await firstVillage(api)
      const previous = await countItem('237')
      await walk(paths.boots.firstMeeting)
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
        paths.boots.road,
        // The road crosses e76's southbound patrol at [122,53]. Let him
        // clear the two-cell touch range, including on a slower capture
        // where he may already be on the return path along row 68.
        { meet: [76, ([col, row]) => (col === 122 && row >= 56) || row >= 68] },
      )
      await walk(paths.boots.waitingPoint, {
        meet: [83, ([col, row]) => col === 142 && row >= 52 && row <= 58.5, 'down'],
      })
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
      await walk(paths.boots.invitation)
      await speak('xianglan-invitation', 83, ['尝尝我的手艺', '嘴巴直甜到现在呢'])
      await walk(paths.boots.receiveBoots)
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
    walks: Object.values(paths.reminder),
    async play({ walk, interact, expectGain }) {
      await expectGain('237', 1, 0)
      await walk(paths.reminder.lane)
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
    walks: Object.values(paths.fence),
    async play({ engine, walk, interact, blockFence, waitForActor }) {
      // After the news, Xianglan walks alongside column 140 and stops at
      // [140,44]. Reforge needs a full cell of clearance before our long hold.
      const departure = engine === 'reforge' ? { meet: [83, ([col]) => col >= 141] } : undefined
      await walk(paths.fence.lane, departure)
      await walk(paths.fence.openStep)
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
    walks: Object.values(paths.blacksmith),
    async play(api) {
      const { face, interact, walk, waitHidden, shop } = api
      await firstVillage(api)
      await walk(paths.blacksmith.dock)
      await walk(paths.blacksmith.lane)
      await face('ArrowUp', 'up')
      await interact('open-the-smith-door', 137, [])
      await waitHidden(137)
      await waitHidden(138)
      await walk(paths.blacksmith.enter)
      await walk(paths.blacksmith.counter)
      await shop('talk-to-zeng-and-open-buy-list', 197, ['要买什么就自个儿挑吧．．'])
    },
  },
  '005-huangfu': {
    preceding: '004',
    scenes: ['s001', 's003', 's004', 's005', 's009'],
    start: afterWine,
    fresh: local('huangfu-fresh-control', 's009', [82, 49], [['D', 1]], [82, 50]),
    walks: Object.values(paths.huangfu),
    async play(api) {
      const { walk, tellHuangfu } = api
      await firstVillage(api)
      await walk(paths.huangfu.dock)
      await walk(paths.huangfu.enter)
      await walk(paths.huangfu.approach)
      await tellHuangfu()
    },
  },
  '006-doctor': {
    preceding: '005',
    scenes: ['s002', 's003', 's004', 's010'],
    start: { scene: 's004', position: [140, 31], facing: 'down' },
    fresh: local('ganoderma-fresh-control', 's010', [115, 66], [['D', 1]], [115, 67]),
    walks: Object.values(paths.medicine),
    async play({ walk, speak, press, waitHidden, interact, shop, countItem, expectGain }) {
      await walk(paths.medicine.inn)
      await walk(paths.medicine.stairs)
      await walk(paths.medicine.aunt)
      await speak('aunt-diagnosis', 35, diagnoseAuntPages)
      await walk(paths.medicine.exitRoom)
      await walk(paths.medicine.miaoLeader)
      await walk(paths.medicine.leaveInn)
      await walk(paths.medicine.door)
      await press('Enter', 'open the two-part pharmacy door')
      await waitHidden(103)
      await waitHidden(104)
      await walk(paths.medicine.enter)
      await walk(paths.medicine.counter)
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
    walks: [sailorApproach],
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
    walks: [...paths.nightDeparture, ...Object.values(paths.physician)],
    async play(api) {
      const { walk, interact, waitForActor, waitForActors, knock } = api
      await leaveInnAtNight(api)
      await walk(paths.physician.dingEntry)
      await walk(paths.physician.reachXianglan)
      // Observe a whole ordinary patrol before opening the request dialogue.
      await waitForActor(177, [56, -17], 'right')
      await waitForActors([[177, [56, -16], 'down']], 12_000)
      await waitForActor(177, [56, -17], 'right')
      await interact('xianglan-asks-for-a-doctor', 176, ['帮我们把洪大夫请过来'])
      await walk(paths.physician.dingExitApproach)
      await walk(paths.physician.leaveDing, { meet: [177, [56, -17], 'right'] })
      await walk(paths.physician.pharmacy)
      await knock()
      await walk(paths.physician.xiulan)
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
    walks: [...paths.nightDeparture, ...Object.values(paths.nightMarket)],
    async play(api) {
      const { walk, speak } = api
      await leaveInnAtNight(api)
      await walk(paths.nightMarket.approach)
      await walk(paths.nightMarket.enter, { standingGait: 2 })
      await speak('market-closed-at-night', 95, ['半夜三更的，菜市场早打烊了'])
    },
  },
  '017-carpenter': {
    shopId: 3,
    preceding: '017',
    scenes: ['s004', 's005', 's013'],
    start: { scene: 's004', position: [95, 16], facing: 'up' },
    fresh: local('woodshop-fresh-control', 's013', [76, 23], [['D', 1]], [76, 24]),
    walks: Object.values(paths.carpenter),
    async play({ walk, interact, shop, waitForActor, waitHidden }) {
      await waitHidden(112)
      await walk(paths.carpenter.market)
      await walk(paths.carpenter.door)
      await interact('open-the-carpenter-door', 134, [])
      await waitHidden(134)
      await waitHidden(135)
      await walk(paths.carpenter.enter)
      await waitForActor(199, [76, 21], 'right')
      await walk(paths.carpenter.counter)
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
    walks: Object.values(paths.farewell),
    async play({ engine, walk, speak, interact, face }) {
      await walk(paths.farewell.approachLinger)
      await interact('depart-with-linger', 37, ['咱们走吧', '嗯'])
      await walk(paths.farewell.leaveRoom)
      await walk(paths.farewell.doorway)
      // Game carries this walking phase through the door into the first scripted step.
      await walk(paths.farewell.leaveInn, engine === 'game' ? { standingGait: 2 } : undefined)
      await speak('leave-inn-for-good', null, ['我自由了'])
      await walk(paths.farewell.xiaohu)
      await interact('xiaohu-farewell', 76, ['我要跟你去'])
      await interact('xiaohu-farewell-repeat', 76, ['逍遥哥哥都不理人家了'])
      await walk(paths.farewell.xiulan)
      await face('ArrowDown', 'down')
      await interact('xiulan-farewell', 84, ['人家会想你呢'])
      await walk(paths.farewell.dingHouse)
      await walk(paths.farewell.reachXianglan)
      await interact('xianglan-farewell', 176, ['听说．．你要远行吗'])
      await interact('xianglan-farewell-repeat', 176, ['要记得我喔'])
    },
  },
}
