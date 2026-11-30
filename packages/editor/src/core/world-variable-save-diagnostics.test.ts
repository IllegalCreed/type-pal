import { validateWorldVariableRegistryV1 } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { assertProjectSaveValid } from './project-diagnostics.js'

async function projectWithFlagReference() {
  const { state } = await referenceProject()
  state.sharedScripts = {
    start: {
      name: '已开始',
      self: 'none',
      body: [{ kind: 'setFlag', flag: 'constructor', value: true }],
    },
  }
  return state
}

test('save reports an absent but valid flag id as undeclared', async () => {
  const state = await projectWithFlagReference()
  expect(() => assertProjectSaveValid(state)).toThrow('变量 "constructor" 未在 worldVariables 登记')
})

test('save accepts the same flag id when it has a real declaration', async () => {
  const state = await projectWithFlagReference()
  state.worldVariables = validateWorldVariableRegistryV1({
    constructor: { kind: 'flag', name: '已开始', description: '', initial: false },
  })
  expect(() => assertProjectSaveValid(state)).not.toThrow()
})
