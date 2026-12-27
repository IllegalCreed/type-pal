import { directStoryCommand } from './story-journey.mjs'
import { prisonBranch } from './yangzhou-prison.mjs'
import { trial } from './yangzhou-trial.mjs'

export const { spec: yueru, run: runYueru } = prisonBranch(trial, 'yueru')
if (directStoryCommand(import.meta.url)) await runYueru()
