import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { verifyCoopOutcome } from './battle-coop-outcome.mjs'
import { recordBattlePage } from './battle-page.mjs'
import { battleObserverScript } from './battle-trace-observer.mjs'
import { repoRoot, runBrowserJourney } from './browser-journey.mjs'
import { encodeEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { pressRecordedKey } from './input-ledger.mjs'

const args = new Set(process.argv.slice(2))
for (const arg of args) assert(['--capture', '--predecessor', '--summon'].includes(arg), arg)
const predecessor = args.has('--predecessor')
const summon = args.has('--summon')
assert(!predecessor || !args.has('--capture'), 'record the corrected authored skill')

const projectPath = 'projects/pal'
const actorsPath = `${projectPath}/content/actors.json`
const skillsPath = `${projectPath}/content/skills.json`
const skillId = summon ? '351' : 'q2-cooperative-heal'
const seed = 6
const party = [
  ['li-xiaoyao', 90, 4],
  ['zhao-linger', 130, 3],
  ['lin-yueru', 1, 5],
].map(([actorId, hp, mp]) => ({ id: actorId, actorId, hp, mp }))
const enemies = [0, 1].map((slot) => ({ id: `bee-${slot + 1}`, slot }))
const setup = {
  seed,
  party,
  enemies,
  reforge: {
    config: {
      party: {
        members: party.map(({ actorId, hp, mp }) => ({
          actorId,
          hp: { kind: 'value', value: hp },
          mp: { kind: 'value', value: mp },
          stats: {},
          equipment: {},
          skills: { kind: 'inherit' },
        })),
      },
      enemies: { kind: 'team', teamId: 'team-4' },
      bag: { items: [] },
      fieldId: 12,
      music: { kind: 'default' },
      money: 0,
      auto: false,
      boss: false,
    },
  },
}

async function authoredFiles() {
  const actors = JSON.parse(await readFile(resolve(repoRoot, actorsPath), 'utf8'))
  const leader = actors.find(({ id }) => id === party[0].actorId)
  assert(leader?.battler, 'missing fixture base actor')
  leader.battler.cooperativeMagicSkillId = skillId
  if (summon) return { [actorsPath]: actors }
  const skills = JSON.parse(await readFile(resolve(repoRoot, skillsPath), 'utf8'))
  const heal = skills.skills.find(({ id }) => id === '296')
  assert(heal, 'missing original recovery-skill assets')
  skills.skills.push({
    ...heal,
    id: skillId,
    name: '协力调息',
    desc: '回复单个队友 37 点体力',
    usableOutsideBattle: false,
    cost: { mp: 120 },
    effects: [{ kind: 'healHp', amount: 37 }],
  })
  return { [actorsPath]: actors, [skillsPath]: skills }
}

async function spellSources() {
  const { assets } = JSON.parse(
    await readFile(resolve(repoRoot, projectPath, 'assets/index.json'), 'utf8'),
  )
  const ids = summon
    ? ['effect-sprite.pal.magic.013', 'battle-sprite.pal.player.010', 'sound.pal.303']
    : ['effect-sprite.pal.magic.027', 'sound.pal.138']
  return ids.map((id) => {
    const asset = assets[id]
    assert.equal(asset?.kind, id.split('.')[0], `unexpected co-op asset ${id}`)
    return `${projectPath}/${asset.path}`
  })
}

await runBrowserJourney({
  name: `q2-battle-coop-${summon ? 'summon' : 'support'}${predecessor ? '-predecessor' : ''}`,
  packageName: '@type-pal/reforge',
  traceConfig: 'scripts/e2e/battle-reforge.config.mts',
  environment: { E2E: '1', Q2_COUNTER: 'none' },
  arguments: ['--headless', ...(args.has('--capture') ? ['--capture'] : [])],
  viewport: { width: 960, height: 760 },
  sources: [
    actorsPath,
    skillsPath,
    `${projectPath}/manifest.json`,
    `${projectPath}/content/enemy-teams.json`,
    `${projectPath}/content/enemies.json`,
    `${projectPath}/content/battle-fields.json`,
    `${projectPath}/assets/index.json`,
    `${projectPath}/content/battle-sprites.json`,
    ...(await spellSources()),
    'scripts/e2e/battle-reforge-adapter.mjs',
  ],
  async journey({ newPage, baseURL, out, report, until, capture }) {
    if (predecessor) assert.equal(report.revision, '4b2692d65917034f3743a348ca161d2ffb447b97')
    report.fragment = skillId
    report.predecessor = { kind: 'battle-fixture', setup }
    report.authoredInputs = []
    report.authoredReads = []
    report.run = []
    const authored = await authoredFiles()
    for (const [path, value] of Object.entries(authored)) {
      report.authoredInputs.push({
        projectPath: path,
        ...(await writeEvidenceArtifact(out, `authored-${path.split('/').at(-1)}`, value)),
      })
    }
    for (const number of args.has('--capture') || predecessor ? [1] : [1, 2]) {
      const runId = `authored-coop-${number}`
      const page = await newPage(runId)
      const result = { runId }
      report.run.push(result)
      const read = () => page.evaluate(() => globalThis.__battleHarness?.read())
      const key = async (value) => {
        await pressRecordedKey({
          keyboard: page.keyboard,
          action: { key: value, context: runId, phase: 'battle' },
          record: (input) => report.actions.push(input),
        })
      }
      const collected = await recordBattlePage({ page, out, runId, result }, async () => {
        // Serve independent authored documents inside this fresh browser context.
        // The public project reader, asset bytes and BattleTrial stay on their normal paths.
        for (const [path, value] of Object.entries(authored)) {
          const { bytes } = encodeEvidenceArtifact(value)
          await page.route(`${baseURL}/${path}`, async (route) => {
            report.authoredReads.push({ runId, path })
            await route.fulfill({ contentType: 'application/json', body: bytes })
          })
        }
        await page.addInitScript(
          battleObserverScript({
            engine: 'reforge',
            scenarioId: skillId,
            runId,
            random: { algorithm: 'mulberry32', seed },
            observeMagicOverlays: true,
          }),
        )
        await page.goto(`${baseURL}/q2-battle.html`)
        await until(read, (state) => state?.ready, 'standalone project loader')
        await page.evaluate((fixture) => globalThis.__battleHarness.launch(fixture), setup)
        const menu = await until(
          read,
          (state) => state?.selectingPlayerId === party[0].id && state.selection?.phase === 'menu',
          'Li Xiaoyao’s action menu',
        )
        await capture.arm(page, { event: 'player-menu', state: menu.snapshot, runId })
        await key('ArrowRight')
        const selectedMenu = await until(
          read,
          (state) => state?.selection?.menuIndex === 2,
          'cooperative icon',
        )
        await key('Enter')
        result.selection = selectedMenu.selection
        if (!summon) {
          await until(read, (state) => state?.selection?.phase === 'target', 'native target menu')
          await key('ArrowRight')
          const selected = await until(
            read,
            (state) => state?.selection?.targetIndex === 1,
            'second native target',
          )
          result.selection = selected.selection
          await key('Enter')
        }
        if (summon) {
          await until(
            () =>
              page.evaluate(() =>
                globalThis.__battleEvidence
                  .read()
                  .presentations.some(({ payload }) => payload.settlement),
              ),
            Boolean,
            'rendered victory settlement after summon',
          )
        }
        const final = summon
          ? await read()
          : await until(
              read,
              (state) => state?.turn === 2 && state.selection?.phase === 'menu' && !state.busy,
              'next round’s command menu',
            )
        await capture.finish(page, {
          event: summon ? 'victory-settlement' : 'next-player-menu',
          state: final.snapshot,
          runId,
        })
      })
      result.summary = verifyCoopOutcome(collected, {
        selection: result.selection,
        skillId,
        predecessor,
        runId,
      })
      assert.equal(
        new Set(report.authoredReads.filter((read) => read.runId === runId).map(({ path }) => path))
          .size,
        Object.keys(authored).length,
      )
    }
  },
})
