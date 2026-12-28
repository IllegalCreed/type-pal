import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { trailBoundaryFrames } from './guiyin-hike-stage.mjs'
import { hillside } from './guiyin-hillside.mjs'
import { ROAD } from './jade-gate-route.mjs'
import { verifyCaveTraversal } from './suzhou-cave-walk.mjs'
import { fieldBoundary } from './suzhou-fixed-walk.mjs'
import { readSuzhouRecording } from './suzhou-recording.mjs'

// Every crossing is an occurrence, including multiple traversals of the
// same scene. L12565 has no fade instruction between the two mountains.
const visits = {
  '054': {
    gates: [
      [903, 9772],
      [884, 9708],
      [801, 9712],
      [925, 9688],
    ],
    entries: [null, [11110, true, 'c8-9d186873b205'], 11107, 11105],
    lengths: [27, 55, 49, 90],
    tracks: [55, 55, 55, 78, 78],
  },
  '056': {
    gates: [
      [933, 10237],
      [1379, 12571],
    ],
    entries: [12931, 12651],
    lengths: [7, 115],
    tracks: [78, 78, 83],
    contacts: [
      [],
      [
        [1383, 87],
        [1381, 104],
      ],
    ],
  },
  '057': {
    gates: [
      [1364, 12545],
      [1414, 12607],
    ],
    entries: [12931, 12651],
    lengths: [122, 167],
    tracks: [83, 83, 83],
  },
  '058': {
    gates: [
      [1362, 12553],
      [1407, 12599],
      [1367, 12565],
    ],
    entries: [12931, 12651, 12929],
    lengths: [33, 101, 38],
    tracks: [83, 83, 83, 83],
    contacts: [
      [],
      [
        [1408, 14],
        [1409, 90],
      ],
      [],
    ],
  },
  '059': { gates: [[1372, 12619]], entries: [12925], lengths: [184], tracks: [83, 19] },
  '060': {
    gates: [[1427, 12631]],
    entries: [12925],
    lengths: [357],
    tracks: [19, 19],
    contacts: [
      [
        [1431, 67],
        [1433, 152],
        [1435, 224],
        [1436, 269],
        [1437, 330],
      ],
    ],
  },
  '063': {
    successor: hillside.walks[0],
    gates: [[1486, 12639]],
    entries: [12933],
    lengths: [10, 41],
    tracks: [33, 33],
  },
  '064': {
    gates: [
      [1496, 12647],
      [1506, 12950],
    ],
    entries: [12935, null],
    lengths: [2, 233],
    tracks: [33, 33, 33],
    contacts: [
      [],
      [
        [1513, 24],
        [1512, 79],
        [1511, 119],
        [1510, 144],
        [1509, 165],
        [1507, 207],
      ],
    ],
  },
  '065': { gates: [], entries: [], lengths: [188], tracks: [33] },
  '061': { gates: [], entries: [], lengths: [88], tracks: [19] },
}

export async function hikeSource(spec, contract) {
  const { walks, fragment } = spec
  const plan = contract ?? (spec.fights?.mountain ? spec.crossing : visits[fragment])
  if (spec.fights?.mountain)
    assert(Array.isArray(plan.contacts), 'declare contacts independently after discovery')
  const scenes = [
    spec.start.scene,
    ...walks.slice(0, plan.gates.length).map((leg) => leg.completion.scene),
  ]
  assert.deepEqual([...new Set(scenes)], Object.keys(spec.maps))
  assert.equal(plan.tracks.length, scenes.length)
  const fights = spec.fights ?? ROAD
  const source = await passageSource(Object.keys(spec.maps), [])
  const contacts = plan.contacts ?? spec.walks.map(() => [])
  return { ...source, spec, plan: { ...plan, fights, scenes, contacts } }
}
export async function readHikeRecording(path, engine, source, findings) {
  const { spec, plan } = source
  const { walks, freshStep, freshFacing } = spec
  return readSuzhouRecording(path, engine, source, findings, {
    ...spec,
    projectEntryFrames: plan.projectEntryFrames ?? trailBoundaryFrames,
    verifyWalk: (r, story, fresh) =>
      verifyCaveTraversal(r, story, fresh, source, {
        ...plan.fights,
        route: walks,
        freshStep,
        terminal: spec.end,
        successor: plan.successor,
        gates: plan.gates,
        contacts: plan.contacts,
        entries: plan.entries.map((ip) => (typeof ip === 'number' ? [ip, true] : ip)),
        boundary: fieldBoundary(freshStep, freshFacing),
        lengths: plan.lengths,
        triggerOwners: plan.fights.triggerOwners ?? [],
      }),
  })
}
