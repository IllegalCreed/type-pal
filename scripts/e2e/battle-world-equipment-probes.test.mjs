import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { register } from 'tsx/esm/api'
import ts from 'typescript'

async function observer(engine) {
  const loader = register({ namespace: `world-equip-${engine}` })
  const previous = process.env.Q2_WHIP_WORLD_ENGINE
  process.env.Q2_WHIP_WORLD_ENGINE = engine
  try {
    const { default: config } = await loader.import(
      './battle-weapon-world.config.mts',
      import.meta.url,
    )
    return config.plugins.find((plugin) => plugin.name === 'q2-world-equip-observe')
  } finally {
    if (previous === undefined) delete process.env.Q2_WHIP_WORLD_ENGINE
    else process.env.Q2_WHIP_WORLD_ENGINE = previous
    await loader.unregister()
  }
}

const sourcePath = (path) => fileURLToPath(new URL(`../../packages/${path}.ts`, import.meta.url))

test('equipment routes bind each native producer and reject duplicate observation', async () => {
  const producers = {
    game: [
      'shell/bootstrap',
      'present/menu/draw-equip',
      'present/present',
      'core/menu/menu-driver',
      'core/event-opcode-player',
    ],
    reforge: ['main', 'menu/menu-session', 'menu/equip-box'],
  }
  for (const [engine, modules] of Object.entries(producers)) {
    const plugin = await observer(engine)
    for (const name of modules) {
      const file = sourcePath(`${engine}/src/${name}`)
      const native = await readFile(file, 'utf8')
      assert.equal(plugin.transform(native, `/another-checkout/${file}`), null)
      const observed = plugin.transform(native, `${file}?t=1`)
      assert.match(observed, /__worldEquipment(?:Read|Evidence)/, file)
      assert.throws(() => plugin.transform(observed, file), /instrumented twice/, file)
    }
  }
})

test('the native Reforge panel records the selected wearer and the values actually drawn', async (t) => {
  const plugin = await observer('reforge')
  const file = sourcePath('reforge/src/menu/equip-box')
  const native = await readFile(file, 'utf8')
  const transformed = plugin.transform(native, file)
  // A different role in the stat call must not be reported as the selected wearer.
  const wrongStats = native.replace(
    /effectiveStat\(\w+, stat, items\)/,
    'effectiveStat(world.party[0], stat, items)',
  )
  assert.throws(() => plugin.transform(wrongStats, file), /world equipment witness moved/)
  const loader = register({ namespace: 'equipment-menu' })
  t.after(() => loader.unregister())
  const content = await loader.import('../../packages/content/src/index.ts', import.meta.url)
  const { makeTestItems, makeTestWorld } = await loader.import(
    '../../packages/reforge/src/test-fixtures.ts',
    import.meta.url,
  )
  const { openEquipMenu, equipConfirmItem, equipMoveRole } = await loader.import(
    '../../packages/reforge/src/equip-menu-state.ts',
    import.meta.url,
  )
  const world = makeTestWorld()
  world.party.unshift({
    ...world.party[0],
    id: 'lin-yueru',
    template: 'lin-yueru',
    attack: 5,
    equipment: {},
  })
  const items = structuredClone(makeTestItems())
  items['166'] = {
    ...items['249'],
    id: '166',
    name: '木剑',
    equip: { ...items['249'].equip, slot: 'weapon' },
  }
  items['249'].equip.effects = [{ kind: 'statBonus', stat: 'attack', delta: 8 }]
  const state = equipMoveRole(equipConfirmItem(openEquipMenu(world, 'lin-yueru', items)), world, 1)
  const stats = []
  const drawn = []
  const paints = []
  const roles = []
  const context = {
    exports: {},
    require(name) {
      if (name === '@type-pal/content') return content
      if (name === './menu-box.js')
        return {
          SELECTED_COLORS: [[255, 203, 113]],
          drawSlicedBox() {},
          drawNumber() {},
          drawStatNumber(_ctx, value) {
            drawn.push(value)
          },
        }
      if (name === '../text/text-render.js') return { renderSpans() {} }
      if (name === './item-list.js') return { drawItemGridList: assert.fail }
      assert.fail(name)
    },
    __worldEquipmentEvidence: {
      begin() {},
      amount() {},
      roleName({ role, selected }) {
        if (selected) roles.push(role)
      },
      stat(value) {
        stats.push(value)
        return value
      },
      draw({ selected, role, equipment }) {
        paints.push([selected, role, ...equipment])
      },
      present(read) {
        assert.equal(read(), 'panel')
      },
    },
  }
  const code = ts.transpileModule(transformed, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  })
  assert.deepEqual(code.diagnostics, [])
  vm.runInNewContext(code.outputText, context)
  const draw = (selection) =>
    context.exports.drawEquipMenu(
      { canvas: { width: 320, height: 200 }, getImageData: () => 'panel' },
      selection,
      world,
      { numsCyan: [null, {}] },
      {},
      0,
      {},
      items,
    )
  draw(state)
  assert.deepEqual(roles, ['li-xiaoyao'])
  assert.deepEqual(paints, [['267', 'li-xiaoyao', '', '', '', '166', '', '249']])
  assert.deepEqual(stats, [41, 20, 32, 28, 32])
  assert.deepEqual(drawn, stats)
  draw({ ...state, casterId: 'departed' })
  assert.equal(paints.length, 1)
})
