import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test } from 'vitest'

const repo = resolve(import.meta.dirname, '../../..')

function fingerprints(root: string) {
  return new Map(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const path = join(entry.parentPath, entry.name)
        return [
          path.slice(root.length + 1),
          createHash('sha256').update(readFileSync(path)).digest('hex'),
        ]
      }),
  )
}

test('resource refresh preserves the complete author project, including its own startup settings', ({
  onTestFinished,
}) => {
  const copy = mkdtempSync(join(tmpdir(), 'pal-resource-cli-'))
  onTestFinished(() => rmSync(copy, { recursive: true, force: true }))
  const pkg = join(copy, 'packages/migrate')
  mkdirSync(join(pkg, 'scripts'), { recursive: true })
  for (const path of ['data', 'packages/migrate/node_modules', 'packages/migrate/src'])
    symlinkSync(join(repo, path), join(copy, path), 'dir')
  mkdirSync(join(copy, 'packages/reforge/public'), { recursive: true })
  const font = 'packages/reforge/public/soundfont.sf3'
  symlinkSync(join(repo, font), join(copy, font), 'file')
  for (const path of ['package.json', 'scripts/migrate-content.mts'])
    copyFileSync(join(repo, 'packages/migrate', path), join(pkg, path))
  cpSync(join(repo, 'packages/migrate/baselines'), join(pkg, 'baselines'), { recursive: true })
  const project = join(copy, 'projects/pal')
  cpSync(join(repo, 'projects/pal'), project, { recursive: true })
  const original = fingerprints(project)
  const baseline = join(pkg, 'baselines')
  const before = fingerprints(baseline)
  // Require an actual regeneration. An inert --write would also preserve a pristine tree.
  rmSync(join(project, 'assets/migrated/faces/li-xiaoyao.png'))
  const result = spawnSync(
    process.execPath,
    ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate-content.mts', '--write'],
    { cwd: pkg, encoding: 'utf8' },
  )
  expect(result.status, result.stderr).toBe(0)
  expect(result.stderr).toBe('')
  expect(result.stdout).toContain('replay writes=0 deletes=0 conflicts=0 asset-deletes=0')
  expect(result.stdout).toContain('assets: files=1934 written=1 unchanged=1933')
  expect(result.stdout).toContain('transaction-changes=0')
  expect(fingerprints(baseline)).toEqual(before)
  const after = fingerprints(project)
  expect([...original.keys()].filter((path) => after.get(path) !== original.get(path))).toEqual([])
  expect(after.size).toBe(original.size)
})
