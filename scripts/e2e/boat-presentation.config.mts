import assert from 'node:assert/strict'
import game from './errand-game.config.mts'
import reforge from './errand-reforge.config.mts'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'

const engine = process.env.BOAT_ENGINE
assert(engine === 'game' || engine === 'reforge')

export default withPalacePresentation(engine === 'game' ? game : reforge)
