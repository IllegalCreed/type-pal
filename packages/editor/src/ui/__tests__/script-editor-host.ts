import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { onTestFinished, vi } from 'vitest'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../../__tests__/react-io-wait.js'
import { comboboxByAriaLabel } from './dom-gestures.js'

export function createScriptEditorHost() {
  onTestFinished(installReactActEnvironment())
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  onTestFinished(async () => {
    try {
      await unmountHost({ host, root })
    } finally {
      vi.restoreAllMocks()
    }
  })
  return { host, root }
}

export async function openCombobox(label: string) {
  const control = comboboxByAriaLabel(document, label)
  await act(async () => control.click())
  const id = control.getAttribute('aria-controls')
  const listbox = id && document.getElementById(id)
  if (!listbox || listbox.getAttribute('role') !== 'listbox')
    throw new Error(`Missing listbox for ${label}`)
  return listbox
}
