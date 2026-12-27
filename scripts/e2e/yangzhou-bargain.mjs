import { directStoryCommand } from './story-journey.mjs'
import { runBargain } from './yangzhou-scholar.mjs'

if (directStoryCommand(import.meta.url)) await runBargain()
