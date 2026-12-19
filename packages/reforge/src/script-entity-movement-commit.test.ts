import type { EntityAddress, RuntimeCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import { createScriptCommandHost } from './__tests__/script-command-host.js'
import { expectDefined } from './defined.js'
import type { MoveEntityCommitControl } from './script-project-core.js'

const endpoint = { col: 6, row: 7, height: 0 }

function movement(target: EntityAddress): RuntimeCommand {
  return { kind: 'moveEntity', target, to: endpoint, speed: 'normal' }
}

test('an effect without a live commit publishes the endpoint when it returns', async () => {
  const host = createScriptCommandHost({
    executeEffect: () => {
      expect(host.script.entityPos).toBeUndefined()
      expect(host.notifications).toEqual([])
    },
  })
  await host.run([movement(host.gate)])

  expect(host.script.entityPos).toEqual({ village: { gate: endpoint } })
  expect(host.notifications.map(({ state }) => state.entityPos)).toEqual([
    { village: { gate: endpoint } },
  ])
})

test('a live endpoint is already published before touch effects and cannot commit twice', async () => {
  let control: MoveEntityCommitControl | undefined
  const host = createScriptCommandHost({
    executeEffect: (_command, _context, _signal, commit) => {
      if (commit?.kind !== 'moveEntity') throw new Error('Expected movement commit control')
      control = commit
      expect(commit.moveEntityEndpointCommitted).toBe(false)
      expect(host.notifications).toEqual([])
      commit.commitMoveEntityEndpoint()
      expect(commit.moveEntityEndpointCommitted).toBe(true)
      expect(host.script.entityPos?.village?.gate).toEqual(endpoint)
      expect(host.notifications.map(({ state }) => state.entityPos)).toEqual([
        { village: { gate: endpoint } },
      ])
    },
  })
  await host.run([movement(host.gate)])
  const accepted = expectDefined(host.script.entityPos?.village?.gate)

  expectDefined(control).commitMoveEntityEndpoint()

  expect(host.script.entityPos?.village?.gate).toBe(accepted)
  expect(host.notifications).toHaveLength(1)
})

test('an abort before arrival leaves the saved position and projection untouched', async () => {
  const controller = new AbortController()
  const reason = new DOMException('Scene closed before arrival', 'AbortError')
  const host = createScriptCommandHost({ executeEffect: () => controller.abort(reason) })

  await expect(host.run([movement(host.gate)], controller.signal)).rejects.toBe(reason)
  expect(host.script.entityPos).toBeUndefined()
  expect(host.notifications).toEqual([])
})

test.each([
  'scene',
  'session',
] as const)('a stale %s cannot commit the arrival', async (changed) => {
  const host = createScriptCommandHost({
    executeEffect: (_command, _context, _signal, commit) => {
      if (changed === 'scene') host.changeScene()
      else host.renewSession()
      if (commit?.kind !== 'moveEntity') throw new Error('Expected movement commit control')
      commit.commitMoveEntityEndpoint()
    },
  })

  await expect(host.run([movement(host.gate)])).rejects.toMatchObject({
    name: 'AbortError',
    message: 'moveEntity scene session changed',
  })
  expect(host.script.entityPos).toBeUndefined()
  expect(host.notifications).toEqual([])
})

test('an abort after arrival keeps the endpoint and stops the rest of the script', async () => {
  const controller = new AbortController()
  const host = createScriptCommandHost({
    executeEffect: (_command, _context, _signal, commit) => {
      if (commit?.kind !== 'moveEntity') throw new Error('Expected movement commit control')
      commit.commitMoveEntityEndpoint()
      controller.abort()
    },
  })

  await expect(
    host.run([movement(host.gate), { kind: 'setVar', var: 'later', value: 1 }], controller.signal),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(host.script.entityPos?.village?.gate).toEqual(endpoint)
  expect(host.script.vars).toEqual({})
  expect(host.notifications.map(({ state }) => state.entityPos)).toEqual([
    { village: { gate: endpoint } },
  ])
})
