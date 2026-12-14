import type { FileSource } from '../../file-source.js'

interface ProjectReadOptions {
  /** 每路径读取前等待的闸门（外部 IO 完成时序控制，不是业务 mock）。 */
  gates?: Record<string, Promise<void>>
  /** 指定路径 readJson 抛出的原始值（含非 Error 值，进入 FileSource 公开 IO 域）。 */
  throws?: Record<string, unknown>
}

/** Records raw read completion, including an in-flight read that outlives caller cancellation. */
export function observeProjectReads(
  files: Record<string, unknown>,
  options: ProjectReadOptions = {},
): FileSource & { reads: string[]; completedReads: string[] } {
  const reads: string[] = []
  const completedReads: string[] = []
  const sourceValue = (path: string) => {
    if (!Object.hasOwn(files, path) || files[path] === undefined)
      throw new DOMException(`missing ${path}`, 'NotFoundError')
    return files[path]
  }
  const failRead = (path: string) => {
    const failures = options.throws
    if (failures && Object.hasOwn(failures, path) && failures[path] !== undefined)
      throw failures[path]
  }
  return {
    reads,
    completedReads,
    async readText(path) {
      reads.push(`text:${path}`)
      return `${JSON.stringify(sourceValue(path))}\n`
    },
    async readJson<T>(path: string) {
      reads.push(`json:${path}`)
      failRead(path)
      const gates = options.gates
      if (gates && Object.hasOwn(gates, path)) await gates[path]
      const value = sourceValue(path)
      completedReads.push(path)
      return structuredClone(value) as T
    },
    async readBytes(path) {
      reads.push(`bytes:${path}`)
      failRead(path)
      const value = sourceValue(path)
      if (!(value instanceof ArrayBuffer)) throw new Error(`Expected binary fixture ${path}`)
      return value.slice(0)
    },
    async urlFor(path) {
      reads.push(`url:${path}`)
      return `blob:${path}`
    },
  }
}
