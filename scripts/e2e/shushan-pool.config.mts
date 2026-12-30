import { fieldMotion } from './baihe-field-motion.mjs'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { teachingFilmBinding } from './jiu-jianxian-teaching-reforge.config.mts'
import base from './shushan.config.mts'
import { shushanSummon } from './shushan-summon.mts'

// Preserve the full tower scene set. The final pillar crosses three movies
// and the underwater wave has to survive the standalone checkpoint restores.
export default {
  ...base,
  plugins: [...base.plugins, fieldMotion, teachingFilmPlugin(), teachingFilmBinding, shushanSummon],
}
