import { directStoryCommand } from './story-journey.mjs'
import { runCorpses } from './yangzhou-rescue.mjs'

if (directStoryCommand(import.meta.url)) await runCorpses()
