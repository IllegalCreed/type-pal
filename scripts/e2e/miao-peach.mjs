import { endRoutes, peachEnd } from './miao-peach-end.mjs'
import { houseRoutes } from './miao-peach-homes.mjs'
import { peachRoad, roadRoutes } from './miao-peach-road.mjs'
import { peachVillage, villageRoutes } from './miao-peach-village.mjs'

export const peachMain = [...peachRoad, ...peachVillage, ...peachEnd]
export const peachRoutes = [...roadRoutes, ...villageRoutes, ...houseRoutes, ...endRoutes]
