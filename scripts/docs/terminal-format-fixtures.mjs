import { terminalFixedBaseline } from './terminal-contract.mjs'

export const zero40 = '0'.repeat(40)
export const zero64 = '0'.repeat(64)
export const failure = (code) => (error) => error.code === `TERMINAL_${code}`

// These shape examples deliberately contain unverified source/event/binding refs.
// A accepts only their format. They are never actual reading, current or complete evidence.
export function terminalEnvelopeExamples(
  revision = zero40,
  metadata = { docsTree: zero40, inventorySha256: zero64 },
) {
  const path = 'docs/UNAPPROVED.md'
  const codePath = 'scripts/UNAPPROVED.mjs'
  const gitRef = { revision: zero40, path, gitObject: zero40, sha256: zero64 }
  const after = { ...gitRef, mode: '100644' }
  const evidence = {
    approvalId: 'UNAPPROVED-source',
    subjectPath: path,
    claim: { kind: 'reading', side: 'source' },
  }
  const span = { ...gitRef, lineRanges: [[1, 1]], coverage: 'delta' }
  const scope = {
    effectiveCoverage: 'UNAPPROVED',
    method: 'shape only; no semantic reading',
    source: [span],
    after: [span],
    reuse: [],
    limits: ['Not approved or complete'],
  }
  const locatorFor = (approvalId) => ({
    kind: 'docs-event',
    ref: { path: 'docs/UNAPPROVED-events.json', pointer: ['events', approvalId] },
  })
  const locator = locatorFor('UNAPPROVED-source')
  const binding = {
    kind: 'unregistered-reading',
    reason: 'UNAPPROVED structural example',
    policyRevision: zero40,
    policySourcePaths: ['docs/UNAPPROVED-policy.json'],
  }
  const subject = {
    path,
    scopeClass: 'reading-evidence',
    source: gitRef,
    after,
    binding,
    record: {
      kind: 'terminal-history',
      record: { original: 'Unknown historical payload preserved' },
    },
    readScope: scope,
    sourceLineage: [],
    unresolvedDisposition: [],
  }
  const codeSubject = { path: codePath, after: { ...after, path: codePath }, readScope: scope }
  const basis = {
    kind: 'agent-review-delivery',
    sender: 'UNAPPROVED sender',
    task: 'UNAPPROVED example',
    deliveredCandidate: zero40,
    recordedText: 'Shape only, never an actual received approval',
    receipt: null,
  }
  const subjectSet = {
    kind: 'document-subjects',
    count: 1,
    digest: zero64,
    members: { [path]: subject },
  }
  const event = {
    kind: 'document-content',
    authorIdentities: ['UNAPPROVED author'],
    reviewerIdentities: ['UNAPPROVED reviewer'],
    subjects: subjectSet,
    basis,
    verdict: 'accept',
  }
  const record = {
    path,
    contentReviewStatus: 'partial-review-unknown',
    docType: 'UNAPPROVED',
    templateId: 'UNAPPROVED',
    templateCompliance: 'needs-migration',
    coreConclusion: 'Shape only',
    truthAnchors: ['unverified'],
    unresolved: [],
    nextStep: 'Perform real review',
    owner: 'UNAPPROVED',
    provenance: ['shape'],
    publicCallers: ['unverified'],
    legalInputs: ['unverified'],
    businessOracle: { type: 'shape', assertions: ['unverified'] },
    dedupe: { result: 'unknown', against: [] },
    revision: { currentSha: 'unknown', history: [] },
    evidence: { kind: 'unapproved', path: 'unverified' },
    history: ['Original unknown state'],
    supersedes: [],
    stopLine: 'No approval or completion credit',
    sourceSha256: zero64,
    afterSha256: zero64,
    reviewedLines: 'unverified',
    reviewDepth: 'partial-semantic',
    source: { ...gitRef, approval: evidence },
    readScope: scope,
    sourceLineage: [],
    unresolvedDisposition: [],
    approvalId: 'UNAPPROVED-current',
    approvalEvent: locatorFor('UNAPPROVED-current'),
    extraOriginalPayload: { untouched: true },
  }
  const top = {
    schemaVersion: 2,
    kind: 'terminal-docs-review',
    snapshot: {
      commit: revision,
      docsTree: metadata.docsTree,
      inventoryPolicy: 'git-ls-tree-r-z-docs-v1',
      inventorySha256: metadata.inventorySha256,
      wireFormat: 'dref-map-v2',
    },
    baseline: { ...terminalFixedBaseline },
    producer: { path: codePath, approvalId: 'UNAPPROVED-code' },
    owner: 'UNAPPROVED format experiment',
    approval: {
      mode: 'authorized-non-author-workflow',
      identityAssurance: 'workflow-recorded; not cryptographic authentication',
      eventIndex: { 'UNAPPROVED-code': locatorFor('UNAPPROVED-code') },
      records: {},
    },
    verifierBundle: { [codePath]: 'UNAPPROVED-code' },
    documents: { byPath: {}, terminal: {} },
    artifacts: { byPath: {}, ruleBook: { path: 'docs/UNAPPROVED-rules.json', pointer: ['rules'] } },
    history: ['UNAPPROVED mathematical shape; no approval, full corpus or production credit'],
    retention: 'retain-with-approved-git-history',
    runtimeExecutionPerformed: false,
  }
  const overlay = {
    docType: 'archive-record',
    templateId: 'UNAPPROVED',
    templateVersion: 'UNAPPROVED',
    templatePath: path,
    format: 'markdown',
    contractSha256: zero64,
    templateSha256: zero64,
  }
  const policy = {
    revision: zero40,
    registryPath: path,
    routingPath: path,
    templateRegistryPath: path,
  }
  return {
    top,
    path,
    codePath,
    gitRef,
    after,
    evidence,
    span,
    scope,
    locator,
    binding,
    subject,
    codeSubject,
    basis,
    subjectSet,
    event,
    record,
    overlay,
    policy,
  }
}
