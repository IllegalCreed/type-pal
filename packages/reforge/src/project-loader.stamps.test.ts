import { expect, test } from 'vitest'
import { memoryFileSource } from './__tests__/project-loading-boundaries/memory-file-source.js'
import { files, manifest } from './__tests__/project-loading-boundaries/startup-fixture.js'
import { loadCurrentProjectFrom, loadStampTemplates } from './project-loader.js'

const stamp = (origin: string) => ({
  id: 'sign-1',
  name: '木牌',
  category: 'prop',
  origin,
  anchor: { row: 0, col: 0 },
  width: 1,
  height: 1,
  tilesetRefs: ['tiles-main'],
  layers: [{ id: 'base', name: '底', tiles: [[1], [1]], sources: [[0], [0]] }],
  collision: [[null], [null]],
})

function stampFiles(origin = 'authored') {
  const project = manifest()
  project.content.stamps = 'content/stamps.json'
  const data = files(project)
  data[project.content.stamps] = [stamp(origin)]
  return data
}

test('登记模板通过正式校验，未登记时返回空列表', async () => {
  const project = await loadCurrentProjectFrom(memoryFileSource(stampFiles()))
  expect((await loadStampTemplates(project)).map((t) => t.id)).toEqual(['sign-1'])
  const bare = await loadCurrentProjectFrom(memoryFileSource(files()))
  expect(await loadStampTemplates(bare)).toEqual([])
})
test('模板来源不合法时拒绝，读取失败保留原因', async () => {
  const project = await loadCurrentProjectFrom(memoryFileSource(stampFiles('mystery')))
  await expect(loadStampTemplates(project)).rejects.toThrow(/origin/)
  const failure = new Error('boom-json:content/stamps.json')
  const source = memoryFileSource(stampFiles(), {
    jsonFailures: { 'content/stamps.json': failure },
  })
  const project2 = await loadCurrentProjectFrom(source)
  await expect(loadStampTemplates(project2)).rejects.toThrow('boom-json:content/stamps.json')
})
