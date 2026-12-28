import { fieldMotion } from './baihe-field-motion.mjs'
import base from './capital.config.mts'

// From L19695 onward the row offsets below the party are part of
// the scene. Capture both the active wave and its departure.
export default { ...base, plugins: [...base.plugins, fieldMotion] }
