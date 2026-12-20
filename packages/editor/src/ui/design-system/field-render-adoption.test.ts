import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import {
  deriveFieldAdoptionTruth,
  validateAdoption,
} from '../../../scripts/design-system-audit.mjs'
import { adoptionMatrix, pageFor } from '../__tests__/adoption-registry.js'

const here = dirname(fileURLToPath(import.meta.url))

test('field traversal follows React cloneElement through a field callback, not a shadowed alias', () => {
  const source = readFileSync(join(here, '../ScriptEditor.tsx'), 'utf8')
  const forwarded = source
    .replace('import { cloneElement,', 'import { cloneElement as copyField,')
    .replace('cloneElement(props.children, field)', 'copyField(props.children, field)')
  const shadowed = forwarded.replace(
    'copyField(props.children, field)',
    '((copyField) => copyField(props.children, field))(() => null)',
  )
  expect(shadowed).not.toBe(forwarded)
  const components = (script: string) =>
    deriveFieldAdoptionTruth({ 'ScriptEditor.tsx': script }, 'story/scripts')['story/scripts']!
      .components
  expect(components(forwarded)).toContain('EntityStateSelect.tsx')
  expect(components(shadowed)).not.toContain('EntityStateSelect.tsx')
})

test('counts only field owners that reach a component render result', () => {
  const matrix = adoptionMatrix()
  const projectSource = readFileSync(join(here, '../ProjectWorkbenchTab.tsx'), 'utf8')
  const overviewMarker = 'function ProjectOverviewPage(props: ProjectWorkbenchTabProps) {'
  const overviewReturn = '  return (\n    <>\n      <div className="outliner project-outliner">'
  const withTextOwner = structuredClone(matrix)
  pageFor(withTextOwner.pages, 'project/overview').owners.field += ' + DsTextInput'
  const mutateOverview = (transform: (source: string) => string): string => {
    const start = projectSource.indexOf(overviewMarker)
    expect(start).toBeGreaterThanOrEqual(0)
    const result = projectSource.slice(0, start) + transform(projectSource.slice(start))
    expect(result).not.toBe(projectSource)
    return result
  }

  const deadLocalOwner = mutateOverview((source) =>
    source.replace(
      overviewMarker,
      `${overviewMarker}\n  const deadOwner = <DsTextInput value="#fff" onChange={() => {}} />\n  void deadOwner`,
    ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': deadLocalOwner })).toContain(
    'project/overview field owner DsTextInput is not rendered by its routed field root',
  )

  const deadReturnedOwner = mutateOverview((source) =>
    source.replace(
      overviewReturn,
      '  return (\n    <>\n      {false && <DsTextInput value="#fff" onChange={() => {}} />}\n      <div className="outliner project-outliner">',
    ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': deadReturnedOwner }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const deadEarlyOwner = mutateOverview((source) =>
    source.replace(
      overviewMarker,
      `${overviewMarker}\n  if (false) return <DsTextInput value="#fff" onChange={() => {}} />`,
    ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': deadEarlyOwner })).toContain(
    'project/overview field owner DsTextInput is not rendered by its routed field root',
  )

  for (const blockingPrefix of [
    '  const blockRender = () => { while (true) {} }\n  blockRender()',
    '  (() => { while (true) {} })()',
    '  try { return null } finally {}',
    "  switch (props.page) { case 'startup': return null; default: return null }",
  ]) {
    const blockedRenderedOwner = mutateOverview((source) =>
      source
        .replace(overviewMarker, `${overviewMarker}\n${blockingPrefix}`)
        .replace(
          overviewReturn,
          '  return (\n    <>\n      <DsTextInput value="#fff" onChange={() => {}} />\n      <div className="outliner project-outliner">',
        ),
    )
    expect(
      validateAdoption(withTextOwner, {
        'ProjectWorkbenchTab.tsx': blockedRenderedOwner,
      }),
    ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')
  }

  const liveBoundOwner = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const liveOwner = <DsTextInput value="#fff" onChange={() => {}} />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {liveOwner}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': liveBoundOwner })).toEqual([])

  const liveHelperOwner = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const LiveOwner = () => <DsTextInput value="#fff" onChange={() => {}} />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <LiveOwner />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': liveHelperOwner })).toEqual(
    [],
  )

  const liveMemoOwner = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const memoOwner = useMemo(() => <DsTextInput value="#fff" onChange={() => {}} />, [])`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {memoOwner}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': liveMemoOwner })).toEqual([])

  const reboundOwner = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  let rebound = <DsTextInput value="#fff" onChange={() => {}} />\n  rebound = <div />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {rebound}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': reboundOwner })).toContain(
    'project/overview field owner DsTextInput is not rendered by its routed field root',
  )

  const deadBranchBinding = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  if (false) { var branchOwner = <DsTextInput value="#fff" onChange={() => {}} /> }`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {branchOwner}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': deadBranchBinding }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const staticFalseBinding = mutateOverview((source) =>
    source
      .replace(overviewMarker, `${overviewMarker}\n  const OFF = false`)
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {OFF && <DsTextInput value="#fff" onChange={() => {}} />}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': staticFalseBinding }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const staticFalseHelperArgument = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const renderMaybe = (show: boolean) =>\n    show && <DsTextInput value="#fff" onChange={() => {}} />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {renderMaybe(false)}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': staticFalseHelperArgument,
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const staticFalseComponentProp = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const MaybeOwner = (candidate: { show: boolean }) =>\n    candidate.show && <DsTextInput value="#fff" onChange={() => {}} />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <MaybeOwner show={false} />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': staticFalseComponentProp,
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const destructuredComponentProp = (show: boolean) =>
    mutateOverview((source) =>
      source
        .replace(
          overviewMarker,
          `${overviewMarker}\n  const MaybeOwner = (candidate: { show: boolean }) => {\n    const { show } = candidate\n    return show && <DsTextInput value="#fff" onChange={() => {}} />\n  }`,
        )
        .replace(
          overviewReturn,
          `  return (\n    <>\n      <MaybeOwner show={${show}} />\n      <div className="outliner project-outliner">`,
        ),
    )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': destructuredComponentProp(false),
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': destructuredComponentProp(true),
    }),
  ).toEqual([])

  const nestedDestructuredProp = (show: boolean) =>
    mutateOverview((source) =>
      source
        .replace(
          overviewMarker,
          `${overviewMarker}\n  const MaybeOwner = (candidate: { config: { show: boolean } }) => {\n    const { config: { show } } = candidate\n    return show && <DsTextInput value="#fff" onChange={() => {}} />\n  }`,
        )
        .replace(
          overviewReturn,
          `  return (\n    <>\n      <MaybeOwner config={{ show: ${show} }} />\n      <div className="outliner project-outliner">`,
        ),
    )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': nestedDestructuredProp(false),
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': nestedDestructuredProp(true),
    }),
  ).toEqual([])

  const switchedComponentProp = (mode: 'hide' | 'show') =>
    mutateOverview((source) =>
      source
        .replace(
          overviewMarker,
          `${overviewMarker}\n  const MaybeOwner = (candidate: { mode: string }) => {\n    switch (candidate.mode) {\n      case 'show': return <DsTextInput value="#fff" onChange={() => {}} />\n      default: return null\n    }\n  }`,
        )
        .replace(
          overviewReturn,
          `  return (\n    <>\n      <MaybeOwner mode="${mode}" />\n      <div className="outliner project-outliner">`,
        ),
    )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': switchedComponentProp('hide'),
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': switchedComponentProp('show'),
    }),
  ).toEqual([])

  const nullishComponentProp = (fallback: 'fixed' | 'null') =>
    mutateOverview((source) =>
      source
        .replace(
          overviewMarker,
          `${overviewMarker}\n  const MaybeOwner = (candidate: { fallback: ReactNode }) =>\n    candidate.fallback ?? <DsTextInput value="#fff" onChange={() => {}} />`,
        )
        .replace(
          overviewReturn,
          `  return (\n    <>\n      <MaybeOwner fallback={${fallback === 'null' ? 'null' : "'fixed'"}} />\n      <div className="outliner project-outliner">`,
        ),
    )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': nullishComponentProp('fixed'),
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': nullishComponentProp('null'),
    }),
  ).toEqual([])

  const optionalComponentProp = (config: 'null' | 'show') =>
    mutateOverview((source) =>
      source
        .replace(
          overviewMarker,
          `${overviewMarker}\n  const MaybeOwner = (candidate: { config: { show: boolean } | null }) =>\n    candidate.config?.show && <DsTextInput value="#fff" onChange={() => {}} />`,
        )
        .replace(
          overviewReturn,
          `  return (\n    <>\n      <MaybeOwner config={${config === 'null' ? 'null' : '{ show: true }'}} />\n      <div className="outliner project-outliner">`,
        ),
    )
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': optionalComponentProp('null'),
    }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')
  expect(
    validateAdoption(withTextOwner, {
      'ProjectWorkbenchTab.tsx': optionalComponentProp('show'),
    }),
  ).toEqual([])

  const missingOptionalProp = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const MaybeOwner = (candidate: { show?: boolean }) =>\n    candidate.show && <DsTextInput value="#fff" onChange={() => {}} />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <MaybeOwner />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': missingOptionalProp }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const shadowedOwner = mutateOverview((source) =>
    source
      .replace(overviewMarker, `${overviewMarker}\n  const DsTextInput = (_props: unknown) => null`)
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <DsTextInput value="#fff" onChange={() => {}} />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': shadowedOwner })).toContain(
    'project/overview field owner DsTextInput is not rendered by its routed field root',
  )

  const hoistedVarShadow = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  if (false) { var DsTextInput = (_props: unknown) => null }`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <DsTextInput value="#fff" onChange={() => {}} />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': hoistedVarShadow }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const shadowedConsumer = mutateOverview((source) =>
    source
      .replace(overviewMarker, `${overviewMarker}\n  const DsCard = (_props: unknown) => null`)
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <DsCard><DsTextInput value="#fff" onChange={() => {}} /></DsCard>\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': shadowedConsumer }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const shadowedFragment = mutateOverview((source) =>
    source
      .replace(overviewMarker, `${overviewMarker}\n  const Fragment = (_props: unknown) => null`)
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <Fragment><DsTextInput value="#fff" onChange={() => {}} /></Fragment>\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': shadowedFragment }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const parameterShadow = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const MaybeOwner = ({ DsTextInput }: { DsTextInput: unknown }) =>\n    <DsTextInput value="#fff" onChange={() => {}} />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <MaybeOwner DsTextInput="div" />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': parameterShadow })).toContain(
    'project/overview field owner DsTextInput is not rendered by its routed field root',
  )

  const nestedLiveBinding = mutateOverview((source) =>
    source.replace(
      overviewMarker,
      `${overviewMarker}\n  if (Math.random() > 0.5) {\n    const nestedOwner = <DsTextInput value="#fff" onChange={() => {}} />\n    return nestedOwner\n  }`,
    ),
  )
  expect(validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': nestedLiveBinding })).toEqual(
    [],
  )

  const nativeFunctionChild = mutateOverview((source) =>
    source.replace(
      overviewReturn,
      '  return (\n    <>\n      <div>{() => <DsTextInput value="#fff" onChange={() => {}} />}</div>\n      <div className="outliner project-outliner">',
    ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': nativeFunctionChild }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const ignoredComponentProp = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const Sink = (_props: { decoy?: unknown }) => <div />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <Sink decoy={<DsTextInput value="#fff" onChange={() => {}} />} />\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': ignoredComponentProp }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const ignoredFunctionChild = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const EffectField = (_props: { children: () => unknown }) => <div />`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <EffectField>{() => <DsTextInput value="#fff" onChange={() => {}} />}</EffectField>\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': ignoredFunctionChild }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const consumedFunctionChild = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const RenderField = (candidate: { children: () => unknown }) => (\n    <div>{candidate.children()}</div>\n  )`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      <RenderField>{() => <DsTextInput value="#fff" onChange={() => {}} />}</RenderField>\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': consumedFunctionChild }),
  ).toEqual([])

  const objectSiblingDecoy = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const panels = { shown: null, dead: <DsTextInput value="#fff" onChange={() => {}} /> }`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {panels.shown}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': objectSiblingDecoy }),
  ).toContain('project/overview field owner DsTextInput is not rendered by its routed field root')

  const selectedObjectMember = mutateOverview((source) =>
    source
      .replace(
        overviewMarker,
        `${overviewMarker}\n  const panels = { shown: <DsTextInput value="#fff" onChange={() => {}} />, dead: null }`,
      )
      .replace(
        overviewReturn,
        '  return (\n    <>\n      {panels.shown}\n      <div className="outliner project-outliner">',
      ),
  )
  expect(
    validateAdoption(withTextOwner, { 'ProjectWorkbenchTab.tsx': selectedObjectMember }),
  ).toEqual([])
}, 60_000)

test('keeps project field ownership route-aware inside the shared workbench file', () => {
  const matrix = adoptionMatrix()
  const startup = pageFor(matrix.pages, 'project/startup')
  const entrypoint = pageFor(matrix.pages, 'project/entrypoint')

  expect(entrypoint.owners.field).toContain('DsAddPickerDialog')

  const borrowedOwner = structuredClone(matrix)
  pageFor(borrowedOwner.pages, 'project/startup').owners.field = 'DsFieldGroup + DsAddPickerDialog'
  expect(validateAdoption(borrowedOwner)).toContain(
    'project/startup field owner DsAddPickerDialog is not rendered by its routed field root',
  )

  const omittedOwner = structuredClone(matrix)
  pageFor(omittedOwner.pages, 'project/entrypoint').owners.field =
    'DsFieldGroup + DsDraftTextField + DsSelectField'
  expect(validateAdoption(omittedOwner)).toContain(
    'project/entrypoint renders unregistered field/control owner DsAddPickerDialog',
  )

  const wrongRoute = structuredClone(matrix)
  pageFor(wrongRoute.pages, 'project/startup').ownerEvidence.field = [
    { source: 'ProjectWorkbenchTab.tsx', component: 'EntryPointEditor' },
  ]
  expect(validateAdoption(wrongRoute)).toContain(
    'project/startup field evidence must exactly match routed roots ProjectWorkbenchTab.tsx@ProjectStartupPage',
  )

  const missingScope = structuredClone(matrix)
  pageFor(missingScope.pages, 'project/startup').ownerEvidence.field = [
    { source: 'ProjectWorkbenchTab.tsx', component: 'MissingStartupPage' },
  ]
  expect(validateAdoption(missingScope)).toContain(
    'project/startup field evidence must exactly match routed roots ProjectWorkbenchTab.tsx@ProjectStartupPage',
  )
  expect(startup.ownerEvidence.field).toEqual([
    { source: 'ProjectWorkbenchTab.tsx', component: 'ProjectStartupPage' },
  ])
}, 15_000)

test('follows registered cross-file components and rejects page wrappers as field owners', () => {
  const matrix = adoptionMatrix()

  const hiddenAudioOwners = structuredClone(matrix)
  const music = pageFor(hiddenAudioOwners.pages, 'asset/music')
  music.ownerEvidence.field = [{ source: 'MusicTab.tsx', component: 'MusicTab' }]
  music.owners.field = 'AudioAssetWorkbench'
  expect(validateAdoption(hiddenAudioOwners)).toContain(
    'asset/music field owner AudioAssetWorkbench is not a governed field/control owner',
  )

  const omittedCrossFileOwner = structuredClone(matrix)
  pageFor(omittedCrossFileOwner.pages, 'asset/music').owners.field = 'MediaAssetNameField'
  expect(validateAdoption(omittedCrossFileOwner)).toContain(
    'asset/music renders unregistered field/control owner DsReadoutList',
  )

  const pageWrapper = structuredClone(matrix)
  const entrypoint = pageFor(pageWrapper.pages, 'project/entrypoint')
  entrypoint.ownerEvidence.field.push({
    source: 'EntryPointTab.tsx',
    component: 'EntryPointTab',
  })
  entrypoint.owners.field = 'ProjectWorkbenchTab'
  expect(validateAdoption(pageWrapper)).toContain(
    'project/entrypoint field owner ProjectWorkbenchTab is not a governed field/control owner',
  )
})

test('rejects borrowed owners, omitted route branches, and N/A used to hide live fields', () => {
  const matrix = adoptionMatrix()

  const startupBorrow = structuredClone(matrix)
  const startup = pageFor(startupBorrow.pages, 'project/startup')
  startup.ownerEvidence.field.push({
    source: 'ProjectWorkbenchTab.tsx',
    component: 'EntryPointEditor',
  })
  startup.owners.field += ' + DsAddPickerDialog'
  expect(validateAdoption(startupBorrow)).toEqual(
    expect.arrayContaining([
      'project/startup field evidence must exactly match routed roots ProjectWorkbenchTab.tsx@ProjectStartupPage',
      'project/startup field owner DsAddPickerDialog is not rendered by its routed field root',
    ]),
  )

  const hiddenMusic = structuredClone(matrix)
  const music = pageFor(hiddenMusic.pages, 'asset/music')
  music.components = music.components.filter((source) => source !== 'AudioAssetWorkbench.tsx')
  music.owners.field = 'N/A: pretend the routed workbench is read-only'
  expect(validateAdoption(hiddenMusic)).toEqual(
    expect.arrayContaining([
      'asset/music routed field source is not registered: AudioAssetWorkbench.tsx',
      expect.stringMatching(/^asset\/music field owner is N\/A but renders /),
    ]),
  )

  const borrowedStampDialog = structuredClone(matrix)
  pageFor(borrowedStampDialog.pages, 'map/stamp').owners.field += ' + DsFieldGroup'
  expect(validateAdoption(borrowedStampDialog)).toContain(
    'map/stamp field owner DsFieldGroup is not rendered by its routed field root',
  )

  const missingSpriteBranch = structuredClone(matrix)
  pageFor(missingSpriteBranch.pages, 'asset/sprite').ownerEvidence.field = [
    { source: 'WorldSpriteLibrary.tsx', component: 'WorldSpriteLibrary' },
  ]
  expect(validateAdoption(missingSpriteBranch)).toContain(
    'asset/sprite field evidence must exactly match routed roots BattleSpriteLibrary.tsx@BattleSpriteLibrary, WorldSpriteLibrary.tsx@WorldSpriteLibrary',
  )

  const borrowedSceneSource = structuredClone(matrix)
  pageFor(borrowedSceneSource.pages, 'scene/workspace').ownerEvidence.field = [
    { source: 'ScriptEditor.tsx', component: 'CanonicalScriptBodyEditor' },
  ]
  expect(validateAdoption(borrowedSceneSource)).toContain(
    'scene/workspace field evidence must exactly match routed roots App.tsx@App',
  )

  const borrowedProjectOwner = structuredClone(matrix)
  const sceneField = pageFor(borrowedProjectOwner.pages, 'scene/workspace')
  expect(sceneField.owners.field).not.toContain('DsColorInput')
  sceneField.owners.field += ' + DsColorInput'
  expect(validateAdoption(borrowedProjectOwner)).toContain(
    'scene/workspace field owner DsColorInput is not rendered by its routed field root',
  )

  const dataEntrypoint = structuredClone(matrix)
  pageFor(dataEntrypoint.pages, 'project/entrypoint').ownerEvidence.field = [
    { source: 'EntryPointTab.tsx', component: 'EntryPointTab' },
  ]
  expect(validateAdoption(dataEntrypoint)).toContain(
    'project/entrypoint field evidence must exactly match routed roots ProjectWorkbenchTab.tsx@EntryPointEditor',
  )
}, 15_000)

test('requires an explanation when field ownership is not applicable', () => {
  const matrix = adoptionMatrix()
  const synthetic = structuredClone(matrix)
  pageFor(synthetic.pages, 'story/events').owners.field = 'N/A:'
  expect(validateAdoption(synthetic)).toContain(
    'story/events field owner N/A must include an explanation',
  )
})

test('rejects field owners that are not rendered by the registered page scope', () => {
  const matrix = adoptionMatrix()
  const synthetic = structuredClone(matrix)
  pageFor(synthetic.pages, 'scene/workspace').owners.field = 'DsImaginaryFieldOwner'

  expect(validateAdoption(synthetic)).toEqual(
    expect.arrayContaining([
      'scene/workspace field owner DsImaginaryFieldOwner is not a governed field/control owner',
      'scene/workspace field owner DsImaginaryFieldOwner is not rendered by its routed field root',
    ]),
  )
})
