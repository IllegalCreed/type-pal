import { createReadStream } from 'node:fs'
import type { ServerResponse } from 'node:http'

/** The caller has resolved the file and set app-specific headers. Own the stream until close. */
export function pipeFileResponse(
  file: string,
  response: ServerResponse,
  next: (error: Error) => void,
): void {
  const input = createReadStream(file)
  const stop = (): void => {
    input.destroy()
  }
  response.once('close', stop)
  response.once('error', stop)
  input.once('close', () => {
    response.off('close', stop)
    response.off('error', stop)
  })
  input.once('error', (error) => {
    input.unpipe(response)
    if (response.destroyed) return
    // An error page would be appended to an already-started asset body.
    if (response.headersSent) response.destroy(error)
    else next(error)
  })
  input.pipe(response)
}
