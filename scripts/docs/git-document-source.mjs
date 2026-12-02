import { readGitDocumentSnapshot } from './git-document-snapshot.mjs'

/** Supply the document registry with text and the identity of its pinned Git blob. */
export function readGitDocumentSource(root, pin) {
  const snapshot = readGitDocumentSnapshot(root, pin)
  if (!snapshot) return undefined
  return { text: snapshot.buffer.toString('utf8'), gitObject: snapshot.gitObject }
}
