import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { compareSuzhouAlarm } from './suzhou-alarm-compare.mjs'
import { ALARM_END, ALARM_SCENES } from './suzhou-alarm-route.mjs'
import { EAST_ROOM } from './suzhou-tournament-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouAlarm,
  fragment: '030',
  start: EAST_ROOM,
  end: ALARM_END,
  scenes: ALARM_SCENES,
  firstEvent: 'east-room-control',
  lastEvent: 'hall-alarm-control',
  battlePages: 0,
  worldPages: 42,
})
