import { capitalComparators } from './capital-chapter-checks.mjs'
import { guiyinComparators } from './guiyin-chapter-checks.mjs'
import { miaoComparators } from './miao-chapter-checks.mjs'
import { shushanComparators } from './shushan-chapter-checks.mjs'
import { cityRoutes } from './side-stories/city-routes.mjs'
import { yangzhouComparators } from './yangzhou-chapter-checks.mjs'

// New story slices register here without changing the archived entry-point fingerprints.
export const storyComparators = new Map([
  ...guiyinComparators,
  ...yangzhouComparators,
  ...capitalComparators,
  ...shushanComparators,
  ...miaoComparators,
  [
    '011',
    async (game, reforge) => {
      const { recomparePalaceOvernight } = await import('./palace-overnight-compare.mjs')
      return recomparePalaceOvernight(game, reforge)
    },
  ],
  [
    '012',
    async (game, reforge) => {
      const { recompareReturnToInn } = await import('./return-to-inn-compare.mjs')
      return recompareReturnToInn(game, reforge)
    },
  ],
  [
    '017',
    async (game, reforge) => {
      const { compareTempleReturn } = await import('./temple-return-compare.mjs')
      return compareTempleReturn(game, reforge)
    },
  ],
  [
    '018',
    async (game, reforge) => {
      const { compareInnRescue } = await import('./inn-rescue-compare.mjs')
      return compareInnRescue(game, reforge, 'story')
    },
  ],
  [
    '018-stairs',
    async (game, reforge) => {
      const { compareInnRescue } = await import('./inn-rescue-compare.mjs')
      return compareInnRescue(game, reforge, 'stairs')
    },
  ],
  [
    '019',
    async (game, reforge) => {
      const { compareIslandReturn } = await import('./island-return-compare.mjs')
      return compareIslandReturn(game, reforge)
    },
  ],
  [
    '020',
    async (game, reforge) => {
      const { comparePalaceFarewell } = await import('./palace-farewell-compare.mjs')
      return comparePalaceFarewell(game, reforge)
    },
  ],
  [
    '021',
    async (game, reforge) => {
      const { compareInnDoorReturn } = await import('./inn-door-return-compare.mjs')
      return compareInnDoorReturn(game, reforge)
    },
  ],
  [
    '022',
    async (game, reforge) => {
      const { compareInnAmbush } = await import('./inn-ambush-compare.mjs')
      return compareInnAmbush(game, reforge)
    },
  ],
  [
    '023',
    async (game, reforge) => {
      const { compareInnDeparture } = await import('./inn-departure-compare.mjs')
      return compareInnDeparture(game, reforge)
    },
  ],
  [
    '024',
    async (game, reforge) => {
      const { compareSuzhouArrival } = await import('./suzhou-arrival-compare.mjs')
      return compareSuzhouArrival(game, reforge)
    },
  ],
  [
    '025',
    async (game, reforge) => {
      const { compareSuzhouEncounter } = await import('./suzhou-encounter-compare.mjs')
      return compareSuzhouEncounter(game, reforge)
    },
  ],
  [
    '026',
    async (game, reforge) => {
      const { compareSuzhouRescue } = await import('./suzhou-rescue-compare.mjs')
      return compareSuzhouRescue(game, reforge)
    },
  ],
  [
    '027',
    async (game, reforge) => {
      const { compareSuzhouJinyuan } = await import('./suzhou-jinyuan-compare.mjs')
      return compareSuzhouJinyuan(game, reforge)
    },
  ],
  [
    '028',
    async (game, reforge) => {
      const { compareSuzhouArena } = await import('./suzhou-arena-compare.mjs')
      return compareSuzhouArena(game, reforge)
    },
  ],
  [
    '029',
    async (game, reforge) => {
      const { compareSuzhouTournament } = await import('./suzhou-tournament-compare.mjs')
      return compareSuzhouTournament(game, reforge)
    },
  ],
  [
    '030',
    async (game, reforge) => {
      const { compareSuzhouAlarm } = await import('./suzhou-alarm-compare.mjs')
      return compareSuzhouAlarm(game, reforge)
    },
  ],
  [
    '031',
    async (game, reforge) => {
      const { compareSuzhouSerpent } = await import('./suzhou-serpent-compare.mjs')
      return compareSuzhouSerpent(game, reforge)
    },
  ],
  [
    '032',
    async (game, reforge) => {
      const { compareSuzhouXiaohui } = await import('./suzhou-xiaohui-compare.mjs')
      return compareSuzhouXiaohui(game, reforge)
    },
  ],
  [
    '033',
    async (game, reforge) => {
      const { compareSuzhouCave } = await import('./suzhou-cave-compare.mjs')
      return compareSuzhouCave(game, reforge)
    },
  ],
  [
    '034',
    async (game, reforge) => {
      const { compareSuzhouGuardian } = await import('./suzhou-guardian-compare.mjs')
      return compareSuzhouGuardian(game, reforge)
    },
  ],
  [
    '035',
    async (game, reforge) => {
      const { compareSuzhouFox } = await import('./suzhou-fox-compare.mjs')
      return compareSuzhouFox(game, reforge)
    },
  ],
  [
    '036',
    async (game, reforge) => {
      const { compareSuzhouGate } = await import('./suzhou-gate-compare.mjs')
      return compareSuzhouGate(game, reforge)
    },
  ],
  [
    '037',
    async (game, reforge) => {
      const { compareBaiheArrival } = await import('./baihe-arrival-compare.mjs')
      return compareBaiheArrival(game, reforge)
    },
  ],
  [
    '038',
    async (game, reforge) => {
      const { compareBaihePrescription } = await import('./baihe-prescription-compare.mjs')
      return compareBaihePrescription(game, reforge)
    },
  ],
  [
    '039',
    async (game, reforge) => {
      const { compareBaiheIngredients } = await import('./baihe-ingredients-compare.mjs')
      return compareBaiheIngredients(game, reforge)
    },
  ],
  [
    '040',
    async (game, reforge) => {
      const { compareBaiheRecovery } = await import('./baihe-recovery-compare.mjs')
      return compareBaiheRecovery(game, reforge)
    },
  ],
  [
    '041',
    async (game, reforge) => {
      const { compareJadeGate } = await import('./jade-gate-compare.mjs')
      return compareJadeGate(game, reforge)
    },
  ],
  [
    '042',
    async (game, reforge) => {
      const { compareCourtyard } = await import('./jade-courtyard-compare.mjs')
      return compareCourtyard(game, reforge)
    },
  ],
  [
    '038-child',
    async (game, reforge) => {
      const { compareChild } = await import('./baihe-child-compare.mjs')
      return compareChild(game, reforge)
    },
  ],
  [
    '042-monk',
    async (game, reforge) => {
      const { compareJadeRepeat } = await import('./jade-repeat-compare.mjs')
      return compareJadeRepeat(game, reforge)
    },
  ],
  [
    '043',
    async (game, reforge) => {
      const { compareAbbot } = await import('./jade-abbot-compare.mjs')
      return compareAbbot(game, reforge)
    },
  ],
  [
    '044',
    async (game, reforge) => {
      const { comparePassage } = await import('./baihe-passage-compare.mjs')
      return comparePassage(game, reforge)
    },
  ],
  ...[
    ['038-arms', 'arms'],
    ['038-rice', 'rice'],
    ['040-herbs', 'herbs'],
  ].map(([fragment, service]) => [
    fragment,
    async (game, reforge) => {
      const { compareServices } = await import('./baihe-services-compare.mjs')
      return compareServices(service, game, reforge)
    },
  ]),
  ...['052-market', '052-residents'].map((fragment) => [
    fragment,
    async (game, reforge) => {
      const { compareRevisit } = await import('./baihe-revisit-compare.mjs')
      return compareRevisit(fragment, game, reforge)
    },
  ]),
  [
    '044-guards',
    async (game, reforge) => {
      const { compareGuards } = await import('./baihe-guards-compare.mjs')
      return compareGuards(game, reforge)
    },
  ],
  [
    '045',
    async (game, reforge) => {
      const { compareBead } = await import('./baihe-bead-compare.mjs')
      return compareBead(game, reforge)
    },
  ],
  [
    '046',
    async (game, reforge) => {
      const { compareTomb } = await import('./baihe-tomb-compare.mjs')
      return compareTomb(game, reforge)
    },
  ],
  [
    '047',
    async (game, reforge) => {
      const { compareCrypt } = await import('./baihe-tomb-compare.mjs')
      return compareCrypt(game, reforge)
    },
  ],
  [
    '048',
    async (game, reforge) => {
      const { compareGeneral } = await import('./baihe-general-compare.mjs')
      return compareGeneral(game, reforge)
    },
  ],
  [
    '049',
    async (game, reforge) => {
      const { compareBridges } = await import('./baihe-pool-compare.mjs')
      return compareBridges(game, reforge)
    },
  ],
  [
    '050',
    async (game, reforge) => {
      const { comparePool } = await import('./baihe-pool-compare.mjs')
      return comparePool(game, reforge)
    },
  ],
  [
    '050-skull',
    async (game, reforge) => {
      const { compareSkull } = await import('./baihe-pool-compare.mjs')
      return compareSkull(game, reforge)
    },
  ],
  [
    '051',
    async (game, reforge) => {
      const { compareRedKing } = await import('./baihe-red-king-compare.mjs')
      return compareRedKing(game, reforge)
    },
  ],
  [
    '052',
    async (game, reforge) => {
      const { compareReturn } = await import('./baihe-return-compare.mjs')
      return compareReturn(game, reforge)
    },
  ],
  ...[
    '005-shoes',
    '005-shoes-revisit',
    '005-fence-day',
    '005-blacksmith',
    '005-huangfu',
    '006-doctor',
    '007-sailor',
    '014-doctor',
    '014-night-market',
    '017-carpenter',
    '024-pharmacy',
    '024-farewell',
    '027-market',
    '027-errand',
    ...Object.keys(cityRoutes),
  ].map((fragment) => [
    fragment,
    async (game, reforge) => {
      const { compareSideStory } = await import('./side-stories/compare.mjs')
      return compareSideStory(fragment, game, reforge)
    },
  ]),
])
