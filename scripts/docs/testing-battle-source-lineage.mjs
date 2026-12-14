import assert from 'node:assert/strict'
import { isTestingAcquisitionSourcePath } from './testing-acquisition-source-bridge.mjs'
import {
  assertTestingBattleClosureAddition,
  assertTestingBattlePublication,
  assertTestingBattleSessionSourceBridge,
  assertTestingProjectVictoryVersionSource,
  isTestingBattleCasualtyRosterSource,
  isTestingBattleClosureSource,
  isTestingBattleConditionalSpellSource,
  isTestingBattleCooperativeRosterSource,
  isTestingBattleDefeatSourcePath,
  isTestingBattleEnemyColorSource,
  isTestingBattleEnemyTransformSource,
  isTestingBattleEscapeSpellSource,
  isTestingBattleGuAndConfusionSource,
  isTestingBattleHandoffHistoricalSource,
  isTestingBattleHidingSource,
  isTestingBattleItemUseSource,
  isTestingBattleLearnedSkillsSource,
  isTestingBattleLifecycleSource,
  isTestingBattlePoisonNarrationSource,
  isTestingBattleReviewSource,
  isTestingBattleSceneObserverSource,
  isTestingBattleSessionEvidencePath,
  isTestingBattleSpellCurrencySource,
  isTestingBattleSpellFeedbackSource,
  isTestingBattleSummonDivisionSource,
  isTestingBattleSummonSource,
  isTestingBattleThrowStatusSource,
  isTestingBattleWindBlowSource,
  restoreTestingBattleActionCadenceSourceBindings,
  restoreTestingBattleCasualtyRosterSourceBindings,
  restoreTestingBattleClosureSourceBindings,
  restoreTestingBattleConditionalSpellSourceBindings,
  restoreTestingBattleCooperativeRosterSourceBindings,
  restoreTestingBattleDefeatSourceBindings,
  restoreTestingBattleEnemyColorSourceBindings,
  restoreTestingBattleEnemySpellShakeSourceBindings,
  restoreTestingBattleEnemyTransformSourceBindings,
  restoreTestingBattleEscapeSpellSourceBindings,
  restoreTestingBattleGuAndConfusionSourceBindings,
  restoreTestingBattleHandoffSourceBindings,
  restoreTestingBattleHidingSourceBindings,
  restoreTestingBattleItemUseSourceBindings,
  restoreTestingBattleLearnedSkillsSourceBindings,
  restoreTestingBattleLifecycleSourceBindings,
  restoreTestingBattlePoisonNarrationSourceBindings,
  restoreTestingBattleReviewSourceBindings,
  restoreTestingBattleSceneObserverSourceBindings,
  restoreTestingBattleScriptedShakeSourceBindings,
  restoreTestingBattleSpellCurrencySourceBindings,
  restoreTestingBattleSpellFeedbackSourceBindings,
  restoreTestingBattleSummonDivisionSourceBindings,
  restoreTestingBattleSummonPlaybackSourceBindings,
  restoreTestingBattleSummonSourceBindings,
  restoreTestingBattleThrowStatusSourceBindings,
  restoreTestingBattleVictorySourceBindings,
  restoreTestingBattleWindBlowSourceBindings,
  restoreTestingProjectVictoryVersionBindings,
  testingBattleActionCadencePublicationBase,
  testingBattleCasualtyRosterPublicationBase,
  testingBattleClosurePublicationBase,
  testingBattleConditionalSpellPublicationBase,
  testingBattleCooperativeRosterPublicationBase,
  testingBattleDefeatSourceRevision,
  testingBattleEnemyColorPublicationBase,
  testingBattleEnemySpellShakePublicationBase,
  testingBattleEnemyTransformPublicationBase,
  testingBattleEscapeSpellPublicationBase,
  testingBattleGuAndConfusionPublicationBase,
  testingBattleHandoffPublicationBase,
  testingBattleHandoffSourceRevision,
  testingBattleHidingPublicationBase,
  testingBattleItemUsePublicationBase,
  testingBattleLearnedSkillsPublicationBase,
  testingBattleLifecyclePublicationBase,
  testingBattlePoisonNarrationPublicationBase,
  testingBattlePublicationBase,
  testingBattleReviewPublicationBase,
  testingBattleSceneObserverPublicationBase,
  testingBattleScriptedShakePublicationBase,
  testingBattleSessionCadenceBase,
  testingBattleSessionCasualtyBase,
  testingBattleSessionCasualtyDialogueBase,
  testingBattleSessionCooperativeRecoveryBase,
  testingBattleSessionEnemyCastBase,
  testingBattleSessionItemEffectsBase,
  testingBattleSessionMechanismBase,
  testingBattleSessionPlayerActionsBase,
  testingBattleSessionPortraitBase,
  testingBattleSessionPresentationBase,
  testingBattleSessionSourcePath,
  testingBattleSessionSpecialStatusBase,
  testingBattleSessionThrowFeedbackBase,
  testingBattleSpellCurrencyPublicationBase,
  testingBattleSpellFeedbackPublicationBase,
  testingBattleSummonDivisionPublicationBase,
  testingBattleSummonPlaybackPublicationBase,
  testingBattleSummonPublicationBase,
  testingBattleThrowStatusPublicationBase,
  testingBattleVictoryPublicationBase,
  testingBattleVictorySourceRevision,
  testingBattleWindBlowPublicationBase,
  testingProjectVictoryPublicationBase,
  testingProjectVictoryVersionPath,
} from './testing-battle-publication.mjs'
import { loadTestingQ2PublicationLineage } from './testing-q2-publication-lineage.mjs'
import { composeTestingSourceStages } from './testing-source-stage-replay.mjs'
import {
  isTestingCliffEntrySource,
  isTestingPartyPoseSource,
  isTestingSceneItemExitSource,
  isTestingStoryPresentationSource,
  isTestingWorldAwarenessSource,
  isTestingWorldItemTargetSource,
  restoreTestingCliffEntrySourceBindings,
  restoreTestingPartyPoseSourceBindings,
  restoreTestingSceneItemExitSourceBindings,
  restoreTestingStoryPresentationSourceBindings,
  restoreTestingWorldAwarenessSourceBindings,
  restoreTestingWorldItemTargetSourceBindings,
  testingCliffEntryPublicationBase,
  testingPartyPosePublicationBase,
  testingSceneItemExitPublicationBase,
  testingStoryPresentationPublicationBase,
  testingWorldAwarenessPublicationBase,
  testingWorldItemTargetPublicationBase,
} from './testing-world-source-bindings.mjs'

const catalogPath = 'docs/testing/catalog.json'

const sessionPredecessors = {
  mechanismFixed: testingBattleSessionMechanismBase,
  portraitFixed: testingBattleSessionPortraitBase,
  presentationFixed: testingBattleSessionPresentationBase,
  cadenceFixed: testingBattleSessionCadenceBase,
  casualtyFixed: testingBattleSessionCasualtyBase,
  casualtyDialogueFixed: testingBattleSessionCasualtyDialogueBase,
  playerActionsFixed: testingBattleSessionPlayerActionsBase,
  cooperativeRecoveryFixed: testingBattleSessionCooperativeRecoveryBase,
  itemEffectsFixed: testingBattleSessionItemEffectsBase,
  throwFeedbackFixed: testingBattleSessionThrowFeedbackBase,
  enemyCastFixed: testingBattleSessionEnemyCastBase,
  specialStatusFixed: testingBattleSessionSpecialStatusBase,
}

/** The original session publication checks each accepted predecessor separately. */
export function loadTestingBattlePublicationBase(revision, acquisitionBase, loadFixedCatalog) {
  if (revision === undefined) return undefined
  assert(
    acquisitionBase && revision === testingBattlePublicationBase,
    'battle publication requires the fixed accepted acquisition predecessor',
  )
  const fixed = (revision) => ({ revision, readSource: loadFixedCatalog(revision).read })
  return {
    fixed: fixed(revision),
    ...Object.fromEntries(
      Object.entries(sessionPredecessors).map(([name, predecessor]) => [name, fixed(predecessor)]),
    ),
  }
}

// Oldest first. Every admitted revision requires the immediately preceding
// accepted candidate, even when a particular path does not use both stages.
const battleStages = [
  {
    revisionKey: 'testingBattleSummonSourceRevision',
    predecessor: testingBattleSummonPublicationBase,
    requires: 'battle summon source bridge requires the fixed prior battle closure',
    isSource: isTestingBattleSummonSource,
    restore: restoreTestingBattleSummonSourceBindings,
    drift: 'battle summon source differs from its fixed candidate',
  },
  {
    revisionKey: 'testingBattleSummonDivisionSourceRevision',
    predecessor: testingBattleSummonDivisionPublicationBase,
    requires: 'battle summon and division source bridge requires the fixed summon predecessor',
    isSource: isTestingBattleSummonDivisionSource,
    restore: restoreTestingBattleSummonDivisionSourceBindings,
    drift: (path) => `battle summon and division source differs from its fixed candidate: ${path}`,
  },
  {
    revisionKey: 'testingBattleEnemyColorSourceRevision',
    predecessor: testingBattleEnemyColorPublicationBase,
    requires: 'enemy color observation bridge requires the fixed summon and division predecessor',
    isSource: isTestingBattleEnemyColorSource,
    restore: restoreTestingBattleEnemyColorSourceBindings,
    drift: (path) => `enemy color observation source changed: ${path}`,
  },
  {
    revisionKey: 'testingBattleSummonPlaybackSourceRevision',
    predecessor: testingBattleSummonPlaybackPublicationBase,
    requires: 'summon playback source bridge requires the fixed preceding observation revision',
    isSource: (path) => path === testingBattleSessionSourcePath,
    restore: restoreTestingBattleSummonPlaybackSourceBindings,
    drift: (path) => `enemy summon playback source changed: ${path}`,
  },
  {
    revisionKey: 'testingBattleSpellFeedbackSourceRevision',
    predecessor: testingBattleSpellFeedbackPublicationBase,
    requires: 'spell feedback source bridge requires the fixed preceding playback revision',
    isSource: isTestingBattleSpellFeedbackSource,
    restore: restoreTestingBattleSpellFeedbackSourceBindings,
    drift: (path) => `enemy spell feedback source changed: ${path}`,
  },
  {
    revisionKey: 'testingBattleActionCadenceSourceRevision',
    predecessor: testingBattleActionCadencePublicationBase,
    requires:
      'battle action cadence source bridge requires the fixed preceding spell feedback revision',
    isSource: (path) => path === testingBattleSessionSourcePath,
    restore: restoreTestingBattleActionCadenceSourceBindings,
    drift: 'battle action cadence source differs from its fixed candidate',
  },
  {
    revisionKey: 'testingBattleEnemyTransformSourceRevision',
    predecessor: testingBattleEnemyTransformPublicationBase,
    requires: 'battle enemy transform source bridge requires the fixed preceding cadence revision',
    isSource: isTestingBattleEnemyTransformSource,
    restore: restoreTestingBattleEnemyTransformSourceBindings,
    drift: 'battle transform source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleSceneObserverSourceRevision',
    predecessor: testingBattleSceneObserverPublicationBase,
    requires: 'battle scene observer bridge requires the fixed preceding transform revision',
    isSource: isTestingBattleSceneObserverSource,
    restore: restoreTestingBattleSceneObserverSourceBindings,
    drift: 'battle scene observer differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleCooperativeRosterSourceRevision',
    predecessor: testingBattleCooperativeRosterPublicationBase,
    requires:
      'battle cooperative source bridge requires the fixed preceding scene observer revision',
    isSource: isTestingBattleCooperativeRosterSource,
    restore: restoreTestingBattleCooperativeRosterSourceBindings,
    drift: 'battle cooperative source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleCasualtyRosterSourceRevision',
    predecessor: testingBattleCasualtyRosterPublicationBase,
    requires: 'battle casualty source bridge requires the fixed preceding cooperative revision',
    isSource: isTestingBattleCasualtyRosterSource,
    restore: restoreTestingBattleCasualtyRosterSourceBindings,
    drift: 'battle casualty source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleLearnedSkillsSourceRevision',
    predecessor: testingBattleLearnedSkillsPublicationBase,
    requires: 'battle learned-skills source bridge requires the fixed preceding casualty revision',
    isSource: isTestingBattleLearnedSkillsSource,
    restore: restoreTestingBattleLearnedSkillsSourceBindings,
    drift: 'battle learned-skills source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleScriptedShakeSourceRevision',
    predecessor: testingBattleScriptedShakePublicationBase,
    requires:
      'battle scripted shake source bridge requires the fixed preceding learned-skills revision',
    isSource: (path) => path === testingBattleSessionSourcePath,
    restore: restoreTestingBattleScriptedShakeSourceBindings,
    drift: 'battle scripted shake source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleWindBlowSourceRevision',
    predecessor: testingBattleWindBlowPublicationBase,
    requires: 'battle wind blow source bridge requires the fixed preceding scripted shake revision',
    isSource: isTestingBattleWindBlowSource,
    restore: restoreTestingBattleWindBlowSourceBindings,
    drift: 'battle wind blow source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleConditionalSpellSourceRevision',
    predecessor: testingBattleConditionalSpellPublicationBase,
    requires:
      'battle conditional spell source bridge requires the fixed preceding wind blow revision',
    isSource: isTestingBattleConditionalSpellSource,
    restore: restoreTestingBattleConditionalSpellSourceBindings,
    drift: 'battle conditional spell source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleGuAndConfusionSourceRevision',
    predecessor: testingBattleGuAndConfusionPublicationBase,
    requires:
      'battle Gu and confusion source bridge requires the fixed preceding conditional spell revision',
    isSource: isTestingBattleGuAndConfusionSource,
    restore: restoreTestingBattleGuAndConfusionSourceBindings,
    drift: 'battle Gu and confusion source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleSpellCurrencySourceRevision',
    predecessor: testingBattleSpellCurrencyPublicationBase,
    requires:
      'battle spell currency source bridge requires the fixed preceding Gu and confusion revision',
    isSource: isTestingBattleSpellCurrencySource,
    restore: restoreTestingBattleSpellCurrencySourceBindings,
    drift: 'battle spell currency source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleEscapeSpellSourceRevision',
    predecessor: testingBattleEscapeSpellPublicationBase,
    requires:
      'battle escape spell source bridge requires the fixed preceding spell currency revision',
    isSource: isTestingBattleEscapeSpellSource,
    restore: restoreTestingBattleEscapeSpellSourceBindings,
    drift: 'battle escape spell source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleEnemySpellShakeSourceRevision',
    predecessor: testingBattleEnemySpellShakePublicationBase,
    requires:
      'battle enemy spell shake source bridge requires the fixed preceding escape spell revision',
    isSource: (path) => path === testingBattleSessionSourcePath,
    restore: restoreTestingBattleEnemySpellShakeSourceBindings,
    drift: 'battle enemy spell shake source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleItemUseSourceRevision',
    predecessor: testingBattleItemUsePublicationBase,
    requires:
      'battle item use source bridge requires the fixed preceding enemy spell shake revision',
    isSource: isTestingBattleItemUseSource,
    restore: restoreTestingBattleItemUseSourceBindings,
    drift: 'battle item use source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleHidingSourceRevision',
    predecessor: testingBattleHidingPublicationBase,
    requires: 'battle hiding source bridge requires the fixed preceding item use revision',
    isSource: isTestingBattleHidingSource,
    restore: restoreTestingBattleHidingSourceBindings,
    drift: 'battle hiding source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattleThrowStatusSourceRevision',
    predecessor: testingBattleThrowStatusPublicationBase,
    requires: 'battle throw status source bridge requires the fixed preceding hiding revision',
    isSource: isTestingBattleThrowStatusSource,
    restore: restoreTestingBattleThrowStatusSourceBindings,
    drift: 'battle throw status source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingBattlePoisonNarrationSourceRevision',
    predecessor: testingBattlePoisonNarrationPublicationBase,
    requires:
      'battle poison narration source bridge requires the fixed preceding throw status revision',
    isSource: isTestingBattlePoisonNarrationSource,
    restore: restoreTestingBattlePoisonNarrationSourceBindings,
    drift: 'battle poison narration source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingWorldItemTargetSourceRevision',
    predecessor: testingWorldItemTargetPublicationBase,
    requires:
      'world item target source bridge requires the fixed preceding poison narration revision',
    isSource: isTestingWorldItemTargetSource,
    restore: restoreTestingWorldItemTargetSourceBindings,
    drift: 'world item target source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingWorldAwarenessSourceRevision',
    predecessor: testingWorldAwarenessPublicationBase,
    requires: 'world incense source bridge requires the fixed preceding item target revision',
    isSource: isTestingWorldAwarenessSource,
    restore: restoreTestingWorldAwarenessSourceBindings,
    drift: 'world incense source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingSceneItemExitSourceRevision',
    predecessor: testingSceneItemExitPublicationBase,
    requires: 'scene item exit source bridge requires the fixed preceding world incense revision',
    isSource: isTestingSceneItemExitSource,
    restore: restoreTestingSceneItemExitSourceBindings,
    drift: 'scene item exit source differs from the frozen candidate',
  },
  {
    revisionKey: 'testingStoryPresentationSourceRevision',
    predecessor: testingStoryPresentationPublicationBase,
    requires: 'story presentation source bridge requires the fixed scene item exit revision',
    isSource: isTestingStoryPresentationSource,
    restore: restoreTestingStoryPresentationSourceBindings,
    drift: 'story presentation source differs from the frozen candidate',
  },
]

const cliffEntryStage = {
  revisionKey: 'testingCliffEntrySourceRevision',
  predecessor: testingCliffEntryPublicationBase,
  requires: 'cliff entry bridge requires the fixed story presentation revision',
  isSource: isTestingCliffEntrySource,
  restore: restoreTestingCliffEntrySourceBindings,
  drift: 'cliff entry source differs from the frozen candidate',
}

// The published E2E stage documents use this specific replay on its own.
const partyPoseStage = {
  revisionKey: 'testingPartyPoseSourceRevision',
  predecessor: testingPartyPosePublicationBase,
  requires: 'party pose source needs the fixed cliff candidate',
  isSource: isTestingPartyPoseSource,
  restore: restoreTestingPartyPoseSourceBindings,
  drift: 'party pose source differs from the frozen candidate',
}

const battleLifecycleStage = {
  isSource: isTestingBattleLifecycleSource,
  restore: restoreTestingBattleLifecycleSourceBindings,
  drift: (path) => `source differs from frozen battle lifecycle candidate: ${path}`,
}
const battleReviewStage = {
  isSource: isTestingBattleReviewSource,
  restore: restoreTestingBattleReviewSourceBindings,
  drift: (path) => `source differs from frozen battle review candidate: ${path}`,
}

export function loadTestingBattleSourceLineage({
  admission,
  publication,
  readCurrent,
  readBeforeVersionRebinding,
  loadTree,
}) {
  function loadStage(revision, requires) {
    if (revision === undefined) return undefined
    assert(requires.predecessor && /^[a-f0-9]{40}$/u.test(revision), requires.message)
    return loadTree(revision)
  }

  // These encounter admissions name one exact candidate, not any fixed revision.
  const defeatRevision = admission.testingBattleDefeatSourceRevision
  let defeatSource
  if (defeatRevision !== undefined) {
    assert(
      publication?.casualtyDialogueFixed && defeatRevision === testingBattleDefeatSourceRevision,
      'defeat source bridge requires the fixed Q2 battle lineage',
    )
    defeatSource = loadTree(defeatRevision)
  }
  const victoryRevision = admission.testingBattleVictorySourceRevision
  let victorySource
  let victoryPredecessor
  if (victoryRevision !== undefined) {
    assert(
      defeatSource && victoryRevision === testingBattleVictorySourceRevision,
      'victory source bridge requires the fixed post-defeat Q2 candidate',
    )
    victorySource = loadTree(victoryRevision)
    victoryPredecessor = loadTree(testingBattleVictoryPublicationBase)
  }
  const handoffRevision = admission.testingBattleHandoffSourceRevision
  let handoffSource
  let handoffPredecessor
  if (handoffRevision !== undefined) {
    assert(
      victorySource && handoffRevision === testingBattleHandoffSourceRevision,
      'hostile handoff source bridge requires the fixed Q2 successor',
    )
    handoffSource = loadTree(handoffRevision)
    handoffPredecessor = loadTree(testingBattleHandoffPublicationBase)
  }

  const lifecycleSource = loadStage(admission.testingBattleLifecycleSourceRevision, {
    predecessor: handoffSource,
    message: 'battle lifecycle source bridge requires the fixed encounter lineage',
  })
  const lifecycle = lifecycleSource && {
    stage: battleLifecycleStage,
    candidate: lifecycleSource,
    base: loadTree(testingBattleLifecyclePublicationBase),
  }
  const reviewSource = loadStage(admission.testingBattleReviewSourceRevision, {
    predecessor: lifecycleSource,
    message: 'battle review source bridge requires the fixed lifecycle lineage',
  })
  const review = reviewSource && {
    stage: battleReviewStage,
    candidate: reviewSource,
    base: loadTree(testingBattleReviewPublicationBase),
  }
  const closureRevision = admission.testingBattleClosureSourceRevision
  const closureSource = loadStage(closureRevision, {
    predecessor: reviewSource,
    message: 'battle closure source bridge requires the fixed prior review',
  })
  const preClosure = closureSource && loadTree(testingBattleClosurePublicationBase)

  const admitted = []
  let previous = closureSource
  for (const stage of battleStages) {
    const revision = admission[stage.revisionKey]
    previous = loadStage(revision, { predecessor: previous, message: stage.requires })
    if (previous) admitted.push({ stage, candidate: previous, base: loadTree(stage.predecessor) })
  }

  const cliffRevision = admission[cliffEntryStage.revisionKey]
  if (cliffRevision) {
    assert(previous, cliffEntryStage.requires)
    admitted.push({
      stage: cliffEntryStage,
      candidate: loadTree(cliffRevision),
      base: loadTree(cliffEntryStage.predecessor),
    })
  }
  const partyPoseRevision = admission[partyPoseStage.revisionKey]
  let partyPose
  if (partyPoseRevision) {
    const candidate = loadStage(partyPoseRevision, {
      predecessor: cliffRevision,
      message: partyPoseStage.requires,
    })
    partyPose = { stage: partyPoseStage, candidate, base: loadTree(partyPoseStage.predecessor) }
  }
  const q2 = loadTestingQ2PublicationLineage({
    admission,
    precedingRevision: partyPoseRevision,
    readCurrent,
    readBeforeVersionRebinding,
    loadTree,
  })
  const party = composeTestingSourceStages(q2.read, partyPose ? [partyPose] : [])
  const battleAndWorld = composeTestingSourceStages(party.read, admitted)
  const beforeClosure = (path, bytes) =>
    battleAndWorld.restore(path, party.restore(path, q2.restore(path, bytes)))

  // Closure uses the replayed document view for its source and receipt reads.
  const closureInputs = preClosure && {
    revision: closureRevision,
    readSource: (path) => beforeClosure(path, battleAndWorld.read(path)),
    readBase: preClosure.read,
    readFixed: closureSource.read,
  }
  const readBeforeClosure = (path) => {
    const current = battleAndWorld.read(path)
    if (!preClosure || !isTestingBattleClosureSource(path)) return current
    assert(
      current?.equals(closureSource.read(path)),
      `source differs from frozen battle closure candidate: ${path}`,
    )
    return preClosure.read(path)
  }
  const lifecycleAndReview = composeTestingSourceStages(
    readBeforeClosure,
    [lifecycle, review].filter(Boolean),
  )

  const projectVictoryBase = handoffSource && loadTree(testingProjectVictoryPublicationBase)
  const projectVictoryInputs = projectVictoryBase && {
    readBase: projectVictoryBase.read,
    readFixed: handoffSource.read,
    readSource: lifecycleAndReview.read,
  }
  const beforeProjectVictory = (path, bytes) =>
    projectVictoryInputs
      ? restoreTestingProjectVictoryVersionBindings(path, bytes, projectVictoryInputs)
      : bytes
  const publicationInputs = publication && {
    readSource: handoffPredecessor?.read ?? readCurrent,
    ...publication,
  }

  return {
    restorePublishedStage(path, bytes) {
      return beforeProjectVictory(path, party.restore(path, bytes))
    },

    assertClosureAddition(path, bytes) {
      if (closureInputs)
        assertTestingBattleClosureAddition(path, beforeClosure(path, bytes), closureInputs)
    },

    restore(path, bytes) {
      const priorClosure = beforeClosure(path, bytes)
      const priorReview = closureInputs
        ? restoreTestingBattleClosureSourceBindings(path, priorClosure, closureInputs)
        : priorClosure
      const current = beforeProjectVictory(path, lifecycleAndReview.restore(path, priorReview))
      const beforeHandoff = handoffSource
        ? restoreTestingBattleHandoffSourceBindings(path, current, {
            readSource: lifecycleAndReview.read,
            readBase: handoffPredecessor.read,
            readFixed: handoffSource.read,
          })
        : current
      if (!defeatSource) return beforeHandoff
      const beforeVictory = victorySource
        ? restoreTestingBattleVictorySourceBindings(path, beforeHandoff, {
            readSource: handoffPredecessor?.read ?? readCurrent,
            readBase: victoryPredecessor.read,
            readFixed: victorySource.read,
          })
        : beforeHandoff
      return restoreTestingBattleDefeatSourceBindings(path, beforeVictory, {
        readSource: victoryPredecessor?.read ?? readCurrent,
        readBase: publication.casualtyDialogueFixed.readSource,
        readFixed: defeatSource.read,
      })
    },

    acceptedPublicationPredecessor(path, bytes) {
      return publication && (path === catalogPath || isTestingBattleSessionEvidencePath(path))
        ? publication.fixed.readSource(path)
        : bytes
    },

    assertPublication(path, predecessor, current, additions) {
      if (!publicationInputs) return
      if (path === catalogPath)
        assertTestingBattlePublication(predecessor, current, additions, publicationInputs)
      if (isTestingBattleSessionEvidencePath(path))
        assertTestingBattleSessionSourceBridge(path, predecessor, current, publicationInputs)
    },

    readAcquisitionSource(path) {
      // The acquisition bridge replays the session caller it accepted before Q2.
      if (publication && path === testingBattleSessionSourcePath)
        return publication.fixed.readSource(path)
      if (projectVictoryInputs && path === testingProjectVictoryVersionPath) {
        assertTestingProjectVictoryVersionSource(projectVictoryInputs)
        return projectVictoryBase.read(path)
      }
      return lifecycleAndReview.read(path)
    },

    assertAcquisitionPredecessor(path, fixed) {
      if (handoffSource && isTestingBattleHandoffHistoricalSource(path)) {
        const live = lifecycleAndReview.read(path)
        assert(
          live?.equals(handoffSource.read(path)),
          `source differs from frozen hostile handoff candidate: ${path}`,
        )
      } else if (
        !isTestingAcquisitionSourcePath(path) &&
        !(defeatSource && isTestingBattleDefeatSourcePath(path))
      ) {
        const live = lifecycleAndReview.read(path)
        assert(
          live && fixed?.equals(live),
          `source outside acquisition bridge differs from fixed predecessor: ${path}`,
        )
      }
    },
  }
}
