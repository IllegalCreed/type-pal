import { directStoryCommand } from './story-journey.mjs'
import { verdict } from './yangzhou-verdict.mjs'
import { friendsBranch, runWitnesses } from './yangzhou-witnesses.mjs'

export const friends = friendsBranch(verdict)
export function runFriends(args, live) {
  return runWitnesses(friends, args, live)
}
if (directStoryCommand(import.meta.url)) await runFriends()
