import assert from 'node:assert/strict'
import test from 'node:test'
import { checkCommandCoverage, commandDomain } from './command-obligations.mjs'
import { expectedScriptCommands } from './script-execution-contract.mjs'
import { storyExecutionSpecifications } from './story-execution-specs.mjs'

test('canonical finite stories have domain owners; an extra unclassified actual effect fails closed', () => {
  const commands = ['001', '002', '003', '004', '005', '006'].flatMap((fragment) =>
    storyExecutionSpecifications(fragment).flatMap((spec) => expectedScriptCommands(spec)),
  )
  const causes = commands.map((occurrence) => ({ phase: 'command', occurrence }))
  const result = checkCommandCoverage({ causes })
  assert.equal(result.status, 'proved')
  assert.equal(result.final.commands, commands.length)
  const sounds = commands.filter(({ command }) => command.command?.kind === 'playSound')
  assert(sounds.length > 0)
  assert.equal(commandDomain(sounds[0].command), 'sound-request')
  assert.equal(result.final.domains['sound-request'], sounds.length)
  const unknown = checkCommandCoverage({
    causes: [
      ...causes,
      {
        phase: 'command',
        occurrence: { command: { kind: 'leaf', command: { kind: 'unmodeledMutation' } } },
      },
    ],
  })
  assert.equal(unknown.status, 'unknown')
  assert.equal(unknown.witness.rule, 'unclassified-effect-domain')
  assert.equal(unknown.checked, commands.length)
})

test('missing cause records cannot prove an empty command stream', () => {
  const empty = checkCommandCoverage({ causes: [] })
  assert.equal(empty.status, 'proved')
  assert.deepEqual(empty.final, { commands: 0, domains: {} })
  const missing = checkCommandCoverage({})
  assert.equal(missing.status, 'unknown')
  assert.equal(missing.witness.rule, 'trace-present')
})

for (const [reason, invalid] of [
  ['array coerced to a known command name', { kind: 'leaf', command: { kind: ['wait'], ms: 100 } }],
  ['unwrapped wait', { kind: 'wait', ms: 100 }],
  ['control instruction disguised as a leaf', { kind: 'leaf', command: { kind: 'returnScript' } }],
]) {
  test(`command coverage stops at the first invalid executable tag: ${reason}`, () => {
    const wait = { kind: 'leaf', command: { kind: 'wait', ms: 100 } }
    const causes = [wait, invalid, { kind: 'returnScript' }].map((command) => ({
      phase: 'command',
      occurrence: { command },
    }))
    const result = checkCommandCoverage({ causes })
    assert.equal(result.status, 'unknown')
    assert.equal(result.witness.rule, 'unclassified-effect-domain')
    assert.equal(result.witness.event.event, causes[1])
    assert.deepEqual(result.witness.before, { commands: 1, domains: { lifecycle: 1 } })
  })
}
