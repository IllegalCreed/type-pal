/** Node and canvas ports needed by editor fixtures under the browser TypeScript configuration. */

declare module 'node:module' {
  export interface NodeTestPortMap {
    'node:buffer': {
      Buffer: {
        from(data: ArrayBuffer | Uint8Array): Uint8Array
        from(data: string, encoding?: string): Uint8Array
      }
      Blob: typeof Blob
    }
    'node:crypto': { webcrypto: Crypto }
    'node:fs/promises': { readFile(path: string): Promise<Uint8Array> }
    canvas: {
      loadImage(source: ArrayBuffer | Uint8Array | string): Promise<{
        width: number
        height: number
        close?: () => void
      }>
      ImageData: new (
        width: number,
        height: number,
      ) => { data: Uint8ClampedArray; width: number; height: number }
    }
  }
  export function createRequire(
    filename: string,
  ): <K extends keyof NodeTestPortMap>(id: K) => NodeTestPortMap[K]
}

declare module 'node:crypto' {
  interface CensusHash {
    update(data: string): CensusHash
    digest(encoding: 'hex'): string
  }
  export function createHash(algorithm: 'sha256'): CensusHash
}

declare module 'node:fs' {
  interface CensusDirent {
    name: string
    isDirectory(): boolean
  }
  export function existsSync(path: string): boolean
  export function mkdirSync(path: string, options: { recursive: true }): string | undefined
  export function mkdtempSync(prefix: string): string
  export function readdirSync(path: string, options: { withFileTypes: true }): CensusDirent[]
  export function readFileSync(path: string, encoding: 'utf8'): string
  export function rmSync(path: string, options: { recursive: true; force: true }): void
  export function writeFileSync(path: string, data: string): void
}

declare module 'node:os' {
  export function tmpdir(): string
}

declare module 'node:path' {
  export function dirname(path: string): string
  export function join(...paths: string[]): string
  export function relative(from: string, to: string): string
  export const sep: string
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string
}
