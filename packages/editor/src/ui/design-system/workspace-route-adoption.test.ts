import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import {
  deriveFieldAdoptionTruth,
  deriveOverlayAdoptionTruth,
  validateAdoption,
  validateWorkspaceConnectors,
} from '../../../scripts/design-system-audit.mjs'
import { adoptionMatrix, required } from '../__tests__/adoption-registry.js'

const here = dirname(fileURLToPath(import.meta.url))

test('simulator keeps its canonical workspace and directory forwarding under the same route gate', () => {
  const matrix = adoptionMatrix()
  const source = readFileSync(join(here, '../App.tsx'), 'utf8')
  const needle = "location.subpage as 'plans' | 'allies' | 'enemies' | 'bags'"
  expect(source.split(needle)).toHaveLength(2)
  expect(validateAdoption(matrix, { 'App.tsx': source.replace(needle, "'plans'") })).toContain(
    'App.tsx simulator must forward the current directory',
  )
  expect(
    matrix.pages
      .filter((page) => page.registry.startsWith('simulator/'))
      .map((page) => page.registry)
      .sort(),
  ).toEqual(['simulator/allies', 'simulator/bags', 'simulator/enemies', 'simulator/plans'])
})
test('requires App connectors to render the canonical workspace dispatchers', () => {
  expect(validateWorkspaceConnectors()).toEqual([])
  const connectorSource = readFileSync(join(here, '../ConnectedEditorPages.tsx'), 'utf8')
  const appSource = readFileSync(join(here, '../App.tsx'), 'utf8')
  const brokenProjectConnector = connectorSource.replace('<ProjectWorkbenchTab', '<ActorMode')
  expect(brokenProjectConnector).not.toBe(connectorSource)
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': brokenProjectConnector,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench must directly render exactly one canonical project dispatcher ProjectWorkbenchTab.tsx@ProjectWorkbenchTab; received 0',
  )

  const shadowedProjectDispatcher = connectorSource.replace(
    'export function ConnectedProjectWorkbench(props: ConnectedProjectWorkbenchProps) {',
    'export function ConnectedProjectWorkbench(props: ConnectedProjectWorkbenchProps) {\n  const ProjectWorkbenchTab = () => <div />',
  )
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': shadowedProjectDispatcher,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench must directly render exactly one canonical project dispatcher ProjectWorkbenchTab.tsx@ProjectWorkbenchTab; received 0',
  )

  const shadowedAppDispatcher = appSource.replace(
    '}) {\n  const { session, project } = props',
    '}) {\n  const ConnectedDataMode = () => <div />\n  const { session, project } = props',
  )
  expect(shadowedAppDispatcher).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': shadowedAppDispatcher })).toContain(
    'App.tsx has no canonical initial-state/simulator/map/actor/project/data route chain',
  )

  const forgedActiveSubpage = appSource.replace(
    'const activeSubpage = editorSubpage(location)',
    "const activeSubpage = { kind: 'project', projectPage: 'overview' } as const",
  )
  expect(validateWorkspaceConnectors({ 'App.tsx': forgedActiveSubpage })).toContain(
    'App.tsx activeSubpage must come from canonical editorSubpage(location)',
  )

  const forgedMissingTarget = appSource.replace(
    'const objectTargetMissing = editorObjectTargetMissing(state, location, scriptState.sharedScripts)',
    'const objectTargetMissing = true',
  )
  expect(forgedMissingTarget).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': forgedMissingTarget })).toContain(
    'App.tsx objectTargetMissing must come from canonical editorObjectTargetMissing inputs',
  )

  const forgedProjectPage = connectorSource.replace(
    'const { derivedStore, scriptSession, session, page, ...staticProps } = props',
    "const { derivedStore, scriptSession, session, ...staticProps } = props\n  const page = 'overview'",
  )
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': forgedProjectPage,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench must derive staticProps and page from one canonical props destructure',
  )

  const forgedStaticProps = connectorSource.replace(
    'const { derivedStore, scriptSession, session, tab, ...staticProps } = props',
    'const { derivedStore, scriptSession, session, tab } = props\n  const staticProps = {}',
  )
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': forgedStaticProps,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedDataMode must derive staticProps and tab from one canonical props destructure',
  )

  const hardcodedProjectPage = connectorSource.replace('page={page}', 'page="overview"')
  expect(hardcodedProjectPage).not.toBe(connectorSource)
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': hardcodedProjectPage,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench must forward page={page} to ProjectWorkbenchTab',
  )

  const decoyProjectPage = brokenProjectConnector.replace(
    'return (\n    <ActorMode',
    'const decoy = false ? <ProjectWorkbenchTab {...staticProps} page={props.page} /> : null\n  return (\n    <ActorMode',
  )
  expect(decoyProjectPage).not.toBe(brokenProjectConnector)
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': decoyProjectPage,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench must directly render exactly one canonical project dispatcher ProjectWorkbenchTab.tsx@ProjectWorkbenchTab; received 0',
  )

  const hardcodedDataTab = connectorSource.replace('tab={tab}', 'tab="item"')
  expect(hardcodedDataTab).not.toBe(connectorSource)
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': hardcodedDataTab,
    }),
  ).toContain('ConnectedEditorPages.tsx@ConnectedDataMode must forward tab={tab} to DataMode')

  const decoyDataTab = hardcodedDataTab.replace(
    'return (\n    <DataMode',
    'const decoy = false ? <DataMode {...staticProps} tab={tab} /> : null\n  return (\n    <DataMode',
  )
  expect(decoyDataTab).not.toBe(hardcodedDataTab)
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': decoyDataTab,
    }),
  ).toContain('ConnectedEditorPages.tsx@ConnectedDataMode must forward tab={tab} to DataMode')

  const wrongAppProjectPage = appSource.replace(
    'page={activeSubpage.projectPage}',
    'page="overview"',
  )
  expect(wrongAppProjectPage).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': wrongAppProjectPage })).toContain(
    'App must pass page={activeSubpage.projectPage} to ConnectedProjectWorkbench',
  )

  const decoyProjectForward = wrongAppProjectPage.replace(
    '</section>\n  )',
    '{false ? <ConnectedProjectWorkbench page={activeSubpage.projectPage} /> : null}</section>\n  )',
  )
  expect(decoyProjectForward).not.toBe(wrongAppProjectPage)
  expect(validateWorkspaceConnectors({ 'App.tsx': decoyProjectForward })).toContain(
    'App must pass page={activeSubpage.projectPage} to ConnectedProjectWorkbench',
  )

  const wrongAppDataTab = appSource.replace('tab={activeSubpage.dataPage}', 'tab="item"')
  expect(wrongAppDataTab).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': wrongAppDataTab })).toContain(
    'App must pass tab={activeSubpage.dataPage} to ConnectedDataMode',
  )

  const brokenLiveRoute = appSource.replace(
    "activeSubpage.kind === 'map'",
    "activeSubpage.kind.startsWith('map')",
  )
  const deadRouteChain = brokenLiveRoute.replace(
    '\n  return (\n    <div className="editor ds-form-scope"',
    `\n  const deadWorkspaceRoute = activeSubpage.kind === 'map'
    ? <MapMode />
    : activeSubpage.kind === 'actor'
      ? <ConnectedActorMode />
      : activeSubpage.kind === 'project' && activeSubpage.projectPage
        ? <ConnectedProjectWorkbench page={activeSubpage.projectPage} />
        : activeSubpage.kind === 'data' && activeSubpage.dataPage
          ? <ConnectedDataMode tab={activeSubpage.dataPage} />
          : <div />
  void deadWorkspaceRoute

  return (
    <div className="editor ds-form-scope"`,
  )
  expect(deadRouteChain).not.toBe(brokenLiveRoute)
  expect(validateWorkspaceConnectors({ 'App.tsx': deadRouteChain })).toContain(
    'App.tsx has no canonical initial-state/simulator/map/actor/project/data route chain',
  )

  const returnedDeadRoute = brokenLiveRoute.replace(
    '\n      <section\n        ref={bodyRef}',
    `\n      {false ? (
        activeSubpage.kind === 'map' ? <MapMode />
          : activeSubpage.kind === 'actor' ? <ConnectedActorMode />
            : activeSubpage.kind === 'project' && activeSubpage.projectPage
              ? <ConnectedProjectWorkbench page={activeSubpage.projectPage} />
              : activeSubpage.kind === 'data' && activeSubpage.dataPage
                ? <ConnectedDataMode tab={activeSubpage.dataPage} /> : <div />
      ) : null}

      <section
        ref={bodyRef}`,
  )
  expect(returnedDeadRoute).not.toBe(brokenLiveRoute)
  expect(validateWorkspaceConnectors({ 'App.tsx': returnedDeadRoute })).toContain(
    'App.tsx has no canonical initial-state/simulator/map/actor/project/data route chain',
  )

  const deadBodySection = appSource
    .replace(
      '\n      <section\n        ref={bodyRef}',
      '\n      {false && (\n      <section\n        ref={bodyRef}',
    )
    .replace(
      '\n      </section>\n\n      <EditorDiagnosticsBar',
      '\n      </section>\n      )}\n\n      <EditorDiagnosticsBar',
    )
  expect(deadBodySection).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': deadBodySection })).toContain(
    'App.tsx must render exactly one bodyRef workspace section; received 0',
  )

  const earlyAppReturn = appSource.replace(
    '}) {\n  const { session, project } = props',
    '}) {\n  if (true) return <div />\n  const { session, project } = props',
  )
  expect(earlyAppReturn).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': earlyAppReturn })).toContain(
    'App.tsx has a non-continuing path before its canonical rendered root',
  )

  const blockedByCalledHelper = appSource.replace(
    '  const { session, project } = props',
    '  const block = () => { while (true) {} }\n  block()\n  const { session, project } = props',
  )
  expect(blockedByCalledHelper).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': blockedByCalledHelper })).toContain(
    'App.tsx has a non-continuing path before its canonical rendered root',
  )

  const blockedByAliasedHelper = appSource.replace(
    '  const { session, project } = props',
    '  const block = () => { while (true) {} }\n  const run = block\n  run()\n  const { session, project } = props',
  )
  expect(blockedByAliasedHelper).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': blockedByAliasedHelper })).toContain(
    'App.tsx has a non-continuing path before its canonical rendered root',
  )

  const blockedByCapturedAlias = appSource.replace(
    '  const { session, project } = props',
    '  const block = () => { while (true) {} }\n  const run = block\n  { const block = () => {}; run() }\n  const { session, project } = props',
  )
  expect(validateWorkspaceConnectors({ 'App.tsx': blockedByCapturedAlias })).toContain(
    'App.tsx has a non-continuing path before its canonical rendered root',
  )

  const safeCapturedAlias = appSource.replace(
    '  const { session, project } = props',
    '  const block = () => {}\n  const run = block\n  { const block = () => { while (true) {} }; run() }\n  const { session, project } = props',
  )
  expect(validateWorkspaceConnectors({ 'App.tsx': safeCapturedAlias })).toEqual([])

  for (const delegatedBlock of [
    '  const block = () => { while (true) {} }\n  const run = () => block()\n  run()',
    '  const block = () => { while (true) {} }\n  const run = () => { return block() }\n  run()',
    '  const block = () => { while (true) {} }\n  const value = block()',
    '  const block = () => { while (true) {} }\n  if (block()) {}',
    '  (() => { while (true) {} })()',
    '  const state = { blocked: false }\n  const mutate = () => { state.blocked = true }\n  mutate()\n  while (state.blocked) {}',
  ]) {
    const blockedExpression = appSource.replace(
      '  const { session, project } = props',
      `${delegatedBlock}\n  const { session, project } = props`,
    )
    expect(validateWorkspaceConnectors({ 'App.tsx': blockedExpression })).toContain(
      'App.tsx has a non-continuing path before its canonical rendered root',
    )
  }

  for (const higherOrderBlock of [
    '  const block = () => { while (true) {} }\n  const invoke = (fn: () => void) => fn()\n  invoke(block)',
    '  const block = () => { while (true) {} }\n  const invoke = (fn: () => void) => { const run = fn; run() }\n  invoke(block)',
  ]) {
    const blockedCallback = appSource.replace(
      '  const { session, project } = props',
      `${higherOrderBlock}\n  const { session, project } = props`,
    )
    expect(validateWorkspaceConnectors({ 'App.tsx': blockedCallback })).toContain(
      'App.tsx has a non-continuing path before its canonical rendered root',
    )
  }

  const safeHigherOrderCall = appSource.replace(
    '  const { session, project } = props',
    '  const noop = () => {}\n  const invoke = (fn: () => void) => fn()\n  invoke(noop)\n  const { session, project } = props',
  )
  expect(validateWorkspaceConnectors({ 'App.tsx': safeHigherOrderCall })).toEqual([])

  const safeBareReturn = appSource.replace(
    '  const { session, project } = props',
    '  const run = () => { return }\n  run()\n  const { session, project } = props',
  )
  expect(validateWorkspaceConnectors({ 'App.tsx': safeBareReturn })).toEqual([])

  const deadShortCircuitCall = appSource.replace(
    '  const { session, project } = props',
    '  const block = () => { while (true) {} }\n  false && block()\n  const { session, project } = props',
  )
  expect(validateWorkspaceConnectors({ 'App.tsx': deadShortCircuitCall })).toEqual([])

  const missingSceneElseReturn = appSource.replace(
    '\n  }\n\n  const moveEntity =',
    '\n  } else return <div />\n\n  const moveEntity =',
  )
  expect(missingSceneElseReturn).not.toBe(appSource)
  expect(validateWorkspaceConnectors({ 'App.tsx': missingSceneElseReturn })).toContain(
    'App.tsx has a non-continuing path before its canonical rendered root',
  )

  const conditionalProjectConnector = connectorSource.replace(
    /export function ConnectedProjectWorkbench\(props: ConnectedProjectWorkbenchProps\) \{[\s\S]*?\n\}\n\ntype DataStateProps/,
    `export function ConnectedProjectWorkbench(props: ConnectedProjectWorkbenchProps) {
  const { page, ...staticProps } = props
  return false
    ? <ProjectWorkbenchTab {...staticProps} page={page} />
    : <ActorMode {...staticProps} />
}

type DataStateProps`,
  )
  expect(conditionalProjectConnector).not.toBe(connectorSource)
  expect(
    validateWorkspaceConnectors({
      'ConnectedEditorPages.tsx': conditionalProjectConnector,
    }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench must directly render exactly one canonical project dispatcher ProjectWorkbenchTab.tsx@ProjectWorkbenchTab; received 0',
  )

  const earlyProjectConnector = connectorSource.replace(
    'export function ConnectedProjectWorkbench(props: ConnectedProjectWorkbenchProps) {',
    'export function ConnectedProjectWorkbench(props: ConnectedProjectWorkbenchProps) {\n  if (true) return <ActorMode {...props} />',
  )
  expect(earlyProjectConnector).not.toBe(connectorSource)
  expect(
    validateWorkspaceConnectors({ 'ConnectedEditorPages.tsx': earlyProjectConnector }),
  ).toContain(
    'ConnectedEditorPages.tsx@ConnectedProjectWorkbench has a non-continuing path before its canonical rendered root',
  )
})

test('rejects dead helpers used to impersonate a live DataMode route', () => {
  const matrix = adoptionMatrix()
  const dataModeSource = readFileSync(join(here, '../DataMode.tsx'), 'utf8')

  const shadowedMusicDispatcher = dataModeSource.replace(
    '  const assetDiagnostics =',
    '  const MusicTab = () => <div />\n  const assetDiagnostics =',
  )
  expect(validateAdoption(matrix, { 'DataMode.tsx': shadowedMusicDispatcher })).toContain(
    'DataMode.tsx route music/default must have 1 reachable return(s) and exactly one imported dispatcher',
  )

  const forgedTab = dataModeSource
    .replace('    tab,\n', '')
    .replace(
      '  const assetDiagnostics =',
      "  const tab = 'item' as const\n  const assetDiagnostics =",
    )
  expect(validateAdoption(matrix, { 'DataMode.tsx': forgedTab })).toContain(
    'DataMode.tsx tab and spriteDomain must come from canonical props/state bindings',
  )

  const forgedSpriteDomain = dataModeSource.replace(
    "  const [spriteDomain, setSpriteDomain] = useState<'world' | 'battle'>(",
    "  const spriteDomain: 'world' | 'battle' = 'world'\n  const [, setSpriteDomain] = useState<'world' | 'battle'>(",
  )
  expect(forgedSpriteDomain).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': forgedSpriteDomain })).toContain(
    'DataMode.tsx tab and spriteDomain must come from canonical props/state bindings',
  )

  const helperMutatesTab = dataModeSource.replace(
    '  const assetDiagnostics =',
    "  const forceItem = () => { tab = 'item' }\n  forceItem()\n  const assetDiagnostics =",
  )
  expect(helperMutatesTab).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': helperMutatesTab })).toContain(
    'DataMode.tsx mutates a route discriminator before canonical routes',
  )
  const liveBranch = /\n {2}if \(tab === 'music'\) \{[\s\S]*?\n {2}\}\n\n {2}if \(tab === 'image'\)/
  const match = dataModeSource.match(liveBranch)
  expect(match).not.toBeNull()
  const deadHelper = required(match, 'live music branch')[0]
    .replace(/^\n {2}if/, '\n  const deadMusicRoute = () => {\n    if')
    .replace(/\n {2}\}\n\n {2}if \(tab === 'image'\)$/, "\n    }\n  }\n\n  if (tab === 'image')")
  const withoutLiveMusic = dataModeSource.replace(liveBranch, deadHelper)
  expect(withoutLiveMusic).not.toBe(dataModeSource)

  expect(validateAdoption(matrix, { 'DataMode.tsx': withoutLiveMusic })).toContain(
    'DataMode.tsx route appears after fallback control flow',
  )

  const deadMusicCondition = dataModeSource
    .replace("if (tab === 'music') {", "if (false && tab === 'music') {")
    .replace(
      "\n  if (tab === 'image') {",
      "\n  if (tab === 'music') { return <div /> }\n\n  if (tab === 'image') {",
    )
  expect(deadMusicCondition).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': deadMusicCondition })).toContain(
    'DataMode.tsx route appears after fallback control flow',
  )

  const deadCanonicalMusicReturn = dataModeSource.replace(
    "if (tab === 'music') {\n    return (",
    "if (tab === 'music') {\n    if (false) return (",
  )
  expect(deadCanonicalMusicReturn).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': deadCanonicalMusicReturn })).toContain(
    'DataMode.tsx route music/default must have 1 reachable return(s) and exactly one imported dispatcher',
  )

  const thrownMusicRoute = dataModeSource.replace(
    "if (tab === 'music') {\n    return (",
    "if (tab === 'music') {\n    throw new Error('blocked route')\n    return (",
  )
  expect(thrownMusicRoute).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': thrownMusicRoute })).toContain(
    'DataMode.tsx route music/default must have 1 reachable return(s) and exactly one imported dispatcher',
  )

  const blockedMusicRoute = dataModeSource.replace(
    "if (tab === 'music') {\n    return (",
    "if (tab === 'music') {\n    const block = () => { while (true) {} }\n    block()\n    return (",
  )
  expect(blockedMusicRoute).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': blockedMusicRoute })).toContain(
    'DataMode.tsx route music/default must have 1 reachable return(s) and exactly one imported dispatcher',
  )

  const partialMusicRoute = dataModeSource.replace(
    "if (tab === 'music') {\n    return (",
    "if (tab === 'music') {\n    if (Math.random() > 0.5) return (",
  )
  expect(partialMusicRoute).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': partialMusicRoute })).toContain(
    'DataMode.tsx route music/default must have 1 reachable return(s) and exactly one imported dispatcher',
  )

  const deadCanonicalScriptReturn = dataModeSource.replace(
    '    if (script) {',
    '    if (false && script) {',
  )
  expect(deadCanonicalScriptReturn).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': deadCanonicalScriptReturn })).toContain(
    'DataMode.tsx route scripts/default must have 2 reachable return(s) and exactly one imported dispatcher',
  )

  const earlyDataReturn = dataModeSource.replace(
    "\n  if (tab === 'enemy') {",
    "\n  if (true) return <div />\n\n  if (tab === 'enemy') {",
  )
  expect(earlyDataReturn).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': earlyDataReturn })).toContain(
    'DataMode.tsx has non-continuing setup before canonical routes',
  )

  const dominatedMusicReturn = dataModeSource.replace(
    "if (tab === 'music') {\n    return (",
    "if (tab === 'music') {\n    return <div />\n    return (",
  )
  expect(dominatedMusicReturn).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': dominatedMusicReturn })).toContain(
    'DataMode.tsx route music/default must have 1 reachable return(s) and exactly one imported dispatcher',
  )

  const blockedFallbackSetup = dataModeSource.replace(
    '  const unavailable =',
    '  const blockFallback = () => { while (true) {} }\n  blockFallback()\n  const unavailable =',
  )
  expect(blockedFallbackSetup).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': blockedFallbackSetup })).toContain(
    'DataMode.tsx has non-continuing fallback setup',
  )

  const blockedAliasedFallbackSetup = dataModeSource.replace(
    '  const unavailable =',
    '  const blockFallback = () => { while (true) {} }\n  const runFallback = blockFallback\n  runFallback()\n  const unavailable =',
  )
  expect(blockedAliasedFallbackSetup).not.toBe(dataModeSource)
  expect(validateAdoption(matrix, { 'DataMode.tsx': blockedAliasedFallbackSetup })).toContain(
    'DataMode.tsx has non-continuing fallback setup',
  )

  const projectSource = readFileSync(join(here, '../ProjectWorkbenchTab.tsx'), 'utf8')
  const duplicateProjectRoute = projectSource.replace(
    "if (props.page === 'startup') return <ProjectStartupPage {...props} />",
    "if (props.page === 'startup') return <ProjectStartupPage {...props} />\n  if (props.page === 'startup') return <ProjectStartupPage {...props} />",
  )
  expect(duplicateProjectRoute).not.toBe(projectSource)
  expect(validateAdoption(matrix, { 'ProjectWorkbenchTab.tsx': duplicateProjectRoute })).toContain(
    'ProjectWorkbenchTab.tsx has multiple top-level routes for startup',
  )

  const earlyProjectReturn = projectSource.replace(
    'export function ProjectWorkbenchTab(props: ProjectWorkbenchTabProps) {',
    'export function ProjectWorkbenchTab(props: ProjectWorkbenchTabProps) {\n  if (true) return <ProjectOverviewPage {...props} />',
  )
  expect(earlyProjectReturn).not.toBe(projectSource)
  expect(validateAdoption(matrix, { 'ProjectWorkbenchTab.tsx': earlyProjectReturn })).toContain(
    'ProjectWorkbenchTab.tsx has non-canonical top-level dispatcher statements',
  )
}, 15_000)

const matrix = adoptionMatrix()
test('each declared navigation page has its own identity before route lookup', () => {
  const source = readFileSync(join(here, '../editor-navigation.ts'), 'utf8')
  const overview = source.match(/^.*id: 'overview'.*projectPage: 'overview'.*$/m)?.[0]
  if (!overview) throw Error('project overview route not found')
  const duplicate = source.replace(overview, `${overview}\n${overview}`)
  expect(validateAdoption(matrix, { 'editor-navigation.ts': duplicate })).toContain(
    'editor-navigation.ts declares duplicate subpage project/overview',
  )
}, 30_000)

test('field and popup probes follow the supplied registry when a page is renamed', () => {
  const source = readFileSync(join(here, '../editor-navigation.ts'), 'utf8')
  const renamed = source
    .replace("defaultSubpage: 'overview'", "defaultSubpage: 'summary'")
    .replace("id: 'overview'", "id: 'summary'")
  expect(renamed).not.toBe(source)
  const overrides = { 'editor-navigation.ts': renamed }
  expect(deriveOverlayAdoptionTruth(overrides)['project/summary']?.components).toContain(
    'ProjectWorkbenchTab.tsx',
  )
  expect(
    deriveFieldAdoptionTruth(overrides, 'project/summary')['project/summary']?.evidence,
  ).toEqual([{ source: 'ProjectWorkbenchTab.tsx', component: 'ProjectOverviewPage' }])
}, 30_000)
