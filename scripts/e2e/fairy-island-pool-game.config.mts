import base from '../../packages/game/vite.config'
import { islandGameTrace } from './fairy-island-game-trace.mts'
import { FAIRY_POOL_GAME_TRACE_TARGETS } from './fairy-island-pool-game-observer.mjs'

export default {
  ...base,
  plugins: [
    ...base.plugins,
    islandGameTrace('isolated-fairy-pool-game-trace', FAIRY_POOL_GAME_TRACE_TARGETS),
  ],
}
