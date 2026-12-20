import { readFileSync } from 'node:fs'
import type { AssetRecordV1 } from '@type-pal/content'
import { sha256 } from './migration-hash.js'

interface PalBinaryAssetBase {
  id: string
  record: AssetRecordV1
}

export type PalBinaryAssetSource = PalBinaryAssetBase &
  (
    | {
        /** 仅读取提取/运行时来源；不属于工程路径或 MG2 baseline。 */
        sourcePath: string
        bytes?: never
      }
    | {
        /** 由迁移器确定性生成的单文件资源。 */
        bytes: Uint8Array
        sourcePath?: never
      }
  )
export function fileSource(
  id: string,
  sourcePath: string,
  record: Omit<AssetRecordV1, 'bytes' | 'sha256'>,
): PalBinaryAssetSource {
  const bytes = readFileSync(sourcePath)
  return {
    id,
    sourcePath,
    record: { ...record, bytes: bytes.byteLength, sha256: sha256(bytes) },
  }
}

export function generatedSource(
  id: string,
  bytes: Uint8Array,
  record: Omit<AssetRecordV1, 'bytes' | 'sha256'>,
): PalBinaryAssetSource {
  return {
    id,
    bytes,
    record: { ...record, bytes: bytes.byteLength, sha256: sha256(bytes) },
  }
}

/** Narrow only the JSON container. Each loader checks the fields it actually consumes. */
export function isAssetMetadata(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
