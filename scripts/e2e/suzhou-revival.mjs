import { runSuzhouRescue } from './suzhou-rescue.mjs'

// Use the same battle and revival inputs, branching before the one-way city gate.
await runSuzhouRescue(process.argv.slice(2), undefined, true)
