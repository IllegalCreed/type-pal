import { spawnSync } from 'node:child_process'
import { expect, test } from 'vitest'

function audit(...flags) {
  const result = spawnSync(process.execPath, ['scripts/audit-legacy-controls.mjs', ...flags], {
    cwd: new URL('../', import.meta.url),
    encoding: 'utf8',
  })
  expect(result.error).toBeUndefined()
  expect(result.signal).toBeNull()
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
  return result.stdout
}

test('the editor design gate checks production routes and reports a clean result', () => {
  expect(audit('--gate')).toBe(
    'design-system gate passed: 118 files, 2 evidence-bound exceptions\n',
  )
}, 15_000)

test('the raw inventory reports no native controls or retired button classes on business pages', () => {
  const report = JSON.parse(audit())
  expect(report.scope.files).toBe(118)
  expect(report.tags).toMatchObject({ button: 0, input: 0, select: 0, textarea: 0, label: 26 })
  expect(report.nativeCheckboxes).toBe(0)
  expect(report.legacyClasses).toEqual({
    in: 0,
    tool: 0,
    btn: 0,
    mini: 0,
    'mini-txt': 0,
    'pv-btn': 0,
    'item-action-button': 0,
    'mini-icon': 0,
    'media-zoom-controls': 0,
  })
})
