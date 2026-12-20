import type { ServerResponse } from 'node:http'

/**
 * Project middleware calls this only for the transaction marker and the two editor presets.
 * Direct requests still see 404. A missing marker never excuses a failed or malformed read.
 */
export function endMetadataReadError(
  response: ServerResponse,
  relativePath: string,
  url: string,
  error: unknown,
): void {
  const missing = error instanceof Error && 'code' in error && error.code === 'ENOENT'
  const optional = url.slice(url.indexOf('?')) === '?optional'
  response.setHeader('Cache-Control', 'no-store')
  if (missing && optional) {
    response.statusCode = 204
    const header = relativePath.endsWith('/.type-pal/save-state.json')
      ? 'X-Type-Pal-Save-State'
      : 'X-Type-Pal-Editor-Metadata'
    response.setHeader(header, 'absent')
  } else {
    response.statusCode = missing ? 404 : 500
  }
  response.end()
}
