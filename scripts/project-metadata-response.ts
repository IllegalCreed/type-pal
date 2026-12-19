import type { ServerResponse } from 'node:http'

/**
 * Local project readers can ask about the optional transaction marker without a failed GET.
 * Direct requests still see 404. A missing marker never excuses a failed or malformed read.
 */
export function endMetadataReadError(
  response: ServerResponse,
  relativePath: string,
  url: string,
  error: unknown,
): void {
  const missing = error instanceof Error && 'code' in error && error.code === 'ENOENT'
  const optional =
    relativePath.endsWith('/.type-pal/save-state.json') &&
    url.slice(url.indexOf('?')) === '?optional'
  response.setHeader('Cache-Control', 'no-store')
  if (missing && optional) {
    response.statusCode = 204
    response.setHeader('X-Type-Pal-Save-State', 'absent')
  } else {
    response.statusCode = missing ? 404 : 500
  }
  response.end()
}
