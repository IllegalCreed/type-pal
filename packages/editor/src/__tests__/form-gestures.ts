import { act } from 'react'
import type { EditSession } from '../core/edit-session.js'

type TextField = HTMLInputElement | HTMLTextAreaElement

// A direct value assignment also updates React's tracker, hiding the change from onChange.
function inputText(input: TextField, value: string): void {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set
  if (!setter) throw new Error('Missing native field value setter')
  input.focus()
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

export async function fillAndBlur(input: TextField, value: string): Promise<void> {
  await act(async () => {
    inputText(input, value)
    input.blur()
  })
}

export async function typeDraft(input: TextField, value: string): Promise<void> {
  await act(async () => inputText(input, value))
}

/** DsField links the label to either the actual control or its local field wrapper. */
export function controlByLabel(host: ParentNode, text: string): HTMLElement {
  const label = [...host.querySelectorAll('label')].find(
    (candidate) => candidate.textContent?.trim() === text,
  )
  if (!label) throw new Error(`Missing field label: ${text}`)
  if (label.control && host.contains(label.control)) return label.control
  const wrapper = label.closest('.ds-field')?.querySelector<HTMLElement>('[data-ds-control-id]')
  if (wrapper && label.htmlFor && wrapper.dataset.dsControlId === label.htmlFor) {
    const field = wrapper.querySelector<HTMLElement>('input, textarea, button, select')
    if (field && host.contains(field)) return field
  }
  throw new Error(`Missing field control: ${text}`)
}

export function inputByLabel(host: ParentNode, text: string): HTMLInputElement {
  const input = controlByLabel(host, text)
  if (!(input instanceof HTMLInputElement)) throw new Error(`Expected an input for ${text}`)
  return input
}

export function controlByAriaLabel(host: ParentNode, label: string): HTMLInputElement
export function controlByAriaLabel(
  host: ParentNode,
  label: string,
  tag: 'button',
): HTMLButtonElement
export function controlByAriaLabel(
  host: ParentNode,
  label: string,
  tag: 'input' | 'button' = 'input',
): HTMLInputElement | HTMLButtonElement {
  const field = [...host.querySelectorAll(tag)].find(
    (el) => el.getAttribute('aria-label') === label,
  )
  if (!field) throw new Error(`Missing ${tag} with aria-label ${label}`)
  return field
}

export async function pickCombobox(trigger: HTMLElement, text: string): Promise<void> {
  if (trigger.getAttribute('aria-expanded') !== 'true') {
    await act(async () => trigger.click())
  }
  // DsSelect can portal the list outside the form. A whole-document search could click
  // a matching option from a different open menu when aria-controls is broken.
  const controls = trigger.getAttribute('aria-controls')
  const scope = controls && trigger.ownerDocument.getElementById(controls)
  if (!scope || scope.getAttribute('role') !== 'listbox')
    throw new Error(`Missing controlled listbox: ${controls}`)
  const option = [...scope.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (candidate) =>
      candidate.querySelector('.ds-select-option__label')?.textContent === text ||
      candidate.textContent?.trim() === text,
  )
  if (!option) throw new Error(`Missing listbox option: ${text}`)
  await act(async () => option.click())
}

export function buttonByText(host: ParentNode, text: string): HTMLButtonElement {
  const hit = [...host.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === text ||
      candidate.getAttribute('aria-label') === text ||
      candidate.title === text,
  )
  if (!hit) throw new Error(`Missing button: ${text}`)
  return hit
}

export async function clickButtonByText(host: ParentNode, text: string): Promise<void> {
  await act(async () => buttonByText(host, text).click())
}

export async function loadFilesIntoInput(input: HTMLInputElement, files: File[]): Promise<void> {
  await act(async () => {
    Object.defineProperty(input, 'files', { value: files, configurable: true })
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/** Undo and redo notify subscribed form fields synchronously. */
export async function applyHistoryAction(
  session: Pick<EditSession, 'undo' | 'redo'>,
  action: 'undo' | 'redo',
): Promise<boolean> {
  let applied = false
  await act(async () => {
    applied = session[action]()
  })
  return applied
}
