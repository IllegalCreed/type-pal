import type {
  ActorDef,
  AmbienceDef,
  AssetCatalogV1,
  BattleSpriteDef,
  Locale,
  SceneDef,
  ShopDef,
  WorldVariableRegistryV1,
} from '@type-pal/content'
import type { AudioAssetReader } from '@type-pal/reforge'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { ActorCommandForm } from './command-form-actor.js'
import { type AuthorFormCommand, isAuthorFormFamily } from './command-form-contract.js'
import { ControlCommandForm } from './command-form-control.js'
import { DialogueCommandForm } from './command-form-dialogue.js'
import { WorldCommandForm } from './command-form-world.js'

interface CommandFormProps {
  cmd: AuthorFormCommand
  locale: Locale
  assetCatalog: AssetCatalogV1
  audioResolver: AudioAssetReader
  assetReader: EditorAssetReader
  scenes: readonly SceneDef[]
  actors?: Record<string, ActorDef>
  battleSprites: readonly BattleSpriteDef[]
  ambiences?: AmbienceDef[]
  shops?: ShopDef[]
  references: ScriptReferenceCatalog
  worldVariables?: WorldVariableRegistryV1
  onOpenWorldVariable?: (id: string) => void
  onOpenSound?: (id: string) => void
  onOpenImage?: (id: string) => void
  onOpenBattleSprite?: (id: string) => void
  /** Owns the identity of reorder gestures within this command draft. */
  reorderScopeKey?: string
  onChange: (next: AuthorFormCommand) => void
}

/** Routes fields within the caller's draft. The caller owns committing edits to the script. */
export function CommandForm(props: CommandFormProps) {
  const {
    cmd,
    locale,
    assetCatalog,
    audioResolver,
    assetReader,
    scenes,
    actors,
    battleSprites,
    ambiences,
    shops,
    references,
    worldVariables,
    onOpenWorldVariable,
    onOpenSound,
    onOpenImage,
    onOpenBattleSprite,
    reorderScopeKey = `command-form:${cmd.kind}`,
    onChange,
  } = props

  if (isAuthorFormFamily(cmd, 'dialogue')) {
    return (
      <DialogueCommandForm
        command={cmd}
        locale={locale}
        assetCatalog={assetCatalog}
        assetReader={assetReader}
        actors={actors}
        onOpenImage={onOpenImage}
        reorderScopeKey={reorderScopeKey}
        onChange={onChange}
      />
    )
  }
  if (isAuthorFormFamily(cmd, 'world')) {
    return (
      <WorldCommandForm
        command={cmd}
        scenes={scenes}
        battleSprites={battleSprites}
        assetCatalog={assetCatalog}
        assetReader={assetReader}
        references={references}
        onOpenImage={onOpenImage}
        onOpenBattleSprite={onOpenBattleSprite}
        onChange={onChange}
      />
    )
  }
  if (isAuthorFormFamily(cmd, 'actor')) {
    return (
      <ActorCommandForm
        command={cmd}
        actors={actors}
        references={references}
        reorderScopeKey={reorderScopeKey}
        onChange={onChange}
      />
    )
  }
  return (
    <ControlCommandForm
      command={cmd}
      assetCatalog={assetCatalog}
      audioResolver={audioResolver}
      assetReader={assetReader}
      ambiences={ambiences}
      shops={shops}
      references={references}
      worldVariables={worldVariables}
      onOpenWorldVariable={onOpenWorldVariable}
      onOpenSound={onOpenSound}
      onChange={onChange}
    />
  )
}
