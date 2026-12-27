import { travelMenuObservation } from './suzhou-travel-observation.mts'
import base from './yangzhou.config.mts'

export default { ...base, plugins: [...(base.plugins ?? []), travelMenuObservation] }
