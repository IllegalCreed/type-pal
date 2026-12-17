import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { register } from 'tsx/esm/api'

async function observers(t, engine) {
  const previous = process.env.Q2_DEFEAT_ENGINE
  const loader = register({ namespace: `dragon-pillar-${engine}` })
  t.after(async () => {
    if (previous === undefined) delete process.env.Q2_DEFEAT_ENGINE
    else process.env.Q2_DEFEAT_ENGINE = previous
    await loader.unregister()
  })
  process.env.Q2_DEFEAT_ENGINE = engine
  const { default: config } = await loader.import(
    './dragon-pillar/dragon-world-foreground.config.mts',
    import.meta.url,
  )
  const names = [
    'scripted-defeat-observation',
    'q2-dragon-pillar-world-observer',
    'q2-cliff-sage-foreground',
  ]
  const hooks = config.plugins.filter(({ name }) => names.includes(name))
  assert.deepEqual(
    hooks.map(({ name }) => name),
    names,
  )
  return hooks
}

test('Game search and proximity each emit exactly one contact through the complete pillar plugin chain', async (t) => {
  const path = fileURLToPath(
    new URL('../../packages/game/src/core/scene-system.ts', import.meta.url),
  )
  let code = await readFile(path, 'utf8')
  for (const hook of await observers(t, 'game'))
    code = (await hook.transform(code, `${path}?t=1`))?.code ?? code
  const handlers = code.split('globalThis.__defeat?.gameContact(gs, npc)')
  assert.equal(handlers.length - 1, 2)
  assert.match(handlers[0], /if \(loadEventFromNpc\(gs, npc\)\) \{\s*$/)
  assert.match(
    handlers[1],
    /loadEventFromNpc\(gs, npc\)\s*if \(gs.eventCursor\?\.triggerOwnerId === npc.id\)\s*$/,
  )
})

test('neither pillar nor cliff observer instruments the same Reforge file from another checkout', async (t) => {
  const path = fileURLToPath(new URL('../../packages/reforge/src/main.ts', import.meta.url))
  const raw = await readFile(path, 'utf8')
  const foreign = []
  let current = raw
  for (const hook of await observers(t, 'reforge')) {
    if (await hook.transform(raw, `/other${path}`)) foreign.push(hook.name)
    current = (await hook.transform(current, `${path}?t=1`))?.code ?? current
  }
  assert.match(current, /__collapse\?\.reforgeComposited/)
  assert.match(current, /__sageForeground\?\.reveal/)
  assert.deepEqual(foreign, [])
})
