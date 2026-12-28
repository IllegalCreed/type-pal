import base from './capital-wave.config.mts'
import { teachingFilmPlugin } from './jiu-jianxian-film.mjs'
import { teachingFilmBinding } from './jiu-jianxian-teaching-reforge.config.mts'

// The original player temporarily owns the canvas between the forest
// and the mountain. Keep its native writes in the same presentation.
export default { ...base, plugins: [...base.plugins, teachingFilmPlugin(), teachingFilmBinding] }
