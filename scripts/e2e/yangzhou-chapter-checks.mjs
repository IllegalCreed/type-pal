import { compareArrival } from './yangzhou-arrival-compare.mjs'
import { clues } from './yangzhou-clues.mjs'
import { compareDelivery } from './yangzhou-delivery-compare.mjs'
import { compareExitGate } from './yangzhou-exit-gate-compare.mjs'
import { friends } from './yangzhou-friends.mjs'
import { compareInn } from './yangzhou-inn-compare.mjs'
import { ji } from './yangzhou-ji.mjs'
import { keeper } from './yangzhou-keeper.mjs'
import { compareLaments } from './yangzhou-laments-compare.mjs'
import { compareLodging } from './yangzhou-lodging-compare.mjs'
import { compareMansion } from './yangzhou-mansion-compare.mjs'
import { mountainComparators } from './yangzhou-mountain.mjs'
import { compareNight } from './yangzhou-night-compare.mjs'
import { comparePassage } from './yangzhou-passage-compare.mjs'
import { comparePatrol } from './yangzhou-patrol-compare.mjs'
import { comparePickup } from './yangzhou-pickup-compare.mjs'
import { comparePrison } from './yangzhou-prison-compare.mjs'
import { comparePursuit } from './yangzhou-pursuit-compare.mjs'
import { compareRoof } from './yangzhou-roof-compare.mjs'
import { compareShops } from './yangzhou-shops-compare.mjs'
import { thief } from './yangzhou-thief.mjs'
import { compareTrial } from './yangzhou-trial-compare.mjs'
import { compareVerdict } from './yangzhou-verdict-compare.mjs'
import { compareGates, compareGuests } from './yangzhou-visits-compare.mjs'
import { compareWell } from './yangzhou-well-compare.mjs'
import { compareWindow } from './yangzhou-window-compare.mjs'
import { compareWitnesses } from './yangzhou-witnesses-compare.mjs'
import { yueru } from './yangzhou-yueru.mjs'
export const yangzhouComparators = new Map([
  ...mountainComparators,
  ['066', compareArrival],
  ['066-shops', compareShops],
  ['067', compareLodging],
  ['068', compareNight],
  ['066-gates', compareGates],
  ['067-guests', compareGuests],
  ['069', compareInn],
  ['070', compareWindow],
  ['071', comparePatrol],
  ['072', compareRoof],
  ['073', comparePickup],
  ['073-laments', compareLaments],
  ['074', compareDelivery],
  ['073-keeper', (g, r) => compareWitnesses(keeper, g, r)],
  ['078-clues', (g, r) => compareWitnesses(clues, g, r)],
  ['078-yueru', (g, r) => comparePrison(yueru, g, r)],
  ['075', compareMansion],
  ['075-ji', (g, r) => compareWitnesses(ji, g, r)],
  ['076', comparePursuit],
  ['080-friends', (g, r) => compareWitnesses(friends, g, r)],
  ['080-thief', (g, r) => comparePrison(thief, g, r)],
  ['080', compareVerdict],
  ['081', compareExitGate],
  ['077', compareWell],
  ['078', compareTrial],
  ['079', comparePassage],
])
