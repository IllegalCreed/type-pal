import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { ARENA_END } from './suzhou-arena-route.mjs'
import { compareSuzhouTournament } from './suzhou-tournament-compare.mjs'
import { EAST_ROOM, TOURNAMENT_SCENES } from './suzhou-tournament-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouTournament,
  fragment: '029',
  start: ARENA_END,
  end: EAST_ROOM,
  scenes: TOURNAMENT_SCENES,
  firstEvent: 'before-arena-greeting',
  lastEvent: 'east-room-control',
  battlePages: 6,
  worldPages: 92,
})
