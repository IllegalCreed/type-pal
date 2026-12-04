import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'

// Only synchronous publication calls run while the process-local fault is installed.
export function withShortPublicationWrite(select, action) {
  const write = fs.writeFileSync
  fs.writeFileSync = (path, bytes, options) => {
    if (!select(path)) return write(path, bytes, options)
    write(path, Buffer.from(bytes).subarray(0, 12), options)
    throw Object.assign(new Error('injected short publication write'), { code: 'ENOSPC' })
  }
  syncBuiltinESMExports()
  try {
    return action()
  } finally {
    fs.writeFileSync = write
    syncBuiltinESMExports()
  }
}
