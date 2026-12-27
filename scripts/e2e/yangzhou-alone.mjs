import { directStoryCommand } from './story-journey.mjs'
import { runUnescorted } from './yangzhou-sword.mjs'

if (directStoryCommand(import.meta.url)) await runUnescorted()
