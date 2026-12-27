import { directStoryCommand } from './story-journey.mjs'
import { runScouts } from './yangzhou-sword.mjs'

if (directStoryCommand(import.meta.url)) await runScouts()
