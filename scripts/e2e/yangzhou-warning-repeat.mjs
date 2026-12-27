import { directStoryCommand } from './story-journey.mjs'
import { runWarningAgain } from './yangzhou-cave.mjs'

if (directStoryCommand(import.meta.url)) await runWarningAgain()
