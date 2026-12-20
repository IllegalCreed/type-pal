import { act } from 'react'
import { onTestFinished } from 'vitest'
import { inputByLabel } from '../../__tests__/form-gestures.js'
import { installReactActEnvironment } from '../../__tests__/react-io-wait.js'

// Keep the workbench vocabulary at the UI boundary. React events and portal ownership
// follow the same rules in the component and page tests.
export {
  buttonByText as buttonByLabel,
  clickButtonByText as clickButton,
  fillAndBlur as setInputValue,
  loadFilesIntoInput,
  pickCombobox as chooseComboboxOption,
} from '../../__tests__/form-gestures.js'

export function useActEnvironment(): void {
  onTestFinished(installReactActEnvironment())
}

/** Workbench callers require a direct label association within the given panel. */
export function fieldControlByLabel<T extends HTMLElement>(host: ParentNode, text: string): T {
  const label = [...host.querySelectorAll('label')].find(
    (candidate) => candidate.textContent?.trim() === text,
  )
  const control =
    label &&
    [...host.querySelectorAll<T>('input, textarea, button, select')].find(
      (field) => field === label.control,
    )
  if (!control) throw new Error(`Missing local field control: ${text}`)
  return control
}

export function comboboxByAriaLabel<T extends HTMLElement>(host: ParentNode, label: string): T {
  const trigger = [...host.querySelectorAll<T>('button[role="combobox"]')].find(
    (button) => button.getAttribute('aria-label') === label,
  )
  if (!trigger) throw new Error(`Missing combobox: ${label}`)
  return trigger
}

export async function clickCheckboxByLabel(host: ParentNode, text: string): Promise<void> {
  const input = inputByLabel(host, text)
  if (input.type !== 'checkbox') throw new Error(`Expected checkbox: ${text}`)
  await act(async () => input.click())
}

export function catalogRowByTitle(scope: ParentNode, title: string): HTMLElement {
  const row = [...scope.querySelectorAll<HTMLElement>('.ds-catalog-row')].find(
    (candidate) => candidate.querySelector('.ds-catalog-row__title')?.textContent?.trim() === title,
  )
  if (!row) throw new Error(`catalog row not found: ${title}`)
  return row
}

export function inputByAriaLabel<T extends HTMLElement>(scope: ParentNode, label: string): T {
  const input = [...scope.querySelectorAll<T>('input')].find(
    (input) => input.getAttribute('aria-label') === label,
  )
  if (!input) throw new Error(`Missing input: ${label}`)
  return input
}

export function inputByAccept(host: ParentNode, accept: string): HTMLInputElement {
  const input = [...host.querySelectorAll('input')].find(
    (input) => input.type === 'file' && input.accept === accept,
  )
  if (!input) throw new Error(`Missing file input: ${accept}`)
  return input
}
