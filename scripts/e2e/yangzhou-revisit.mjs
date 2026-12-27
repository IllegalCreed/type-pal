import { directStoryCommand } from './story-journey.mjs'
import { runRevisit } from './yangzhou-cave.mjs'

if (directStoryCommand(import.meta.url)) await runRevisit()
