import type { FileSource } from '../../file-source.js'

interface JsonReadOptions {
  /** 打开 JSON 后等待，便于观察不同路径的完成顺序。 */
  jsonGates?: Record<string, Promise<void>>
  /** 可注入非 Error 值，检查调用端是否保留原始原因。 */
  jsonFailures?: Record<string, unknown>
}

/** 每次读取返回副本。发起和完成分开记录，已发起的底层读取可晚于调用方结束。 */
export function memoryFileSource(
  files: Record<string, unknown>,
  { jsonGates, jsonFailures }: JsonReadOptions = {},
): FileSource & { reads: string[]; completedJsonReads: string[] } {
  const reads: string[] = []
  const completedJsonReads: string[] = []

  function read(port: 'text' | 'json' | 'bytes' | 'url', path: string, signal?: AbortSignal) {
    signal?.throwIfAborted()
    reads.push(`${port}:${path}`)
    if (!Object.hasOwn(files, path) || files[path] === undefined)
      throw new DOMException(`missing ${path}`, 'NotFoundError')
    return files[path]
  }

  return {
    reads,
    completedJsonReads,
    async readText(path, signal) {
      return `${JSON.stringify(read('text', path, signal))}\n`
    },
    async readJson<T>(path: string, signal?: AbortSignal) {
      const value = read('json', path, signal)
      if (jsonFailures && Object.hasOwn(jsonFailures, path)) throw jsonFailures[path]
      if (jsonGates && Object.hasOwn(jsonGates, path)) await jsonGates[path]
      const result = structuredClone(value)
      completedJsonReads.push(path)
      return result as T
    },
    async readBytes(path, signal) {
      // Node 与测试窗口可能持有不同的 ArrayBuffer 构造器。
      return ArrayBuffer.prototype.slice.call(read('bytes', path, signal), 0)
    },
    async urlFor(path) {
      read('url', path)
      return `blob:${path}`
    },
  }
}
