import { aping, runAping } from './capital-aping.mjs'
import { bath } from './capital-bath.mjs'
import { brothel } from './capital-brothel.mjs'
import { butterfly, runButterfly } from './capital-butterfly.mjs'
import { canal } from './capital-canal.mjs'
import { candy } from './capital-candy.mjs'
import { dinner, runDinner } from './capital-dinner.mjs'
import { duel, runDuel } from './capital-duel.mjs'
import { ferry, runFerry } from './capital-ferry.mjs'
import { forest, runForest } from './capital-forest.mjs'
import { fund, runFund } from './capital-fund.mjs'
import { jade, runJade } from './capital-jade.mjs'
import { letter, runLetter } from './capital-letter.mjs'
import { lian } from './capital-lian.mjs'
import { medicine, runMedicine } from './capital-medicine.mjs'
import { mother } from './capital-mother.mjs'
import { opera } from './capital-opera.mjs'
import { parcel, runParcel } from './capital-parcel.mjs'
import { peony, runPeony } from './capital-peony.mjs'
import { quay, runQuay } from './capital-quay.mjs'
import { rescue, runRescue } from './capital-rescue.mjs'
import { ritual, runRitual } from './capital-ritual.mjs'
import { rumor, runRumor } from './capital-rumor.mjs'
import { runSacrifice, sacrifice } from './capital-sacrifice.mjs'
import { capitalShops } from './capital-shops.mjs'
import { runSleep, sleep } from './capital-sleep.mjs'
import { snow } from './capital-snow.mjs'
import { runSpider, spider } from './capital-spider.mjs'
import { runSupplies, supplies } from './capital-supplies.mjs'
import { runTaoist, taoist } from './capital-taoist.mjs'
import { tavern } from './capital-tavern.mjs'
import { runVisit, visit } from './capital-visit.mjs'
import { runWake, wake } from './capital-wake.mjs'
import { runWine, wine } from './capital-wine.mjs'
import { witnesses } from './capital-witnesses.mjs'
import { yingying } from './capital-yingying.mjs'

// Each live run calls the exact same controls as the standalone slice.
// Optional detours never change the next main-line checkpoint.
export const capitalMain = [
  [quay, runQuay],
  [ferry, runFerry],
  [parcel, runParcel],
  [letter, runLetter],
  [jade, runJade],
  [visit, runVisit],
  [dinner, runDinner],
  [peony, runPeony],
  [rumor, runRumor],
  [aping, runAping],
  [duel, runDuel],
  [medicine, runMedicine],
  [wake, runWake],
  [fund, runFund],
  [wine, runWine],
  [taoist, runTaoist],
  [sleep, runSleep],
  [rescue, runRescue],
  [supplies, runSupplies],
  [ritual, runRitual],
  [butterfly, runButterfly],
  [forest, runForest],
  [spider, runSpider],
  [sacrifice, runSacrifice],
].map(([spec, run]) => ({ spec, run }))
export const capitalStories = [
  ...capitalMain.map(({ spec }) => spec),
  lian,
  snow,
  bath,
  brothel,
  canal,
  yingying,
  mother,
  witnesses,
  candy,
  opera,
  capitalShops,
  tavern,
]
