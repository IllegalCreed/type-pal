import { directStoryCommand } from './story-journey.mjs'
import { pickup } from './yangzhou-pickup.mjs'
import { keeperBranch, runWitnesses } from './yangzhou-witnesses.mjs'

export const keeper = keeperBranch(pickup)
export function runKeeper(args, live) {
  return runWitnesses(keeper, args, live)
}
if (directStoryCommand(import.meta.url)) await runKeeper()
