import assert from 'node:assert/strict'
import test from 'node:test'
import { validateTerminalNamed, validateTerminalStructure } from './terminal-contract.mjs'
import { failure, terminalEnvelopeExamples, zero40, zero64 } from './terminal-format-fixtures.mjs'
import { canonicalTerminalJson } from './terminal-json.mjs'

test('closed named schemas reject extra/missing fields and unknown union tags', () => {
  const s = terminalEnvelopeExamples()
  const registered = {
    kind: 'registered',
    policy: s.policy,
    docType: 'UNAPPROVED',
    templateId: 'UNAPPROVED',
    templateVersion: 'UNAPPROVED',
    templatePath: s.path,
    format: 'markdown',
    variant: null,
    contractSha256: zero64,
    templateSha256: zero64,
    overlay: null,
  }
  const samples = [
    ['DRef', s.locator.ref],
    ['Snapshot', s.top.snapshot],
    ['FixedBaseline', s.top.baseline],
    ['CodeMember', s.top.producer],
    ['Documents', s.top.documents],
    ['ApprovedSource', s.record.source],
    ['ReadScope', s.scope],
    ['ReadSpan', s.span],
    [
      'Reuse',
      {
        approval: s.evidence,
        path: s.path,
        gitObject: zero40,
        sha256: zero64,
        lineRanges: [[1, 1]],
        basis: 'UNAPPROVED',
      },
    ],
    [
      'Lineage',
      {
        from: s.gitRef,
        to: s.gitRef,
        basis: 'UNAPPROVED',
        approval: { ...s.evidence, claim: { kind: 'lineage', index: 0 } },
      },
    ],
    ['GitRef', s.gitRef],
    [
      'CaptureRef',
      {
        captureSha256: zero64,
        sourceKind: 'baseline-capture',
        gitObject: null,
        unresolvedOriginReason: 'Unknown',
      },
    ],
    [
      'Disposition',
      {
        index: 0,
        kind: 'blocks-doc',
        reason: 'UNAPPROVED',
        approval: { ...s.evidence, claim: { kind: 'disposition', index: 0 } },
      },
    ],
    ['Approval', s.top.approval],
    ['Event', s.event],
    ['Basis', s.basis],
    [
      'ReceivedArtifact',
      {
        kind: 'received-artifact',
        pathHint: '/tmp/unapproved',
        sha256: zero64,
        receivedViaMessage: 'UNAPPROVED',
      },
    ],
    ['Artifacts', s.top.artifacts],
    [
      'ArtifactRule',
      {
        kind: 'UNAPPROVED',
        custodian: 'unknown',
        producer: 'unknown',
        association: 'unknown',
        retention: 'unknown',
        stopLine: 'Not approved',
        approval: { ...s.evidence, claim: { kind: 'artifact-rule', pointer: ['rules'] } },
        members: { count: 1, digest: zero64 },
      },
    ],
    ['GitMemberRef', { revision: zero40, path: s.path, format: 'json', pointer: [''] }],
    ['EvidenceUse', s.evidence],
    ['ExplicitSubjectSet', s.subjectSet],
    ['DocumentSubject', s.subject],
    ['GitObjectRef', s.after],
    ['CodeSubject', s.codeSubject],
    ['OverlayBinding', s.overlay],
    ['PolicyRef', s.policy],
    ...['docs-event', 'git-event', 'terminal-event'].map((kind) => [
      'EventLocator',
      kind === 'docs-event'
        ? s.locator
        : kind === 'terminal-event'
          ? { kind, id: 'UNAPPROVED' }
          : { kind, ref: { revision: zero40, path: s.path, format: 'json', pointer: ['id'] } },
    ]),
    ...[
      { kind: 'snapshot-record', ref: s.locator.ref },
      {
        kind: 'git-record',
        ref: { revision: zero40, path: s.path, format: 'json', pointer: ['record'] },
      },
      { kind: 'terminal-current', path: s.path },
      { kind: 'terminal-history', record: { nativeExtra: ['unchanged'] } },
    ].map((value) => ['RecordRef', value]),
    ...[
      s.evidence.claim,
      { kind: 'lineage', index: 0 },
      { kind: 'disposition', index: 0 },
      { kind: 'artifact-rule', pointer: [''] },
    ].map((value) => ['ClaimSelector', value]),
    ['ResolvedBinding', registered],
    ['ResolvedBinding', s.binding],
  ]
  for (const [name, value] of samples) {
    assert.strictEqual(validateTerminalNamed(name, value), value, name)
    assert.throws(
      () => validateTerminalNamed(name, { ...value, unexpected: true }),
      failure('SCHEMA'),
      name,
    )
    const missing = structuredClone(value)
    delete missing[Object.keys(missing)[0]]
    assert.throws(() => validateTerminalNamed(name, missing), failure('SCHEMA'), name)
  }
  for (const name of ['EventLocator', 'RecordRef', 'ClaimSelector', 'ResolvedBinding'])
    assert.throws(() => validateTerminalNamed(name, { kind: 'unknown' }), failure('SCHEMA'))
  assert.strictEqual(validateTerminalStructure(s.top), s.top)
  assert.throws(() => validateTerminalStructure({ ...s.top, extra: 1 }), failure('SCHEMA'))
})
test('native24 detailed predicates and typed six extensions preserve every original extra field', () => {
  const { record } = terminalEnvelopeExamples()
  const before = canonicalTerminalJson(record)
  assert.strictEqual(validateTerminalNamed('EnhancedCurrentRecord', record), record)
  assert.deepEqual(canonicalTerminalJson(record), before)
  const bad = {
    truthAnchors: [],
    provenance: [],
    publicCallers: [],
    legalInputs: [],
    history: [],
    unresolved: {},
    supersedes: {},
    businessOracle: {},
    dedupe: {},
    revision: {},
    evidence: {},
    reviewedLines: 1,
    reviewDepth: 'unknown',
    stopLine: ' ',
    sourceSha256: 'bad',
    contentReviewStatus: 'verified',
    templateCompliance: 'unknown',
  }
  for (const [key, value] of Object.entries(bad))
    assert.throws(
      () => validateTerminalNamed('EnhancedCurrentRecord', { ...record, [key]: value }),
      failure('SCHEMA'),
      key,
    )
  for (const key of Object.keys(record).filter((key) => key !== 'extraOriginalPayload')) {
    const missing = structuredClone(record)
    delete missing[key]
    assert.throws(
      () => validateTerminalNamed('EnhancedCurrentRecord', missing),
      failure('SCHEMA'),
      key,
    )
  }
  const mismatch = structuredClone(record)
  mismatch.source.sha256 = '1'.repeat(64)
  assert.throws(() => validateTerminalNamed('EnhancedCurrentRecord', mismatch), failure('SCHEMA'))
  assert.doesNotThrow(() =>
    validateTerminalNamed('RecordRef', {
      kind: 'terminal-history',
      record: { originalFailure: 'counter', oldExtra: 3 },
    }),
  )
})
test('local schema relations use exact own paths/ids, disjoint identities and counts', () => {
  const s = terminalEnvelopeExamples()
  assert.throws(
    () =>
      validateTerminalNamed('Documents', { byPath: {}, terminal: { 'docs/other.md': s.record } }),
    failure('SCHEMA'),
  )
  assert.throws(
    () =>
      validateTerminalNamed('Event', { ...s.event, reviewerIdentities: s.event.authorIdentities }),
    failure('SCHEMA'),
  )
  assert.throws(
    () => validateTerminalNamed('ExplicitSubjectSet', { ...s.subjectSet, count: 2 }),
    failure('SCHEMA'),
  )
  const missingId = structuredClone(s.top)
  missingId.producer.approvalId = 'toString'
  assert.throws(() => validateTerminalStructure(missingId), failure('SCHEMA'))
  const wrongFinalKey = structuredClone(s.top)
  wrongFinalKey.approval.eventIndex['UNAPPROVED-code'].ref.pointer = ['events', 'another-id']
  assert.throws(() => validateTerminalStructure(wrongFinalKey), failure('SCHEMA'))
  for (const path of ['/absolute', 'a/../b', 'a//b', 'a\\b', 'a:b', 'a\ud800'])
    assert.throws(() => validateTerminalNamed('RepoPath', path), failure('SCHEMA'))
  for (const path of ['docs/é.md', 'docs/é.md'])
    assert.doesNotThrow(() => validateTerminalNamed('RepoPath', path))
  assert.doesNotThrow(() => validateTerminalNamed('Pointer', ['']))
  assert.doesNotThrow(() => validateTerminalNamed('ApprovalId', 'x'.repeat(64)))
  assert.throws(() => validateTerminalNamed('ApprovalId', 'x'.repeat(65)), failure('SCHEMA'))
})
