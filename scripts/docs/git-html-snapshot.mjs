import { readOrdinaryGitBlobSnapshot } from './git-document-snapshot.mjs'

/** HTML-only companion. The existing JSON reader deliberately keeps its narrower contract. */
export function readGitHtmlSnapshot(root, pin) {
  if (
    !/^[a-f\d]{40}$/u.test(pin?.revision ?? '') ||
    typeof pin?.path !== 'string' ||
    !/^docs\/[^:\\\0\r\n]+\.html$/u.test(pin.path) ||
    pin.path.split('/').some((part) => !part || part === '.' || part === '..')
  )
    return undefined
  return readOrdinaryGitBlobSnapshot(root, pin, 4 * 1024 * 1024)
}
