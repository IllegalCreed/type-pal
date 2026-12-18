import { islandCrossingConfig } from './island-crossing-config.mts'
import { ISLAND_RETURN_SCENES } from './island-return-route.mjs'

export default islandCrossingConfig(process.env.ISLAND_RETURN_ENGINE, {
  name: 'island-return',
  scenes: ISLAND_RETURN_SCENES,
  enemy: 'e207',
})
