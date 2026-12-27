import { directStoryCommand } from './story-journey.mjs'
import { runCow } from './yangzhou-capital.mjs'

if (directStoryCommand(import.meta.url)) await runCow()
