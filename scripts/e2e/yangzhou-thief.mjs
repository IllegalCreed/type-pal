import { directStoryCommand } from './story-journey.mjs'
import { prisonBranch } from './yangzhou-prison.mjs'
import { verdict } from './yangzhou-verdict.mjs'

export const { spec: thief, run: runThief } = prisonBranch(verdict, 'thief')
if (directStoryCommand(import.meta.url)) await runThief()
