import { documentAndTestArtifactBindings } from './historical-native-document-test-bindings.mjs'
import { governanceArtifactBindings } from './historical-native-governance-bindings.mjs'

export const nativeArtifactCarrierRevision = '7ffb2b83e562d76ace19e2a6be8c41f41e661e6d'
export const nativeArtifactBindings = [
  ...documentAndTestArtifactBindings,
  ...governanceArtifactBindings,
]
