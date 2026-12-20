import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { validateActionGroupAdoption } from '../../../scripts/action-group-audit.mjs'

import manifest from './action-group-adoption.json' with { type: 'json' }

const here = dirname(fileURLToPath(import.meta.url))
const uiRoot = join(here, '..')

const source = (name: string): string => readFileSync(join(uiRoot, name), 'utf8')
const cloneManifest = () => structuredClone(manifest)

function unwrapActionGroup(value: string, opening: string): string {
  const start = value.indexOf(opening)
  const close = value.indexOf('</DsActionGroup>', start)
  if (start < 0 || close < 0) throw new Error(`missing ActionGroup fixture: ${opening}`)
  return `${value.slice(0, start)}${opening.replace('<DsActionGroup', '<span')}${value.slice(
    start + opening.length,
    close,
  )}</span>${value.slice(close + '</DsActionGroup>'.length)}`
}

describe('action group adoption gate', () => {
  test('closes all adopted groups and classifies every raw move-button surface', () => {
    expect(validateActionGroupAdoption(manifest)).toEqual([])
    expect(manifest.baseline).toEqual({
      groups: 20,
      moveButtons: 42,
      adoptedMoveButtons: 26,
      rawMoveButtons: 16,
      candidateSurfaces: 8,
    })
    expect(manifest.adopted).toHaveLength(20)
    expect(manifest.candidates).toHaveLength(8)
    expect(
      Object.fromEntries(
        ['equivalent-owner', 'deferred', 'N/A'].map((disposition) => [
          disposition,
          manifest.candidates.filter((entry) => entry.disposition === disposition).length,
        ]),
      ),
    ).toEqual({ 'equivalent-owner': 1, deferred: 7, 'N/A': 0 })
    expect(
      manifest.candidates.find((entry) => entry.id === 'project/startup-inventory/actions')
        ?.disposition,
    ).toBe('equivalent-owner')
  })

  test('verification must name a test inside the UI tree, even for a nonempty file', () => {
    const wrong = cloneManifest()
    wrong.adopted[0]!.verification = 'ShopTab.tsx'
    wrong.candidates[0]!.verification = '../ui/CasualtyEditor.test.tsx'
    const problems = validateActionGroupAdoption(wrong)
    expect(problems).toEqual([
      'action-group actor/initial-magic/actions verification must resolve to a non-empty test',
      'action-group candidate actor/casualty-gates/actions verification must resolve to a non-empty test',
    ])
  })
  test('malformed records are reported by location without dereferencing the rejected value', () => {
    expect(
      validateActionGroupAdoption({
        ...manifest,
        candidates: [null, ...manifest.candidates.slice(1)],
      }),
    ).toContain('action-group candidates[0] must be an object')
  })
  test('an equivalent owner must belong to the declared repeat row, not a detached sibling', () => {
    const file = 'ProjectWorkbenchTab.tsx'
    const header = '<DsRepeatRow density="default" className="project-inventory-row">'
    const mutated =
      source(file).replace(header, header.replace('default', 'compact')) +
      `
const Decoy=()=>${header}<span /></DsRepeatRow>`
    expect(validateActionGroupAdoption(manifest, { [file]: mutated }).join('\n')).toMatch(
      /startup-inventory.*parent evidence is stale/,
    )
  })
  test('removing the gap from both the evidence and the real CSS cannot certify the inventory row', () => {
    const wrong = cloneManifest()
    const row = wrong.candidates.find((entry) => entry.id === 'project/startup-inventory/actions')!
    Reflect.deleteProperty(row.equivalentEvidence!.requiredDeclarations, 'gap')
    const css = source('editor.css').replace(
      /(\.project-inventory-actions\s*\{[^}]*?)gap:\s*var\(--ds-space-2\);/s,
      '$1',
    )
    expect(validateActionGroupAdoption(wrong, { 'editor.css': css }).join('\n')).toMatch(
      /startup-inventory.*gap/,
    )
  })
  test('counts move actions inside render props even when no JSX children are present', () => {
    const file = 'EnemyAiRuleRow.tsx'
    const extra =
      source(file) +
      `
      const RenderActions = ({render}:{render:()=>React.ReactNode}) => <>{render()}</>
      const Extra = () => <RenderActions render={()=> <DsReorderMoveButton itemKey="fixture" direction="backward" />} />
    `
    expect(validateActionGroupAdoption(manifest, { [file]: extra })).toContain(
      'EnemyAiRuleRow.tsx: raw move button must map to exactly one candidate owner',
    )
  })
  test('does not read declarations inside CSS comments as an equivalent owner', () => {
    const css = source('editor.css').replace(/\.project-inventory-actions\s*\{[^}]+\}/, '/* $& */')
    expect(validateActionGroupAdoption(manifest, { 'editor.css': css }).join('\n')).toMatch(
      /startup-inventory.*CSS owner is stale/,
    )
  })
  test('finds a renamed destructured action component', () => {
    const file = 'EnemyAiRuleRow.tsx'
    const sourceText = `${source(file)}\nconst {DsReorderMoveButton: Hidden} = buttons\n`
    expect(validateActionGroupAdoption(manifest, { [file]: sourceText }).join('\n')).toMatch(
      /DsReorderMoveButton variable aliases evade/,
    )
  })
  test('an extra inline picker control breaks the single trigger contract', () => {
    const file = 'design-system/add-picker.tsx'
    const changed = source(file).replace('<DsDialog', '<input aria-label="outside" /><DsDialog')
    expect(validateActionGroupAdoption(manifest, { [file]: changed })).toContain(
      'ItemAcquisitionEditor.tsx: picker must expose a single add action outside its dialog',
    )
  })

  test('rejects registry drift and incomplete candidate evidence', () => {
    const stale = cloneManifest()
    stale.adopted[0]!.fingerprint = 'className="missing-actions"'
    expect(validateActionGroupAdoption(stale).join('\n')).toMatch(/must bind exactly one/)

    const duplicate = cloneManifest()
    duplicate.adopted[1]!.id = duplicate.adopted[0]!.id
    expect(validateActionGroupAdoption(duplicate).join('\n')).toMatch(/duplicate action-group id/)

    const noRemovalCondition = cloneManifest()
    const removalConditionTarget = noRemovalCondition.candidates.find(
      (entry) => entry.removalCondition !== undefined,
    )!
    Reflect.deleteProperty(removalConditionTarget, 'removalCondition')
    expect(validateActionGroupAdoption(noRemovalCondition).join('\n')).toMatch(
      /needs a removalCondition|must use exactly/,
    )

    const noEquivalentEvidence = cloneManifest()
    const equivalentEvidenceTarget = noEquivalentEvidence.candidates.find(
      (entry) => entry.equivalentEvidence !== undefined,
    )!
    Reflect.deleteProperty(equivalentEvidenceTarget, 'equivalentEvidence')
    expect(validateActionGroupAdoption(noEquivalentEvidence).join('\n')).toMatch(
      /needs structured evidence|must use exactly/,
    )
  })

  test('accepts registered zero-move groups and rejects invalid or drifting counts', () => {
    const zeroMoveGroups = manifest.adopted.filter((entry) => entry.moveButtonCount === 0)
    expect(zeroMoveGroups.map((entry) => entry.id)).toEqual([
      'map/layer-stack/header-actions',
      'map/layer-stack/state-actions',
      'asset/sprite-action-current/actions',
      'scene/initial-state/actions',
      'script/acquisition-add/actions',
      'script/acquisition-notice/actions',
      'script/acquisition-detach/actions',
    ])

    for (const invalid of [-1, 0.5]) {
      const mutated = cloneManifest()
      mutated.adopted.find(
        (entry) => entry.id === 'map/layer-stack/header-actions',
      )!.moveButtonCount = invalid
      expect(validateActionGroupAdoption(mutated).join('\n')).toMatch(
        /moveButtonCount must be a non-negative integer/,
      )
    }

    const drift = cloneManifest()
    drift.adopted.find((entry) => entry.id === 'map/layer-stack/header-actions')!.moveButtonCount =
      1
    expect(validateActionGroupAdoption(drift).join('\n')).toMatch(
      /map\/layer-stack\/header-actions owns 0 move buttons, expected 1/,
    )

    const spriteDrift = cloneManifest()
    spriteDrift.adopted.find(
      (entry) => entry.id === 'asset/sprite-action-current/actions',
    )!.moveButtonCount = 1
    spriteDrift.adopted.find(
      (entry) => entry.id === 'asset/sprite-action-steps/actions',
    )!.moveButtonCount = 3
    const spriteProblems = validateActionGroupAdoption(spriteDrift).join('\n')
    expect(spriteProblems).toMatch(/sprite-action-current\/actions owns 0 move buttons, expected 1/)
    expect(spriteProblems).toMatch(/sprite-action-steps\/actions owns 2 move buttons, expected 3/)

    const missing = cloneManifest()
    missing.adopted = missing.adopted.filter(
      (entry) => entry.id !== 'map/layer-stack/header-actions',
    )
    expect(validateActionGroupAdoption(missing).join('\n')).toMatch(
      /unregistered action-group LayerStackControls\.tsx:className="map-layer-header-actions":1/,
    )

    const candidateZero = cloneManifest()
    candidateZero.candidates[0]!.moveButtonCount = 0
    expect(validateActionGroupAdoption(candidateZero).join('\n')).toMatch(
      /candidate .* must own exactly two move buttons/,
    )
  })

  test.each([
    {
      name: 'a picker trigger overriding the density',
      file: 'ItemAcquisitionEditor.tsx',
      mutate: (value: string) =>
        value.replace('<DsAddPickerDialog', '<DsAddPickerDialog triggerSize="compact"'),
      error: /triggerSize must be owned/,
    },
    {
      name: 'a text action among the add icons',
      file: 'ItemAcquisitionEditor.tsx',
      mutate: (value: string) => value.replace('icon="add"', ''),
      error: /one action presentation mode/,
    },
    {
      name: 'dynamic density',
      file: 'ActorMode.tsx',
      mutate: (value: string) =>
        value.replace(
          '<DsActionGroup density="compact" className="actor-initial-magic-actions">',
          '<DsActionGroup density={actionDensity} className="actor-initial-magic-actions">',
        ),
      error: /density must be static/,
    },
    {
      name: 'spread props',
      file: 'EnemyAiRuleRow.tsx',
      mutate: (value: string) =>
        value.replace(
          '<DsActionGroup density="compact" className="rule-row-actions">',
          '<DsActionGroup {...groupProps} density="compact" className="rule-row-actions">',
        ),
      error: /spread props evade/,
    },
    {
      name: 'non-action child',
      file: 'EnemyTeamTab.tsx',
      mutate: (value: string) =>
        value.replace(
          '<DsActionGroup density="compact" className="enemy-team-slot-actions">',
          '<DsActionGroup density="compact" className="enemy-team-slot-actions"><DsCheckbox label="坏例" />',
        ),
      error: /non-action child/,
    },
    {
      name: 'mixed presentation mode',
      file: 'command-form-dialogue.tsx',
      mutate: (value: string) =>
        value.replace(/<DsIconButton\n\s+variant="danger"/, '<DsButton>删除</DsButton>$&'),
      error: /one action presentation mode/,
    },
    {
      name: 'unverifiable spread on the button itself',
      file: 'ShopTab.tsx',
      mutate: (value: string) =>
        value.replace('<DsReorderMoveButton', '<DsReorderMoveButton {...overrides}'),
      error: /DsReorderMoveButton spread props/,
    },
    {
      name: 'direct child size',
      file: 'ShopTab.tsx',
      mutate: (value: string) =>
        value.replace(
          /(label=\{`下架 \$\{itemName\}`\}\s+icon="delete")/,
          '$1\n                                size="compact"',
        ),
      error: /size must be owned/,
    },
    {
      name: 'import alias',
      file: 'command-form-dialogue.tsx',
      mutate: (value: string) => value.replace('DsActionGroup,', 'DsActionGroup as Group,'),
      error: /import aliases evade/,
    },
    {
      name: 'variable alias',
      file: 'ShopTab.tsx',
      mutate: (value: string) => `${value}\nconst HiddenGroup = DsActionGroup\n`,
      error: /variable aliases evade/,
    },
    {
      name: 'namespace tag',
      file: 'ActorMode.tsx',
      mutate: (value: string) =>
        value
          .replace(
            '<DsActionGroup density="compact" className="actor-initial-magic-actions">',
            '<DS.DsActionGroup density="compact" className="actor-initial-magic-actions">',
          )
          .replace('</DsActionGroup>', '</DS.DsActionGroup>'),
      error: /namespace action-group tags evade/,
    },
  ])('fails closed for $name', ({ file, mutate, error }) => {
    expect(
      validateActionGroupAdoption(manifest, { [file]: mutate(source(file)) }).join('\n'),
    ).toMatch(error)
  })

  test('rejects an extra single raw move button instead of counting only complete pairs', () => {
    const file = 'EnemyAiRuleRow.tsx'
    const mutated = `${source(file)}\nconst ActionGroupSingleMoveFixture = () => (\n  <DsReorderMoveButton itemKey="fixture" direction="backward" />\n)\n`
    const problems = validateActionGroupAdoption(manifest, { [file]: mutated }).join('\n')
    expect(problems).toContain('production move buttons 43 != 42')
    expect(problems).toContain('raw move buttons 17 != 16')
    expect(problems).toMatch(/raw move button must map to exactly one candidate owner/)
  })

  test.each([
    {
      id: 'poison/ticks/actions',
      file: 'PoisonTab.tsx',
      opening: '<DsActionGroup density="compact" className="ef-ops">',
    },
    {
      id: 'project/entry-points/actions',
      file: 'ProjectWorkbenchTab.tsx',
      opening: '<DsActionGroup density="compact" className="project-entry-row-actions">',
    },
  ])('rejects $id wrapper regression', ({ id, file, opening }) => {
    const mutated = unwrapActionGroup(source(file), opening)
    const problems = validateActionGroupAdoption(manifest, { [file]: mutated }).join('\n')
    expect(problems).toMatch(new RegExp(`${id.replaceAll('/', '\\/')} must bind exactly one`))
    expect(problems).toContain('production groups 19 != 20')
    expect(problems).toContain('adopted move buttons 24 != 26')
    expect(problems).toContain('raw move buttons 18 != 16')
    expect(problems).toMatch(/raw move button must map to exactly one candidate owner/)
  })

  test.each([
    {
      id: 'map/layer-stack/header-actions',
      file: 'LayerStackControls.tsx',
      opening: '<DsActionGroup density="compact" className="map-layer-header-actions">',
    },
    {
      id: 'map/layer-stack/state-actions',
      file: 'LayerStackControls.tsx',
      opening: '<DsActionGroup density="compact" className="layer-state-actions">',
    },
    {
      id: 'map/layer-stack/actions',
      file: 'LayerStackControls.tsx',
      opening: '<DsActionGroup density="compact" className="layer-order">',
    },
    {
      id: 'asset/sprite-action-current/actions',
      file: 'SpriteActionEditor.tsx',
      opening: '<DsActionGroup density="compact" className="sprite-action-current-actions">',
    },
    {
      id: 'asset/sprite-action-steps/actions',
      file: 'SpriteActionEditor.tsx',
      opening: '<DsActionGroup density="compact" className="sprite-action-step-buttons">',
    },
  ])('rejects $id wrapper regression', ({ id, file, opening }) => {
    const mutated = unwrapActionGroup(source(file), opening)
    expect(validateActionGroupAdoption(manifest, { [file]: mutated }).join('\n')).toMatch(
      new RegExp(`${id.replaceAll('/', '\\/')} must bind exactly one`),
    )
  })

  test('rejects moving one adopted move button between groups while the global total stays fixed', () => {
    const actorFile = 'ActorMode.tsx'
    const enemyTeamFile = 'EnemyTeamTab.tsx'
    const actor = source(actorFile).replace(
      /\s*<DsReorderMoveButton\s+itemKey=\{reorderKey\}\s+direction="forward"\s+label=\{`下移 \$\{label\}`\}\s*\/>/,
      '',
    )
    const enemyTeam = source(enemyTeamFile)
    const backward = enemyTeam.match(
      /<DsReorderMoveButton\s+itemKey=\{slotEntries\[index\]!\.key\}\s+direction="backward"\s+label=\{`槽 \$\{index \+ 1\} 上移`\}\s*\/>/,
    )?.[0]
    expect(backward).toBeTruthy()
    const enemyTeamWithExtra = enemyTeam.replace(backward!, `${backward}\n${backward}`)
    const problems = validateActionGroupAdoption(manifest, {
      [actorFile]: actor,
      [enemyTeamFile]: enemyTeamWithExtra,
    }).join('\n')
    expect(problems).toMatch(/actor\/initial-magic\/actions owns 1 move buttons, expected 2/)
    expect(problems).toMatch(/enemy-team\/fixed-slots\/actions owns 3 move buttons, expected 2/)
  })

  test('binds the equivalent inventory owner to its default parent and base gap', () => {
    const projectFile = 'ProjectWorkbenchTab.tsx'
    const cssFile = 'editor.css'
    const wrongDensity = source(projectFile).replace(
      '<DsRepeatRow density="default" className="project-inventory-row">',
      '<DsRepeatRow density="compact" className="project-inventory-row">',
    )
    expect(
      validateActionGroupAdoption(manifest, { [projectFile]: wrongDensity }).join('\n'),
    ).toMatch(/parent evidence is stale/)

    const wrongGap = source(cssFile).replace(
      /(\.project-inventory-actions\s*\{[^}]*?)gap:\s*var\(--ds-space-2\);/s,
      '$1gap: var(--ds-space-1);',
    )
    expect(validateActionGroupAdoption(manifest, { [cssFile]: wrongGap }).join('\n')).toMatch(
      /requires gap:var\(--ds-space-2\)/,
    )
  })

  test('rejects a candidate that replaces a move button with an icon', () => {
    const file = 'CasualtyEditor.tsx'
    const mutated = source(file).replace(
      /<DsReorderMoveButton\s+itemKey=\{reorderKey\}\s+direction="forward"\s+label=\{`下移第 \$\{index \+ 1\} 个概率分支`\}\s*\/>/,
      '<DsIconButton label="错误替代" icon="delete" />',
    )
    expect(validateActionGroupAdoption(manifest, { [file]: mutated }).join('\n')).toMatch(
      /candidate actor\/casualty-gates\/actions owns 1 move buttons/,
    )
  })
})
