// @vitest-environment jsdom
import type { BattleTrialConfig } from '@type-pal/reforge'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { deferred } from '../__tests__/test-promises.js'
import { battleTrialProjectFiles } from '../core/__tests__/battle-trial-project.js'
import { loadBattleSimulatorLibrary } from '../core/battle-simulator-library.js'
import type { BattleTrialSubject } from '../core/battle-simulator-state.js'
import type { EditorState } from '../core/edit-session.js'
import { loadLegalUiProjectFiles } from './__tests__/authoring-project-fixture.js'
import { clickButton } from './__tests__/dom-gestures.js'
import { BattleTrialDialog } from './BattleTrialDialog.js'

function TrialSubjectHost(props: {
  state: EditorState
  start: (config: BattleTrialConfig) => Promise<void>
}) {
  const [subject, setSubject] = useState<BattleTrialSubject>({ kind: 'enemy', id: 'dummy' })
  const [open, setOpen] = useState(true)
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSubject({ kind: 'enemy-team', id: 'practice' })
          setOpen(true)
        }}
      >
        打开敌队试打
      </button>
      {open && (
        <BattleTrialDialog
          key={`${subject.kind}:${subject.id}`}
          subject={subject}
          state={props.state}
          projectDirty={false}
          onClose={() => setOpen(false)}
          onSave={() => {}}
          onDetail={() => {}}
          onStart={props.start}
        />
      )}
    </>
  )
}

test('a late launch from a dismissed dialog does not close the current trial dialog', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const launched = deferred<BattleTrialConfig>()
  const start = deferred<void>()
  const finishLaunch = () => act(async () => start.resolve())
  try {
    const project = await loadLegalUiProjectFiles(await battleTrialProjectFiles())
    const state = {
      ...project.state,
      battleSimulator: await loadBattleSimulatorLibrary(project.source),
    }
    await act(async () =>
      root.render(
        <TrialSubjectHost
          state={state}
          start={(config) => {
            launched.resolve(config)
            return start.promise
          }}
        />,
      ),
    )
    await clickButton(host, '开始试打')
    expect((await launched.promise).enemies).toEqual({
      kind: 'slots',
      slots: ['dummy', null, null, null, null],
    })
    await clickButton(host, '取消')
    await clickButton(host, '打开敌队试打')
    const current = host.querySelector('dialog[aria-label="敌队试打"]')
    expect(current).not.toBeNull()

    await finishLaunch()
    expect(host.querySelector('dialog[aria-label="敌队试打"]')).toBe(current)
  } finally {
    await finishLaunch()
    try {
      await act(async () => root.unmount())
    } finally {
      host.remove()
      vi.unstubAllGlobals()
    }
  }
})
