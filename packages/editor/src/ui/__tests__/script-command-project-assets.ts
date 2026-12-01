import { type AssetRecordV1, validateAssetCatalog } from '@type-pal/content'
import { sha256Hex } from '../../core/binary-signature.js'

/** Populate the file source used by the normal project loader. */
export async function addCommandProjectAsset(
  files: Record<string, unknown>,
  options: {
    id: string
    kind: AssetRecordV1['kind']
    label: string
    extension: string
    mediaType: string
    bytes: Uint8Array
  },
): Promise<void> {
  const { id, kind, label, extension, mediaType, bytes } = options
  const catalog = validateAssetCatalog(files['assets/index.json'])
  const sha256 = await sha256Hex(bytes)
  const path = `assets/authored/${kind}/${id}.${extension}`
  files[path] = Uint8Array.from(bytes).buffer
  files['assets/index.json'] = {
    ...catalog,
    assets: {
      ...catalog.assets,
      [id]: {
        kind,
        path,
        mediaType,
        bytes: bytes.byteLength,
        sha256,
        label,
        origin: { kind: 'authored' },
      } satisfies AssetRecordV1,
    },
  }
}
