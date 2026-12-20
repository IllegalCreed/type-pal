import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { required } from '../__tests__/adoption-registry.js'
import { uiRoot } from '../__tests__/field-layout-source.js'
import {
  checkRegisteredRoutes,
  validateInspectorOwnership,
} from '../__tests__/inspector-ownership.js'

function edit(source: string, ...changes: [string | RegExp, string][]) {
  let result = source
  for (const [pattern, replacement] of changes) {
    const updated = result.replace(pattern, replacement)
    expect(updated !== result, `fixture no longer matches ${pattern}`).toBe(true)
    result = updated
  }
  return result
}

test('registered hosts and detached grids are reachable under real Inspectors', () => {
  checkRegisteredRoutes(validateInspectorOwnership())
}, 30_000)

const app = readFileSync(join(uiRoot, 'App.tsx'), 'utf8')
const stamp = readFileSync(join(uiRoot, 'StampLibraryTab.tsx'), 'utf8')

test('a fake host, wrong import, or a nested namesake cannot authorize a scene Inspector', () => {
  const missingHost = edit(app, [/<DsInspectorHost\b/g, '<div'], [/<\/DsInspectorHost>/g, '</div>'])
  expect(() => validateInspectorOwnership({ 'App.tsx': missingHost })).toThrow(
    /must own a real DsInspectorHost/,
  )
  const counterfeit = edit(
    app,
    ['  DsInspectorHost,\n', ''],
    [
      'export function App(',
      'function DsInspectorHost(props: { children?: ReactNode }) { return <main>{props.children}</main> }\n\nexport function App(',
    ],
  )
  expect(() => validateInspectorOwnership({ 'App.tsx': counterfeit })).toThrow(
    /DsInspectorHost must resolve to its canonical design-system export/,
  )
  const unrelated = edit(app, [
    /from '\.\/design-system\/index\.js'/g,
    "from './fake-design-system.js'",
  ])
  expect(() => validateInspectorOwnership({ 'App.tsx': unrelated })).toThrow(
    /must resolve to its canonical design-system export/,
  )
  const scene = required(
    /function SceneEntityInspectorTabs\([\s\S]*?(?=function EntityPropertiesInspector\()/.exec(
      app,
    )?.[0],
    'scene tabs',
  )
  const misplaced = edit(
    scene,
    ['<DsInspectorHost className="scene-entity-inspector">', '<div>'],
    ['</DsInspectorHost>', '</div>'],
  )
  const decoy =
    edit(app, [scene, misplaced]) +
    `
function UnusedInspectorDecoy() {
  function SceneEntityInspectorTabs() {
    return <DsInspectorHost><DsInspectorTabs id="decoy" label="decoy" items={[]} activeId="decoy" onChange={() => {}} /></DsInspectorHost>
  }
  return <SceneEntityInspectorTabs />
}`
  expect(() => validateInspectorOwnership({ 'App.tsx': decoy })).toThrow(
    /SceneEntityInspectorTabs must own a real DsInspectorHost/,
  )
  const battle = edit(
    readFileSync(join(uiRoot, 'BattleSpriteLibrary.tsx'), 'utf8'),
    [/<DsInspectorTabs\b/g, '<div'],
    [/<DsInspectorHost\b/g, '<div'],
    [/<\/DsInspectorHost>/g, '</div>'],
  )
  expect(() => validateInspectorOwnership({ 'BattleSpriteLibrary.tsx': battle })).toThrow(
    /must own a real DsInspectorHost/,
  )
}, 30_000)

test('an owner with a legitimate caller can also escape the Inspector through an alias', () => {
  for (const owner of ['EntityPropertiesInspector', 'EntityBehaviorInspector']) {
    for (const expr of [owner, `React.memo(${owner})`]) {
      const outside = edit(
        app,
        ['export function App(', `const Unsafe = ${expr}\n\nexport function App(`],
        [
          '\n            <DsInspectorHost',
          '\n            <Unsafe />\n\n            <DsInspectorHost',
        ],
      )
      expect(() => validateInspectorOwnership({ 'App.tsx': outside })).toThrow(
        new RegExp(`${owner}:\\d+ can render outside a real Inspector host`),
      )
    }
  }
})

test('the actual stamp properties grid must be the portal child and use the host prop', () => {
  const template = readFileSync(join(uiRoot, 'StampContentEditor.tsx'), 'utf8')
  const portal = '<DsInspectorPortal host={props.propertiesHost}>{properties}</DsInspectorPortal>'
  const missing = edit(template, [
    portal,
    '<>{properties}<span hidden>{"<DsInspectorPortal"}</span></>',
  ])
  expect(() => validateInspectorOwnership({ 'StampContentEditor.tsx': missing })).toThrow(
    /outside a real Inspector host|must use one real DsInspectorPortal/,
  )
  const decoy = edit(template, [
    portal,
    '<><DsInspectorPortal host={props.propertiesHost}><span /></DsInspectorPortal><DsInspectorPortal host={document.body}>{properties}</DsInspectorPortal></>',
  ])
  expect(() => validateInspectorOwnership({ 'StampContentEditor.tsx': decoy })).toThrow(
    /governed portal host must come from an explicit component prop/,
  )
})

const refNode = '<div ref={bindPropertiesHost} className="stamp-inspector-properties-host" />'
const detached = '<div className="stamp-inspector-properties-host" />'
const forward = '(node: HTMLDivElement | null) => setPropertiesHost(node)'
const neverBranch = () =>
  edit(stamp, ['}) {\n  const {', '}) {\n  const base = false\n  const never = !!base\n  const {'])
function checkHost(source: string) {
  return validateInspectorOwnership({ 'StampLibraryTab.tsx': source })
}

test('the stamp panel must forward its DOM node through a live ref in items.panel', () => {
  for (const source of [
    edit(stamp, [forward, '(node: HTMLDivElement | null) => setPropertiesHost(null)']),
    edit(stamp, [
      forward,
      '(node: HTMLDivElement | null) => { if (false) setPropertiesHost(node); setPropertiesHost(null) }',
    ]),
    edit(
      stamp,
      ["label: '属性',", 'label: <div ref={bindPropertiesHost}>属性</div>,'],
      [refNode, detached],
    ),
    edit(stamp, [refNode, '<RefSink ref={bindPropertiesHost} />']),
    edit(
      neverBranch(),
      [
        '<main className="center stamp-center">',
        '<div ref={bindPropertiesHost} />\n\n      <main className="center stamp-center">',
      ],
      [refNode, `{never && ${refNode}}${detached}`],
    ),
  ])
    expect(() => checkHost(source)).toThrow(/must attach propertiesHost state/)
}, 30_000)

test('every live stamp editor must receive its own real inspector host', () => {
  const panel = required(
    /<StampContentEditor\b[\s\S]*?\/>/.exec(stamp)?.[0],
    'stamp template render',
  )
  const outside = edit(panel, ['propertiesHost={propertiesHost}', 'propertiesHost={document.body}'])
  const two = edit(stamp, [panel, `<>{editorTemplate ? (${outside}) : null}${panel}</>`])
  expect(() => checkHost(two)).toThrow(/must attach propertiesHost state/)
  const badLive = edit(neverBranch(), [panel, `<>{never && ${panel}}${outside}</>`])
  expect(() => checkHost(badLive)).toThrow(/must attach propertiesHost state/)
  const badDead = edit(neverBranch(), [panel, `<>{never && ${outside}}${panel}</>`])
  expect(() => checkHost(badDead)).not.toThrow()
})
