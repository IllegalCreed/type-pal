import { directStoryCommand } from './story-journey.mjs'
import { runUpperPassage } from './yangzhou-pearl.mjs'

if (directStoryCommand(import.meta.url)) await runUpperPassage()
