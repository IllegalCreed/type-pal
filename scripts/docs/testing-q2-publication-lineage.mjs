import assert from 'node:assert/strict'
import { composeTestingSourceStages } from './testing-source-stage-replay.mjs'
import {
  isTestingQ2CoverageSource,
  isTestingQ2DaliRainSource,
  isTestingQ2DaliSource,
  isTestingQ2DisplaySource,
  isTestingQ2EntryAutoSource,
  isTestingQ2EscortsSource,
  isTestingQ2ForestInnSource,
  isTestingQ2GaiLuojiaoSource,
  isTestingQ2InnSource,
  isTestingQ2NoticeSource,
  isTestingQ2PalaceSource,
  isTestingQ2PeachSource,
  isTestingQ2PhoenixSource,
  isTestingQ2PlacementSource,
  isTestingQ2RingSource,
  isTestingQ2RooftopSource,
  isTestingQ2ShangshuSource,
  isTestingQ2StoneElderSource,
  isTestingQ2TianGhostSource,
  isTestingQ2TombSource,
  isTestingQ2TowerFoxSource,
  isTestingQ2TowerMingSource,
  restoreTestingQ2CoverageSourceBindings,
  restoreTestingQ2DaliRainSourceBindings,
  restoreTestingQ2DaliSourceBindings,
  restoreTestingQ2DisplaySourceBindings,
  restoreTestingQ2EntryAutoSourceBindings,
  restoreTestingQ2EscortsSourceBindings,
  restoreTestingQ2ForestInnSourceBindings,
  restoreTestingQ2GaiLuojiaoSourceBindings,
  restoreTestingQ2InnSourceBindings,
  restoreTestingQ2NoticeSourceBindings,
  restoreTestingQ2PalaceSourceBindings,
  restoreTestingQ2PeachSourceBindings,
  restoreTestingQ2PhoenixSourceBindings,
  restoreTestingQ2PlacementSourceBindings,
  restoreTestingQ2RingSourceBindings,
  restoreTestingQ2RooftopSourceBindings,
  restoreTestingQ2ShangshuSourceBindings,
  restoreTestingQ2StoneElderSourceBindings,
  restoreTestingQ2TianGhostSourceBindings,
  restoreTestingQ2TombSourceBindings,
  restoreTestingQ2TowerFoxSourceBindings,
  restoreTestingQ2TowerMingSourceBindings,
  testingQ2CoveragePublicationBase,
  testingQ2DaliPublicationBase,
  testingQ2DaliRainPublicationBase,
  testingQ2DisplayPublicationBase,
  testingQ2EntryAutoPublicationBase,
  testingQ2EscortsPublicationBase,
  testingQ2ForestInnPublicationBase,
  testingQ2GaiLuojiaoPublicationBase,
  testingQ2InnPublicationBase,
  testingQ2NoticePublicationBase,
  testingQ2PalacePublicationBase,
  testingQ2PeachPublicationBase,
  testingQ2PhoenixPublicationBase,
  testingQ2PlacementPublicationBase,
  testingQ2RingPublicationBase,
  testingQ2RooftopPublicationBase,
  testingQ2ShangshuPublicationBase,
  testingQ2StoneElderPublicationBase,
  testingQ2TianGhostPublicationBase,
  testingQ2TombPublicationBase,
  testingQ2TowerFoxPublicationBase,
  testingQ2TowerMingPublicationBase,
} from './testing-world-source-bindings.mjs'

// Publication order. Each admitted stage depends on the immediately preceding
// stage. Only the stage's declared source files travel back to its predecessor.
const stages = [
  {
    revision: 'testingQ2CoverageSourceRevision',
    predecessor: testingQ2CoveragePublicationBase,
    isSource: isTestingQ2CoverageSource,
    restore: restoreTestingQ2CoverageSourceBindings,
    drift: (path) => `Q2 source differs from the fixed candidate: ${path}`,
  },
  {
    revision: 'testingQ2PlacementSourceRevision',
    predecessor: testingQ2PlacementPublicationBase,
    isSource: isTestingQ2PlacementSource,
    restore: restoreTestingQ2PlacementSourceBindings,
    drift: 'item placement source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2PeachSourceRevision',
    predecessor: testingQ2PeachPublicationBase,
    isSource: isTestingQ2PeachSource,
    restore: restoreTestingQ2PeachSourceBindings,
    drift: 'peach grove source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2NoticeSourceRevision',
    predecessor: testingQ2NoticePublicationBase,
    isSource: isTestingQ2NoticeSource,
    restore: restoreTestingQ2NoticeSourceBindings,
    drift: 'world notice source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2EntryAutoSourceRevision',
    predecessor: testingQ2EntryAutoPublicationBase,
    isSource: isTestingQ2EntryAutoSource,
    restore: restoreTestingQ2EntryAutoSourceBindings,
    drift: 'entry auto source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2RooftopSourceRevision',
    predecessor: testingQ2RooftopPublicationBase,
    isSource: isTestingQ2RooftopSource,
    restore: restoreTestingQ2RooftopSourceBindings,
    drift: 'rooftop source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2RingSourceRevision',
    predecessor: testingQ2RingPublicationBase,
    isSource: isTestingQ2RingSource,
    restore: restoreTestingQ2RingSourceBindings,
    drift: 'ring source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2InnSourceRevision',
    predecessor: testingQ2InnPublicationBase,
    isSource: isTestingQ2InnSource,
    restore: restoreTestingQ2InnSourceBindings,
    drift: 'inn source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2EscortsSourceRevision',
    predecessor: testingQ2EscortsPublicationBase,
    isSource: isTestingQ2EscortsSource,
    restore: restoreTestingQ2EscortsSourceBindings,
    drift: 'inn escorts source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2TombSourceRevision',
    predecessor: testingQ2TombPublicationBase,
    isSource: isTestingQ2TombSource,
    restore: restoreTestingQ2TombSourceBindings,
    drift: 'tomb source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2TowerFoxSourceRevision',
    predecessor: testingQ2TowerFoxPublicationBase,
    isSource: isTestingQ2TowerFoxSource,
    restore: restoreTestingQ2TowerFoxSourceBindings,
    drift: 'tower fox source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2TianGhostSourceRevision',
    predecessor: testingQ2TianGhostPublicationBase,
    isSource: isTestingQ2TianGhostSource,
    restore: restoreTestingQ2TianGhostSourceBindings,
    drift: 'Tian Gui Huang source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2TowerMingSourceRevision',
    predecessor: testingQ2TowerMingPublicationBase,
    isSource: isTestingQ2TowerMingSource,
    restore: restoreTestingQ2TowerMingSourceBindings,
    drift: 'Tower Ming source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2GaiLuojiaoSourceRevision',
    predecessor: testingQ2GaiLuojiaoPublicationBase,
    isSource: isTestingQ2GaiLuojiaoSource,
    restore: restoreTestingQ2GaiLuojiaoSourceBindings,
    drift: 'Gai Luojiao source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2PhoenixSourceRevision',
    predecessor: testingQ2PhoenixPublicationBase,
    isSource: isTestingQ2PhoenixSource,
    restore: restoreTestingQ2PhoenixSourceBindings,
    drift: 'Phoenix source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2StoneElderSourceRevision',
    predecessor: testingQ2StoneElderPublicationBase,
    isSource: isTestingQ2StoneElderSource,
    restore: restoreTestingQ2StoneElderSourceBindings,
    drift: 'Stone Elder source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2ForestInnSourceRevision',
    predecessor: testingQ2ForestInnPublicationBase,
    isSource: isTestingQ2ForestInnSource,
    restore: restoreTestingQ2ForestInnSourceBindings,
    drift: 'forest inn source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2ShangshuSourceRevision',
    predecessor: testingQ2ShangshuPublicationBase,
    isSource: isTestingQ2ShangshuSource,
    restore: restoreTestingQ2ShangshuSourceBindings,
    drift: 'Shangshu source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2DaliSourceRevision',
    predecessor: testingQ2DaliPublicationBase,
    isSource: isTestingQ2DaliSource,
    restore: restoreTestingQ2DaliSourceBindings,
    drift: 'Dali split source differs from the frozen candidate',
  },
  {
    revision: 'testingQ2DaliRainSourceRevision',
    predecessor: testingQ2DaliRainPublicationBase,
    isSource: isTestingQ2DaliRainSource,
    restore: restoreTestingQ2DaliRainSourceBindings,
    drift: 'Dali rain split source differs from its candidate',
  },
  {
    revision: 'testingQ2PalaceSourceRevision',
    predecessor: testingQ2PalacePublicationBase,
    isSource: isTestingQ2PalaceSource,
    restore: restoreTestingQ2PalaceSourceBindings,
    drift: 'palace presentation source differs from its candidate',
  },
  {
    revision: 'testingQ2DisplaySourceRevision',
    predecessor: testingQ2DisplayPublicationBase,
    isSource: isTestingQ2DisplaySource,
    restore: restoreTestingQ2DisplaySourceBindings,
    drift: 'Q2 display source differs from its candidate',
  },
]

export function loadTestingQ2PublicationLineage({
  admission,
  precedingRevision,
  readCurrent,
  readBeforeVersionRebinding,
  loadTree,
}) {
  const admitted = []
  let predecessor = precedingRevision
  for (const stage of stages) {
    const revision = admission[stage.revision]
    if (revision) {
      assert(predecessor && /^[a-f0-9]{40}$/u.test(revision), stage.revision)
      const candidate = loadTree(revision)
      const base = loadTree(stage.predecessor)
      admitted.push({
        stage,
        candidate,
        base,
        // Display was accepted against the source view before version rebinding.
        readDocumentSource:
          stage.revision === 'testingQ2DisplaySourceRevision'
            ? readBeforeVersionRebinding
            : undefined,
      })
    }
    predecessor = revision
  }

  return composeTestingSourceStages(readCurrent, admitted)
}
