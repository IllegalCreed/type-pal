import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkCurrentSection } from './check.mjs'
import { currentSections } from './config.mjs'

const currentAndHistory = { start: /^## 现行/m, end: /^## 历史/m }
const fixtureVersions = { content: 20, save: 8 }

test('current versions are checked in a bounded contract, leaving historical formats intact', () => {
  const rule = { start: /^## Current/m, end: /^## History/m }
  const expected = { content: 20, save: 8 }
  assert.deepEqual(
    checkCurrentSection(
      '## Current\ncontentVersion: 20 / SAVE8\nmapVersion: 3\ncatalog 9\n## History\ncontent19 SAVE7',
      rule,
      expected,
    ),
    [],
  )
  assert.match(
    checkCurrentSection('## Current\ncontent19 SAVE7\n## History', rule, expected).join('\n'),
    /content=20/,
  )
  assert.match(
    checkCurrentSection('## Current\ncontent19 SAVE7\n## History', rule, expected).join('\n'),
    /save=8/,
  )
  assert.match(checkCurrentSection('## Current\ncontent20', rule, expected)[0], /终点不存在/)
  assert.match(
    checkCurrentSection('## Current\nno version\n## History', rule, expected)[0],
    /缺少明确/,
  )
  assert.deepEqual(
    checkCurrentSection('contentVersion 20; 不支持 contentVersion 1..19 / SAVE 1..7', {}, expected),
    [],
  )
})

test('the shared-script guide checks every live declaration before its fixed original-source boundary', () => {
  const rule = currentSections.find(
    (entry) => entry.file === 'docs/phase2/guides/shared-script-author-guide.md',
  )
  const live = 'contentVersion 23 / SAVE12\n## 当前有效性\ncontent23\n'
  const history = '### 本次来源与完整原文\n````text\ncontentVersion 22 / SAVE12\n````\n'
  assert.deepEqual(checkCurrentSection(live + history, rule, { content: 23, save: 12 }), [])
  assert.match(
    checkCurrentSection(live.replace('contentVersion 23', 'contentVersion 22') + history, rule, {
      content: 23,
      save: 12,
    }).join('\n'),
    /content=23/,
  )
  assert.match(checkCurrentSection(live, rule, { content: 23, save: 12 })[0], /终点不存在/)
})

test('rejecting an old content version is not a declaration of the current version', () => {
  assert.deepEqual(
    checkCurrentSection(
      '当前 contentVersion 20。当前产品不保留 content19 parser。',
      {},
      { content: 20, save: 8 },
    ),
    [],
  )
  assert.match(
    checkCurrentSection(
      '不支持旧版本，当前 contentVersion 19。',
      {},
      { content: 20, save: 8 },
    ).join('\n'),
    /不一致/,
  )
})

test('a missing start marker is reported once and does not scan the rest of the document', () => {
  assert.deepEqual(
    checkCurrentSection('没有起点\n## 历史\ncontent19', currentAndHistory, fixtureVersions),
    ['现行合同起点不存在，请更新检查规则并核对文档分界'],
  )
})

test('repeated current-section version mismatches are reported once per distinct message', () => {
  assert.deepEqual(
    checkCurrentSection(
      [
        '## 现行',
        'content19',
        'content19',
        'SAVE7',
        'SAVE7',
        'mapVersion: 4',
        '## 历史',
        'contentVersion: 20',
      ].join('\n'),
      currentAndHistory,
      fixtureVersions,
    ),
    [
      'content19 与源码 content=20 不一致',
      'SAVE7 与源码 save=8 不一致',
      '现行合同缺少明确的 content 版本声明',
    ],
  )
})
