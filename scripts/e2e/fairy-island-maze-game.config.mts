import base from '../../packages/game/vite.config'
import { islandGameTrace } from './fairy-island-game-trace.mts'
import { FAIRY_MAZE_GAME_TRACE_TARGETS } from './fairy-island-maze-game-observer.mjs'

export default {
  ...base,
  plugins: [
    ...base.plugins,
    islandGameTrace('isolated-fairy-maze-game-trace', FAIRY_MAZE_GAME_TRACE_TARGETS),
  ],
}
