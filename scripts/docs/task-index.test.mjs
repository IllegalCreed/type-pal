import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { isTaskDocument, renderTaskIndex, taskInfo } from './check.mjs'

const historicalFile = 'docs/tasks/archive/done/ED-DS-3-editor-design-system-adoption-gate.md'

test('task documents are only cards in the active, done, and cancelled directories', () => {
  assert.equal(isTaskDocument('docs/tasks/cards/T.md'), true)
  assert.equal(isTaskDocument('docs/tasks/archive/done/T.md'), true)
  assert.equal(isTaskDocument('docs/tasks/archive/cancelled/T.md'), true)
  for (const name of ['README.md', 'index.md', 'TASK-template.md', 'TASK-lite-template.md']) {
    assert.equal(isTaskDocument(`docs/tasks/cards/${name}`), false)
    assert.equal(isTaskDocument(`docs/tasks/archive/done/${name}`), false)
  }
  assert.equal(isTaskDocument('docs/tasks/cards/nested/T.md'), false)
  assert.equal(isTaskDocument('docs/tasks/templates/TASK-template.md'), false)
  assert.equal(isTaskDocument('docs/tasks/board.md'), false)
})

test('a missing top title falls back to the file name and later status text does not replace Status', () => {
  const untitled = 'docs/tasks/cards/NO-TITLE.md'
  assert.deepEqual(
    taskInfo(untitled, 'Status: draft\n\n## History\n# Later title\nStatus: done\n'),
    {
      file: untitled,
      title: 'NO-TITLE.md',
      status: 'draft',
      historical: false,
    },
  )
  assert.deepEqual(
    taskInfo(
      historicalFile,
      '# Kept\n\nStatus: review\n> **状态**：done\n\n## History\nStatus: blocked\n',
    ),
    { file: historicalFile, title: 'Kept', status: 'review', historical: false },
  )
})

test('task index groups actual statuses, sorts paths within groups and escapes title pipes', () => {
  const tasks = [
    { file: 'docs/tasks/cards/B.md', title: 'Build | name', status: 'build' },
    { file: 'docs/tasks/archive/done/A.md', title: 'Done', status: 'done' },
    { file: 'docs/tasks/archive/cancelled/C.md', title: 'Cancel', status: 'cancelled' },
    { file: 'docs/tasks/cards/A.md', title: 'Draft', status: 'draft' },
  ]
  const before = structuredClone(tasks)
  const text = renderTaskIndex(tasks)
  assert.deepEqual(
    text.split('\n').filter((line) => line.startsWith('## ') || line.startsWith('| [')),
    [
      '## 目的',
      '## 范围',
      '## 当前状态',
      '## 入口与责任',
      '## 证据与下一步',
      '## 活动任务',
      '| [Draft](A.md) | draft | 以任务卡当前准入与看板分工为准。 |',
      '| [Build \\| name](B.md) | build | 以任务卡当前准入与看板分工为准。 |',
      '## 已完成（historical）',
      '| [Done](../archive/done/A.md) | done | 完成证据、历史签字与交接见原卡。 |',
      '## 已取消（superseded / historical）',
      '| [Cancel](../archive/cancelled/C.md) | cancelled | 取消原因与替代项见卡内终态裁决。 |',
    ],
  )
  assert.deepEqual(tasks, before)
})

test('task status comes only from the top, preserving historical alternate spelling for known closed cards', () => {
  assert.equal(
    taskInfo('T.md', '# Task\n\nStatus: done（accepted）\n\n## History\nStatus: blocked').status,
    'done',
  )
  assert.equal(taskInfo('T.md', '# Task\n## History\nStatus: done').status, undefined)
  assert.equal(taskInfo('T.md', '# Task\n> **状态**：done').status, undefined)
  assert.equal(
    taskInfo(
      'docs/tasks/cards/ED-DS-3-editor-design-system-adoption-gate.md',
      '# Task\n> **状态**：done',
    ).status,
    'done',
  )
})

test('real index CLI can render a changed candidate before acceptance while ordinary checks stay closed', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'type-pal-task-index-candidate-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const repository = fileURLToPath(new URL('../../', import.meta.url))
  cpSync(join(repository, 'scripts/docs'), join(root, 'scripts/docs'), { recursive: true })
  mkdirSync(join(root, 'docs/tasks/cards'), { recursive: true })
  const card = join(root, 'docs/tasks/cards/T.md')
  writeFileSync(card, '# T — candidate\n\nStatus: draft\n')
  execFileSync('git', ['init', '-q'], { cwd: root })
  const run = (...args) =>
    spawnSync(process.execPath, ['scripts/docs/check.mjs', ...args], {
      cwd: root,
      encoding: 'utf8',
    })
  const initial = run('--print-task-index')
  assert.equal(initial.status, 0, initial.stderr)
  assert.match(initial.stdout, /\[T — candidate\]\(T.md\) \| draft/u)
  writeFileSync(card, '# T — candidate\n\nStatus: review\n')
  const changed = run('--print-task-index')
  assert.equal(changed.status, 0, changed.stderr)
  assert.match(changed.stdout, /\[T — candidate\]\(T.md\) \| review/u)
  const check = run()
  assert.equal(check.status, 1)
  assert.match(check.stderr, /admitted manifest missing/u)
  writeFileSync(card, '# T — candidate\n\nStatus: invented\n')
  const invalid = run('--print-task-index')
  assert.equal(invalid.status, 1)
  assert.equal(invalid.stdout, '')
  assert.match(invalid.stderr, /无法生成索引，任务状态无效/u)
})
