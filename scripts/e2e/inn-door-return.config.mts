import { INN_DOOR_RETURN_SCENES } from './inn-door-return-route.mjs'
import { islandCrossingConfig } from './island-crossing-config.mts'

export default islandCrossingConfig(process.env.INN_DOOR_RETURN_ENGINE, {
  name: 'inn-door-return',
  scenes: INN_DOOR_RETURN_SCENES,
  enemy: 'e206',
})
