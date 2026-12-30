import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { hashRepositoryFiles, recordingDependencies } from './evidence-dependencies.mjs'

// Bind retained input chains to the actual dual-engine verification receipts.
// A historical verdict does not approve a new recording.
const releases = [
  // 036 is itself a verified rebuild from the published second chapter.
  [
    'jade-gate-041-20261226',
    'ebf308b30d2bc22225efc7a481a982db575a9e38f554c5073d0ef35c738ca333',
    'final-verify.json',
    '035',
  ],
  ['suzhou-029-20261221', '5f4624f50971af85e5ea025cb37986ba74aa197cf5fa40416e0d9b38a8b6c9ac'],
  ['suzhou-030-20261222', '6b46f46c6eeefb5fc5f51fc3fd5cc2ac22cac5eb54e19fbe095c405f7648afbf'],
  ['suzhou-031-20261222', '0547a97770a1d26f9b97119fae5fa70eb4f67b06d4b4a2a08d6ac9a3e74badbd'],
  ['suzhou-032-20261222', '78c4e681b22c0f443633c73a54246c555664093e1595daec104ae40ce186b7c3'],
  ['suzhou-033-20261222', '9d0fe62bb2fc7e52229cdeddc633e256023661aedfa003b71b187a40ebe3054e'],
  ['suzhou-034-20261222', 'f339c5fb6f5930dee40d2a46fffa3612270c79de31b4e3419b0b65d86ab27663'],
  ['suzhou-035-20261222', 'f2659412e4d7c87d81573069b7404cfda1ce28e2408c812eae6640ec8a33f368'],
  ['suzhou-036-20261223', 'd284f07324586871be72bc428ea2e36f94d37aa5be51db362dbc3d1ed3015604'],
]

// Reviewed producer-only changes for the immutable release chains.
// Bind both sides of every edit. 031 also proves the four new s037 locale
// keys independently before an older, byte-bound prefix can be considered.
// E2E-CHECKPOINT-REUSE-1 records the files and the verification scope.
const reviewedProducers = new Set([
  // E2E-CH4-1, same 036 Reforge gate as 2566ae8c. Game-only loadScene
  // wait and opt-in story defeat have no path through that recording.
  '94de929776d9997d2f77ffc11c00aba8f5676e837a61c33561f51e5397fb314b',
  // E2E-CH3-1, released 036 input (s047/s048). Its native restore and
  // stone-gate recording are inspected again before the 037 handoff.
  // This exact delta includes the transfer curtain, camera shake and
  // late battle observers. The changed shared command is detached below.
  '1e208cb710dc0d31824cd51da42062f4aced4b4882bf009ae54204ea51d2ad44',
  // Same 036 receipt after hoisting the source list for chapter admission
  // and sampling a pending dialogue before the next world submission.
  // Neither change writes to the checkpoint or to the two visited scenes.
  '95ea54e2fb4129927f7356588a6be1cebf3b505e492f35840da6bd4439cc387a',
  // The same tap after removing its dependence on the map wrapper's receiver.
  '2566ae8c64e78d801bc0936ced420a74a492592e238d61949ad00af84bd06a08',
  // Same retained 036–040 chains after the lossless action graph and the
  // multi-scene battle byte budget. Exact delta, including both observers.
  '974746eab43a1da4106cb538f455f07e8aade8dd8eaf6676553de22a81714d10',
  'e6acb7f602bc8cd6d840619ea4d1364c811721f02793f8bf8bab3a9200c10ca8',
  // E2E-CH3-1: 036–041 actor depth, party trail, hostile stride, two
  // draw hooks and the origin verifier. Shared calls are proven below.
  // The extra source on the battle route is the scene-to-field check.
  '9a1f34cb35cba3d8370ee1e28b83a786357523b98f69af5b40d6175305f70377',
  '560e204934254c228b269339adbd9b3647015b7c30c14bd8f94d3c0d1da46378',
  // Chapter two, through 028. The three automatic touch owners at
  // s021/s023/s028 only animate in place. No fractional approach or
  // moving contact. The new same-page collector is not a save producer.
  'dad364e0e855a4049f1072108ec4c810f307c6512acec9258e514c59851f9366',
  '4a162b70105bec77aa3f3a8a14f73a1c66ad49ac21012b6085f2cdf9d3d2affa',
  // 036: same retained prefix through 034, rechecked with the updated
  // DEV-only proof, fade observations and Game-only 0x93 changes. The visited s047 requires a new 035.
  '0e7ac8eb7d36a81b2eee25f0352419563ea93b489916db0df12f7d8105a1a993',
  '658d5e8eb7f55f3befdf8397c0a65b6c01712e07d5bac2f1c639d4737e096f19',
  '05f9851a64e96972c1aef670ee68ce77be7b7441e19bc82e9cbfc779f5b7bdd1',
  '37206be59ec854814ddffadcf958a8913382b81434c792736eef7bbc98634073',
  '5d9e395d871288245e574948ed1d5bb7333c77a886c4c026ac1c9e5085f8427a',
  '21a723b8bc094e087127f8f6dbeba1d8e2e552f0b215b60fac780bb0e6f35189',
  '1a6a41f8bbee79150a6e76b6db6aa74718d4c458295fb96823a148355535047e',
  // 034 reuses 033 and its rebuilt 032. The only new changes are the
  // Game-only dialogue default, selecting Lin in the battle driver, extra
  // settlement observations and extracting the unchanged cave audio unlock.
  'c5098c263c3baad9431beb5d7927b30cd60ebcb440c4eacf7e47c84c86b3c5fb',
  '2822479acbfbea967fc66001b5bdb095341d7dcce85c89a8e8ce939a44dbbb04',
  '38c055efc2bff32f43256a3056a0907e4e07785f30be55040040d4773daa7384',
  '8f634c1878823733c0742556d7e7741543b78e963cc2925d727ec3f9ab20b2ba',
  'a2f7404d0d6da87d93a3f84579d2c5e6b41ece67de043e5edca8185eba6a9d09',
  'd19e5481da33bd132dfe700690f4731164723e9341dd836ddde408908ec72ca5',
  'ddfad11219bbbf5dcfca833b899a4ddd025403af997f5427fdb9eeaf7ac9ba01',
  // 033 adds native contact pauses and movement evidence. The changed
  // s044 entry itself is rebuilt. Only unchanged 025–031 inputs remain.
  'ad77fd31e3290cd6f3217727556d671faae3bfe598c425f0e1ee4b1917eccbb2',
  'a2494a179b0a31d95414507c647c19e99762af6b957d5c4e547b1affc4ada8bd',
  '4817864878116982884f500c3502a611a4caabc67ba0e7952f10d333601c45e6',
  '97872299c5872462dc19a742360be33c6087bc4eb1625c76624094f8a4a6ca72',
  '13dd898c95d05a377dfcae1cd4369bf4726ecb6b45123bf796d5821cc15aed7d',
  // 032 reuses the 031 input chain. Only the selected dialogue's cold
  // visual reads and the verified terminal scene label moved. Old input
  // and output hashes are bound together for each generation.
  '2ac4d39fa76b6b9d0b37fda1d42158c874cfa4015e784e9cfa73f5ed0fb4f2ec',
  '293826c54b2f5acf9258439cc1cab07f9b01f2543362274b46b5285c12dfcdd6',
  '7678717ea333ee2c3331d6f7d6a857a5656b469f8e94f1df886a79c78836e997',
  '6bafc5f2462bfe1886f2c968b45142ea1c57b160cb6da3ba0342b41eb71369b5',
  // 025–028 release prefix consumed by the 031 rebuild, see E2E-031-1.
  '4b97724cb2dde813681975f360c491005f946c283771bdf7b44486e242a3b302',
  'b033598ce2deeee5fa986682361b0b9e368ace91ad039fd64b51518050ba3f64',
  'fb6d8eeba8fda264001f336801401b8860a0b436f50577f0bf9e466c3be90a2e',
])

export function verifyProducerChange(recorded, current) {
  const delta = [...new Set([...Object.keys(recorded), ...Object.keys(current)])]
    .sort()
    .filter((k) => recorded[k] !== current[k])
    .map((k) => [k, recorded[k], current[k]])
  if (!delta.length) return
  const signature = sha256(JSON.stringify(delta))
  assert(
    reviewedProducers.has(signature),
    `unreviewed checkpoint producer changes: ${delta.map(([file]) => file).join(', ')}`,
  )
  return signature
}

export async function releasedInputs() {
  const pins = new Map()
  for (const [folder, hash, name = 'verify.json', boundary = '024'] of releases) {
    const file = resolve(repoRoot, 'build/e2e', folder, name)
    const bytes = await readFile(file).catch((e) => {
      if (e.code !== 'ENOENT') throw e
    })
    if (!bytes) continue
    assert.equal(sha256(bytes), hash, 'release receipt changed')
    const verdict = JSON.parse(bytes)
    assert.deepEqual(
      [verdict.kind, verdict.status, verdict.findings, verdict.sourceChanges],
      ['verify', 'passed', [], []],
    )
    const recording = verdict.recordings.find((r) => r.engine === 'reforge')
    let expected = recording.originals[0].sha256,
      path = recording.report,
      fragment = verdict.fragment
    while (fragment > boundary) {
      const data = await readFile(path).catch((e) => {
        if (e.code !== 'ENOENT') throw e
      })
      if (!data) break
      assert.equal(sha256(data), expected, 'released ancestor changed')
      const r = JSON.parse(data)
      assert.deepEqual(
        [
          r.engine,
          r.fragment,
          r.status,
          r.profile,
          r.checks.terminalRestore,
          r.persistence.freshContext,
        ],
        ['reforge', fragment, 'passed', 'verify', 'passed', true],
      )
      pins.set(expected, { fragment, release: hash })
      expected = r.predecessor.reportSha256
      path = r.predecessor.report
      fragment = String(Number(fragment) - 1).padStart(3, '0')
    }
  }
  return pins
}

// A retained input is bound to the original verdict and exact save. Check
// actual consumed data for the whole prefix, independently of program identity.
export async function checkReleasedInput(file, pins) {
  const { sha256: hash, value: r, path } = file
  const pin = pins.get(hash)
  if (!pin) return
  assert.deepEqual([r.fragment, r.engine], [pin.fragment, 'reforge'])
  const predecessor = { report: path, reportSha256: hash, sha256: r.checkpoint.sha256 }
  const {
    artifacts: [, saved],
  } = await readCheckpointInput(predecessor, 'reforge', pin.fragment)
  assert.equal(saved.binding.status, 'verified')
  const inputs = [
    ...new Set([...r.dependencies.definition.declared, ...r.dependencies.groups.inputs]),
  ]
  const current = await hashRepositoryFiles(repoRoot, inputs)
  for (const name of inputs) {
    if (
      name === 'projects/pal/content/locale.json' &&
      r.fragment <= '028' &&
      current[name] !== r.hashes[name]
    ) {
      // The only change is four previously absent body lines used by s037.
      // Prove the historical dictionary byte for byte, including whitespace.
      const text = await readFile(resolve(repoRoot, name), 'utf8')
      assert.equal(sha256(text), current[name])
      const delta = /^ {2}"dlg\.(?:3189|3193|3203|3205)": "李逍遥∶　",\n/gmu
      assert.equal(text.match(delta)?.length, 4)
      assert.equal(sha256(text.replace(delta, '')), r.hashes[name])
      continue
    }
    if (
      (name === 'projects/pal/content/shared-scripts.json' ||
        name === 'projects/pal/content/items.json') &&
      current[name] !== r.hashes[name]
    ) {
      // Match the complete historical program to the actual retained save.
      // The producer check separately binds both raw source hashes.
      const { checkpointSource, openCheckpointProject } = await import('./reforge-checkpoint.mjs')
      const scope = scopes.getStore()
      if (scope) scope.project ??= openCheckpointProject()
      const project = await (scope?.project ?? openCheckpointProject())
      const proof = await checkpointSource(JSON.parse(await readFile(saved.path)), project)
      if (name === 'projects/pal/content/items.json') {
        assert.deepEqual(proof?.receipt.items, ['290'])
        const raw = await readFile(resolve(repoRoot, name), 'utf8')
        assert.equal(sha256(raw), current[name])
        const items = JSON.parse(raw)
        const book = items.find((item) => item.id === '290')
        assert.equal(book.use.menuAfterUse, 'close')
        delete book.use.menuAfterUse
        assert.equal(sha256(`${JSON.stringify(items, null, 2)}\n`), r.hashes[name])
      } else assert.deepEqual(proof?.receipt.shared, ['environment-sound-three-stage'])
      continue
    }
    assert.equal(current[name], r.hashes[name], `checkpoint input changed: ${name}`)
  }
  return { pin, saved }
}

async function verifiedHistory(file, pins) {
  const historical = await checkReleasedInput(file, pins)
  if (!historical) return
  const current = await recordingDependencies(repoRoot, file.value.dependencies.definition)
  const changes = verifyProducerChange(file.value.hashes, current.hashes)
  return { ...historical, changes }
}

// Only the chain under inspection may use a retained prefix. A direct replay
// of a candidate recording must still prove its own live producer closure.
export async function certifiedPrefix(file, pins) {
  const first = await verifiedHistory(file, pins)
  if (!first) return
  let previous = file.value.predecessor
  for (let id = Number(file.value.fragment) - 1; id >= 25; id--) {
    const bytes = await readFile(previous.report)
    const hash = sha256(bytes)
    assert.equal(hash, previous.reportSha256)
    const prior = JSON.parse(bytes)
    assert.equal(prior.fragment, String(id).padStart(3, '0'))
    assert.equal(prior.checkpoint.sha256, previous.sha256)
    assert(await verifiedHistory({ sha256: hash, value: prior, path: previous.report }, pins))
    previous = prior.predecessor
  }
  return first
}

// A previous recording may be examined with its historical producer only
// inside a new, strictly checked run that consumes this exact predecessor.
// The scope is per comparison, never shared by concurrent verifications.
const scopes = new AsyncLocalStorage()

export function withCheckpointAncestors(verify, input) {
  return scopes.run({ parents: new Set(), input }, verify)
}

// Only the planner names a direct input, after authenticating its save
// against live content. Fresh runs can only refer to their predecessors.
function isCheckpointInput(scope, hash) {
  return Boolean(scope && hash && (scope.parents.has(hash) || scope.input === hash))
}

export async function historicalProducer(file) {
  const scope = scopes.getStore()
  if (!scope || file.value.engine !== 'reforge') return
  const nested = scope.parents.has(file.sha256)
  scope.parents.add(file.value.predecessor.reportSha256)
  if (!nested) return
  scope.pins ??= await releasedInputs()
  return verifiedHistory(file, scope.pins)
}

// The rebuilt 029 and 030 inputs predate the consecutive-key handoff.
// Pin the original reports and both updated producers. These routes still
// have to prove every consecutive world tick, input, draw and load commit.
const rebuiltInputs = new Set([
  '1d7fded600e342ce81cdb7537718dd18d85ebd0acb6e02b554f72a9d2cf2add0',
  '7311cc81953eb9e4eb728e7e0acf7d21fa166c2f1b3cb9d4c3090269a1b994bc',
])

// These sealed pre-transition tapes have no overflow. The reader still
// requires every draw, native cause, script receipt, save and fresh restore.
// Limit the codec transition to exactly these tapes and two source edits.
const beforeActionGraph = new Set([
  '62b69f462ce3a70a1e425659e02ce30f1c3ac5b64281e91ba892c6aee143a1ea',
  '62034ebf69a6707e3a786d76ab2e491d9d797888affcee17c42bcefc750cf330',
  'f2272f7716867a584f580213584c63184bc8cf0ad703b9197d6751f0cac44d47',
  '3060b4cfbd63972edc9c3d7e90af4dbb6312932da681ac431801e58ca6673d1c',
  '1e63fef7c30157fdfbebf01262726860c72191e251e4e664694b6c797770eec0',
  'ef9e5ae04fbab742bd7f48ce0a89272fe91c8dd78159e1a7cadf4976f75f7dc0',
  '05132925eb9bff2f904de6f51a9f172bc538bcfc8eb00a23a9f9e17c84de9782',
  'dd468535776d561c8be9f6f2fba9764ef6848dc61fbf85d54529d611962c1930',
])

// Game executes the original event table. These exact tomb reports end
// before the boss. The sole changed inspection input replaces a Reforge
// post-boss curtain with a cut. No Reforge checkpoint is admitted here.
const beforeCoffinCut = new Set([
  '65e7160f19548a17a7807433b204a59c1062822215d2d0db8a93e69522f68ba8',
  'a8bd96762825b84019476995b445fa6553bf1c2ba1f16b14e6c414f3c9943d85',
  '4f680e277635ad53ed5d2832eb57639ca45ba05b8f783c039d2ec72d22750a37',
])

// Game uses the event table. Only the two previously unvisited Reforge
// skull notices in s059 added their native 1400 ms close timer. Require
// the original Game receipts and exact old and new inspection inputs.
const beforeSkullNotices = new Set([
  '6676abf5620c85e63e0ecb8afb25075b41f12004406cb59aea490998d754ddf5',
  '3cba20fc400a6a0876b76f3a2b037a70875324c9244d05bd633f863478ee06d2',
  '7986a57c6f848de0ffb0536b93fe231e709e327485cb468a84039f6d4d2a7b62',
])

export function verifyRecordingHashes(file, current) {
  const recorded = file.value.hashes
  if (file.value.engine === 'game' && beforeSkullNotices.has(file.sha256)) {
    const scene = 'projects/pal/content/scenes/s059.json'
    assert.equal(
      recorded[scene],
      'e7511976db4478ea9f6b04b5c642963fcc08cefe60a8439c00a0e9748204f782',
    )
    assert.deepEqual(current, {
      ...recorded,
      [scene]: '072953d09818d97b5937fbbd2b7d76ee853b0c050af08c5fa5c401e6a918a761',
    })
    return
  }
  if (file.value.engine === 'game' && beforeCoffinCut.has(file.sha256)) {
    const scene = 'projects/pal/content/scenes/s065.json'
    assert.equal(
      recorded[scene],
      '8d96c42fe45d3074b2fb9fd436ee285f1408e8dd2f7fd235784379d0d7c5d3fa',
    )
    assert.deepEqual(current, {
      ...recorded,
      [scene]: 'f5216a3b25ae9fbbd8a585114f12d6c005ac58694a58f7efed9682a4ffb552f0',
    })
    return
  }
  if (
    beforeActionGraph.has(file.sha256) &&
    recorded['scripts/e2e/battle-scripted-defeat-observer.mjs'] ===
      '0871aeb7b0f0ae64a144e129e988cb3dd544612848d23416baa9bfd4c5a21e3d'
  ) {
    assert.equal(
      recorded['scripts/e2e/snapshot-graph.mjs'],
      'b7a750c363264b9d67e7a4e1ad119380351d3d1eb50078be2995f8a26607fad3',
    )
    assert.deepEqual(current, {
      ...recorded,
      'scripts/e2e/battle-scripted-defeat-observer.mjs':
        'fb7623f727f1959904274236e2d39b0a0a8d782558fee32180e0406f2a2bf5c1',
      'scripts/e2e/snapshot-graph.mjs':
        'f3c0d3173f634db077ac35726863146911e78bf6e7732917a4abd7fb0aa33577',
    })
    return
  }
  const scope = scopes.getStore()
  const input = isCheckpointInput(scope, file.sha256)
  // The two inputs to the accepted 039 preceded the new item timing proof.
  // Their scenes and automatic continuations are checked again below. Neither
  // route uses the added polling callback or reaches the guarded item.
  if (
    input &&
    [
      '682c7961cbf9d8fe1b6258e8a36a9afa3905a1c9ec1529bb795894493b800ac4',
      'fbc483536ff4bbeb57755f483e2d661d65e465b5c8238382730f54cbb31c5f6a',
    ].includes(file.sha256)
  ) {
    assert.deepEqual(current, {
      ...recorded,
      'scripts/e2e/suzhou-story.mjs':
        '10f16e43137fb39d4886b0212ae48a353a7313e7771db5a1a393a661bac1818f',
      'packages/reforge/src/checkpoint-content.ts':
        'e46a02f168ad8d5be65bd39ae725c5b694b20e4ee8ba209ac39e17486ed3b1f3',
    })
    return
  }
  // Rebuilt 035 ran on Reforge without sceneTimeline. Only Game 0x93
  // and the parallel fade probes changed. Reread every original cause.
  if (input && file.sha256 === '00f2c13df59255f15ce539cf63bb5c588140c9c285ce369aa0e61f699349eb63') {
    assert.deepEqual(current, {
      ...recorded,
      'packages/game/src/core/event-system.ts':
        'aca2e7f7cce23a1de4315b4082873155852cb4cd303b532192098271b544f8fd',
      'packages/game/src/core/game-state.ts':
        'e5fb19c4b4a99ad7066209d88a2f11df9eb795b7b5451fa695beecc331f18fb5',
      'scripts/e2e/opening-causal-instrumentation.mjs':
        '1a141941759347174c1e38bed1dbc3d3233bf3a4f7c9b01dc560fdce75a55975',
      'scripts/e2e/script-causal-observer.mjs':
        '52af9c9791cc5d91e4b476e19b18b7a331f1b03c3d696a4e5ea1d1ddd4b0a985',
    })
    return
  }
  // Replayed 032 has no battles. The only changes since its verification
  // are the per-landing watchdog and battle victory layer composition.
  // Pin each producer and recheck the complete movement and state evidence.
  if (input && file.sha256 === '33e4b42265ff340540db7d252d4dce8716da86c9e478f377b6f4e4c5e1cdcc5d') {
    assert.deepEqual(current, {
      ...recorded,
      'packages/reforge/src/battle/battle-host.ts':
        'e28419690a8bdb671c26f716cfeda432ea28cb176e9ee946026dfa9a6d734303',
      'packages/reforge/src/battle/battle-session.ts':
        'c0506a9e19389965818b5cd2a6ec63fab634f6a615330588150d6b790f0af810',
      'packages/reforge/src/main.ts':
        'bb0455a51d06300c88a9fc3d56c98334de96be1752420be15b13879bdd6bcf47',
      'scripts/e2e/committed-route.mjs':
        'a807c38a522a31b26bb64e444c10d68f5e4d2b9de11209712f6d1bd77a16c9cb',
    })
    return
  }
  if (input && rebuiltInputs.has(file.sha256)) {
    assert.deepEqual(current, {
      ...recorded,
      'scripts/e2e/committed-route.mjs':
        '1bea5f2c76d65125cd8005982ed8e6c123ba80e34f572d8b608c84b261d64148',
      'scripts/e2e/suzhou-story.mjs':
        'e1f2ce2a6be72df9b831a5101510a7f3cf707cf632521d99d9f1b536efbecfcc',
    })
    return
  }
  assert.deepEqual(recorded, current)
}

// The input contract has already verified the old bytes. Independently
// compare the live cursors against their recorded owners, stages, control
// frames and ordinals. Only the compiled program identity may differ.
function resumed(payload, digest) {
  const entries = new Map()
  const add = (key, cursor) => {
    if (!cursor?.resume) return
    assert.equal(cursor.resume.digest, digest, 'unexpected live continuation identity')
    entries.set(JSON.stringify(key), [cursor.behavior, cursor.at, cursor.resume.frames])
  }
  for (const [scene, actors] of Object.entries(payload.world.script?.behaviors.entities ?? {}))
    for (const [id, actor] of Object.entries(actors)) add(['world', scene, id], actor.auto?.cursor)
  for (const [scene, state] of Object.entries(payload.sceneRuntime))
    for (const [id, actor] of Object.entries(state.automatic))
      add(['runtime', scene, id], actor.cursor)
  return entries
}

async function verifiedAncestorProject(live, terminal, checkpointSource) {
  const compatible = await checkpointSource(terminal, live)
  if (!compatible) return live
  const old = new Map(compatible.originals.map((scene) => [scene.id, scene]))
  const scenes = live.scenes.map((scene) => old.get(scene.id) ?? scene)
  const project = Array.isArray(compatible.evidence)
    ? live.project
    : {
        ...live.project,
        sharedScripts: compatible.evidence.sharedScripts ?? live.project.sharedScripts,
        items: compatible.evidence.items ?? live.project.items,
      }
  const digest = await live.projectProgramDigest(project, scenes)
  assert.equal(digest, compatible.receipt.origin)
  return { ...live, project, scenes, digest }
}

// A running chapter restores the preceding terminal once, then never
// loads a second slot. Verify that commit and its world/runtime mirrors.
export async function verifyChapterDock(commit, parent) {
  const { checkpointSource, openCheckpointProject } = await import('./reforge-checkpoint.mjs')
  const scope = scopes.getStore()
  assert(scope && parent)
  scope.parents.add(parent)
  scope.project ??= openCheckpointProject()
  const live = await scope.project
  const proof = await checkpointSource(commit.inputPayload, live)
  assert.deepEqual(
    resumed(commit.payload, live.digest),
    resumed(commit.inputPayload, proof?.receipt.origin ?? live.digest),
  )
  return proof?.receipt
}

export async function verifyCheckpointCommits(first, last, reportHash) {
  const { checkpointSource, openCheckpointProject } = await import('./reforge-checkpoint.mjs')
  // Each comparison has an isolated snapshot of the canonical program.
  // Every actual pair of load commits still gets its own cursor checks.
  const scope = scopes.getStore()
  if (scope) scope.project ??= openCheckpointProject()
  const live = await (scope?.project ?? openCheckpointProject())
  // An ancestor may itself have been rebuilt before a later scene changed.
  // Verify the actual export against live first, then replay both checks
  // against its original full program. Never substitute a candidate run.
  const current = isCheckpointInput(scope, reportHash)
    ? await verifiedAncestorProject(live, last.inputPayload, checkpointSource)
    : live
  const proof = await checkpointSource(first.inputPayload, current)
  for (const [commit, origin] of [
    [first, proof?.receipt.origin ?? current.digest],
    [last, current.digest],
  ]) {
    const before = resumed(commit.inputPayload, origin)
    const after = resumed(commit.payload, current.digest)
    assert.deepEqual(after, before, 'automatic continuation changed across restore')
  }
  return proof?.receipt
}
