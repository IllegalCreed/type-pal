/**
 * Exercise the workspace write policy with purpose-built directory contents.
 * The canonical writer and sealed recovery use complete author projects in separate tests.
 */
import {
  type AuthorizedWorkspaceInput,
  authorizedDirectory,
  beginAuthorizedWorkspaceMutation,
  planAuthorizedWorkspacePaths,
  recordAuthorizedWorkspaceWriteCompleted,
  withAuthorizedWorkspaceMutation,
} from '../workspace-persistence.js'

export async function performPolicyFixtureWrite(
  target: AuthorizedWorkspaceInput,
  path: string,
  value: unknown,
): Promise<void> {
  const payload =
    value instanceof ArrayBuffer
      ? new Blob([value.slice(0)])
      : typeof value === 'string'
        ? value
        : `${JSON.stringify(value, null, 2)}\n`
  await withAuthorizedWorkspaceMutation(target, async (scope) => {
    await planAuthorizedWorkspacePaths(scope, [path])
    await beginAuthorizedWorkspaceMutation(scope)
    const segments = path.split('/')
    const name = segments.pop()!
    let directory = authorizedDirectory(scope)
    for (const segment of segments)
      directory = await directory.getDirectoryHandle(segment, { create: true })
    const stream = await (await directory.getFileHandle(name, { create: true })).createWritable()
    await stream.write(payload)
    await stream.close()
    await recordAuthorizedWorkspaceWriteCompleted(scope, path, payload)
  })
}
