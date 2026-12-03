import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { markdownLinks } from './markdown.mjs'

export const digest = (value) => createHash('sha256').update(value).digest('hex')

// A plan may be authored on a case-sensitive checkout and run on a case-insensitive one.
const portablePathKey = (path) => path.normalize('NFC').toLowerCase()

export function validateMoves(entries) {
  const from = new Set()
  const to = new Set()
  for (const entry of entries) {
    for (const path of [entry.from, entry.to]) {
      if (
        typeof path !== 'string' ||
        !path ||
        path.startsWith('/') ||
        /^[a-z]:/i.test(path) ||
        path.includes('\\') ||
        path.includes('\0') ||
        path.split('/').some((part) => ['', '.', '..', '.git'].includes(part.toLowerCase()))
      ) {
        throw new Error(`Unsafe document path: ${path}`)
      }
    }
    const source = portablePathKey(entry.from)
    const destination = portablePathKey(entry.to)
    if (from.has(source) || to.has(destination))
      throw new Error(`Duplicate document move: ${entry.from} -> ${entry.to}`)
    from.add(source)
    to.add(destination)
  }
}

export function rewriteLinks(markdown, from, to, mapping, { protectedRanges = [] } = {}) {
  const changes = new Map()
  for (const link of markdownLinks(markdown, { positions: true })) {
    if (protectedRanges.some((range) => link.start >= range.start && link.end <= range.end))
      continue
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link.target)) continue
    const index = link.target.search(/[?#]/)
    const path = index < 0 ? link.target : link.target.slice(0, index)
    const suffix = index < 0 ? '' : link.target.slice(index)
    if (!path) continue
    const oldTarget = path.startsWith('/')
      ? posix.normalize(decodeURIComponent(path.slice(1)))
      : posix.normalize(posix.join(posix.dirname(from), decodeURIComponent(path)))
    const target = mapping.get(oldTarget.replace(/\/$/, '')) ?? oldTarget
    let newPath = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)
      ? target
      : path.startsWith('/')
        ? `/${target}`
        : posix.relative(posix.dirname(to), target)
    if (!newPath) newPath = '.'
    // Preserve angle destinations; elsewhere encode spaces and delimiters so a
    // valid path cannot turn into a title or truncate a balanced destination.
    if (markdown[link.start - 1] !== '<')
      newPath = newPath.replaceAll(' ', '%20').replaceAll('(', '%28').replaceAll(')', '%29')
    changes.set(link.start, { start: link.start, end: link.end, value: newPath + suffix })
  }
  let result = markdown
  for (const change of [...changes.values()].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, change.start) + change.value + result.slice(change.end)
  }
  return result
}

// Replace complete repository paths in prose, code comments and tool inputs.
// A SHA:path reference belongs to that immutable Git tree, never the new tree.
export function rewriteRepositoryPaths(text, mapping) {
  const candidates = [...mapping.entries()]
    .filter(([from, to]) => from !== to && from.includes('/'))
    .sort((a, b) => b[0].length - a[0].length)
  if (!candidates.length) return text
  const escaped = candidates.map(([from]) => from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  // Reject an incomplete path in the pattern so the engine can try a shorter
  // valid parent mapping when a longer key is only a text prefix.
  const pattern = new RegExp(`(?:${escaped.join('|')})(?![\\w.-])`, 'g')
  return text.replace(pattern, (matched, offset) => {
    const before = text.slice(Math.max(0, offset - 48), offset)
    if (/[a-f\d]{7,40}\^?:$/i.test(before) || /\/blob\/[a-f\d]{7,40}\/$/i.test(before))
      return matched
    return mapping.get(matched)
  })
}

function existingRelocationFile(root, relativePath) {
  const segments = relativePath.split('/')
  const parts = []
  for (const segment of segments) {
    parts.push(segment)
    const stat = lstatSync(join(root, ...parts), { throwIfNoEntry: false })
    if (!stat) return undefined
    if (parts.length === segments.length) {
      if (!stat.isFile()) throw new Error(`Expected ordinary file: ${relativePath}`)
      return stat
    }
    if (!stat.isDirectory()) throw new Error(`Expected ordinary directory: ${parts.join('/')}`)
  }
}

function validateDestinationLayout(entries) {
  const sources = new Map(entries.map(({ from }) => [portablePathKey(from), from]))
  const destinations = new Set(entries.map(({ to }) => portablePathKey(to)))
  for (const { from, to } of entries) {
    // Swaps need a separate staged plan to keep the original input available.
    const previousSource = sources.get(portablePathKey(to))
    if (previousSource && previousSource !== from)
      throw new Error('Overlapping moves require a separate staging plan')
    for (let parent = posix.dirname(to); parent !== '.'; parent = posix.dirname(parent)) {
      if (destinations.has(portablePathKey(parent)))
        throw new Error(`Destination is also a parent: ${parent}`)
    }
  }
}

export function applyRelocation(root, entries, mapping, { write = false } = {}) {
  validateMoves(entries)
  validateDestinationLayout(entries)
  const prepared = []
  // Worktree ownership is exclusive. Check filesystem and planned paths before
  // the first mkdir, rename or rewrite.
  for (const entry of entries) {
    const source = resolve(root, entry.from)
    const sourceStat = existingRelocationFile(root, entry.from)
    if (!sourceStat) throw new Error(`Source missing: ${entry.from}`)
    if (entry.to !== entry.from && existingRelocationFile(root, entry.to))
      throw new Error(`Destination exists: ${entry.to}`)
    const bytes = readFileSync(source)
    if (entry.sha256 !== digest(bytes))
      throw new Error(`Document changed since planning: ${entry.from}`)
    let next = bytes
    if (/\.(?:md|html|ts|tsx|mjs|mts|json|sh)$/i.test(entry.from)) {
      const original = bytes.toString('utf8')
      const linked = /\.md$/i.test(entry.from)
        ? rewriteLinks(original, entry.from, entry.to, mapping)
        : original
      next = Buffer.from(rewriteRepositoryPaths(linked, mapping))
    }
    const rewrite = !next.equals(bytes)
    if (rewrite && sourceStat.nlink > 1)
      throw new Error(`Cannot rewrite a file with other hard links: ${entry.from}`)
    prepared.push({ entry, bytes: next, rewrite })
  }
  if (write) {
    for (const { entry, bytes, rewrite } of prepared) {
      const destination = resolve(root, entry.to)
      mkdirSync(dirname(destination), { recursive: true })
      if (entry.from !== entry.to) renameSync(resolve(root, entry.from), destination)
      if (rewrite) writeFileSync(destination, bytes)
    }
  }
  return prepared.map(({ entry, bytes }) => ({ ...entry, afterSha256: digest(bytes) }))
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  const [planPath, flag] = process.argv.slice(2)
  if (!planPath || (flag && flag !== '--write'))
    throw new Error('Usage: node scripts/docs/relocate.mjs PLAN.json [--write]')
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  const plan = JSON.parse(readFileSync(resolve(root, planPath), 'utf8'))
  const mapping = new Map([
    ...plan.entries.map((entry) => [entry.from, entry.to]),
    ...Object.entries(plan.directories ?? {}),
  ])
  const result = applyRelocation(root, plan.entries, mapping, { write: flag === '--write' })
  console.log(
    JSON.stringify(
      {
        mode: flag === '--write' ? 'write' : 'dry-run',
        files: result.length,
        moved: result.filter((entry) => entry.from !== entry.to).length,
      },
      null,
      2,
    ),
  )
}
