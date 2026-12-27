import { directStoryCommand } from './story-journey.mjs'
import { runInnTrack } from './yangzhou-descent.mjs'

if (directStoryCommand(import.meta.url)) await runInnTrack()
