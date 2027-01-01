import { fieldMotion } from './baihe-field-motion.mjs'
import base from './miao-canopy.config.mts'

export default {
  ...base,
  plugins: [...base.plugins, fieldMotion],
}
