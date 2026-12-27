import { directStoryCommand } from './story-journey.mjs'
import { runBridge } from './yangzhou-merchant.mjs'

if (directStoryCommand(import.meta.url)) await runBridge()
