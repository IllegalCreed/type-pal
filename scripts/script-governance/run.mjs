import { constants } from 'node:fs'
import {
  access,
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCensus } from './install-census.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const reportPath = 'build/script-governance/install-census.json'
const reportFile = join(root, reportPath)
const reportDirectory = dirname(reportFile)
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'))
const readDirectory = async (path) =>
  Promise.all(
    (await readdir(join(root, path)))
      .filter((name) => name.endsWith('.json'))
      .sort()
      .map((name) => readJson(`${path}/${name}`)),
  )

async function inspectOutputEntry(path, kind) {
  let entry
  try {
    entry = await lstat(path)
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
  const name = relative(root, path)
  if (entry.isSymbolicLink()) throw new Error(`Refusing a symlinked census report path: ${name}`)
  if (kind === 'directory' ? !entry.isDirectory() : !entry.isFile())
    throw new Error(`Expected a regular census output ${kind}: ${name}`)
  return entry
}

async function inspectReportPath() {
  // Inspect each component before mkdir can follow a link or create anything across it.
  await inspectOutputEntry(dirname(reportDirectory), 'directory')
  await inspectOutputEntry(reportDirectory, 'directory')
  return inspectOutputEntry(reportFile, 'file')
}

async function writeReport(report) {
  const bytes = `${JSON.stringify(report, null, 2)}\n`
  await inspectReportPath()
  await mkdir(reportDirectory, { recursive: true })
  await inspectReportPath()
  const temporary = await mkdtemp(join(reportDirectory, '.install-census-'))
  const staged = join(temporary, 'install-census.json')
  try {
    // Publish a complete file so a failed write cannot truncate the previous report.
    await writeFile(staged, bytes, { flag: 'wx' })
    const previous = await inspectReportPath()
    if (previous) {
      await access(reportFile, constants.W_OK)
      await chmod(staged, previous.mode & 0o777)
    }
    await rename(staged, reportFile)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

export async function loadCanonicalScenes(index, readScene) {
  const ids = new Set()
  const paths = new Set()
  return Promise.all(
    index.scenes.map(async (entry) => {
      if (typeof entry.id !== 'string' || ids.has(entry.id) || paths.has(entry.path))
        throw new Error('Duplicate or missing canonical manifest identity')
      if (
        typeof entry.path !== 'string' ||
        !entry.path.startsWith('content/scenes/') ||
        entry.path.split('/').includes('..')
      )
        throw new Error('Canonical scene path outside scene directory')
      ids.add(entry.id)
      paths.add(entry.path)
      const scene = await readScene(entry.path)
      if (scene.id !== entry.id)
        throw new Error(`Canonical manifest/body identity mismatch: ${entry.id}`)
      return scene
    }),
  )
}

export async function run() {
  if (process.argv.length > 2)
    throw new Error('No input, output, repair, or write-project overrides are supported')
  const [events, sourceScenes, canonicalScenes, externalTables, canonicalItems] = await Promise.all(
    [
      readJson('data/extracted/events/all.json'),
      readDirectory('data/extracted/data/scene'),
      readJson('projects/pal/content/scenes/index.json').then((index) =>
        loadCanonicalScenes(index, (path) => readJson(`projects/pal/${path}`)),
      ),
      Promise.all(
        ['items', 'object-magics', 'enemy-objects', 'object-players', 'object-poisons'].map(
          async (name) => ({ name, rows: await readJson(`data/extracted/data/${name}.json`) }),
        ),
      ),
      readJson('projects/pal/content/items.json'),
    ],
  )
  const report = buildCensus({
    events,
    sourceScenes,
    canonicalScenes,
    externalTables,
    canonicalItems,
  })
  await writeReport(report)
  console.log(
    JSON.stringify(
      {
        ...report.totals,
        output: reportPath,
        topRiskCandidates: report.topRiskCandidates.map(
          ({ address, target, scene, entity, channel, behavior, risk }) => ({
            address,
            target,
            scene,
            entity,
            channel,
            behavior,
            risk,
          }),
        ),
      },
      null,
      2,
    ),
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await run()
