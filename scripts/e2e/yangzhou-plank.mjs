import { directStoryCommand } from './story-journey.mjs'
import { runPlank } from './yangzhou-merchant.mjs'

if (directStoryCommand(import.meta.url)) await runPlank()
