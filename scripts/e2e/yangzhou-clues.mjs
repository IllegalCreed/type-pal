import { directStoryCommand } from './story-journey.mjs'
import { trial } from './yangzhou-trial.mjs'
import { cluesBranch, runWitnesses } from './yangzhou-witnesses.mjs'

export const clues = cluesBranch(trial)
export function runClues(args, live) {
  return runWitnesses(clues, args, live)
}
if (directStoryCommand(import.meta.url)) await runClues()
