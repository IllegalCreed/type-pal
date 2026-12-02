import type {
  ActorDef,
  AmbienceDef,
  AssetCatalogV1,
  BattleSpriteDef,
  Locale,
  SceneDef,
  ShopDef,
  SpriteDef,
  WorldVariableRegistryV1,
} from '@type-pal/content'
import type { AudioAssetReader } from '@type-pal/reforge'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { ActorCommandForm } from './command-form-actor.js'
import {
  type AuthorFormCommand,
  type CommandFormCommand,
  isAuthorFormFamily,
} from './command-form-contract.js'
import { ControlCommandForm } from './command-form-control.js'
import { DialogueCommandForm } from './command-form-dialogue.js'
import { WorldCommandForm } from './command-form-world.js'

interface CommandFormProps {
  cmd: AuthorFormCommand
  scene: SceneDef
  locale: Locale
  assetCatalog: AssetCatalogV1
  audioResolver: AudioAssetReader
  assetReader: EditorAssetReader
  scenes?: SceneDef[]
  actors?: Record<string, ActorDef>
  battleSprites: readonly BattleSpriteDef[]
  sprites?: readonly SpriteDef[]
  ambiences?: AmbienceDef[]
  shops?: ShopDef[]
  references: ScriptReferenceCatalog
  worldVariables?: WorldVariableRegistryV1
  onOpenWorldVariable?: (id: string) => void
  onOpenSound?: (id: string) => void
  onOpenImage?: (id: string) => void
  onOpenBattleSprite?: (id: string) => void
  onOpenSpriteAction?: (spriteId: string, actionId: string) => void
  /** Owns the identity of reorder gestures within this command draft. */
  reorderScopeKey?: string
  onChange: (next: CommandFormCommand) => void
}

/** Routes fields within the caller's draft. The caller owns committing edits to the script. */
export function CommandForm(props: CommandFormProps) {
  const {
    cmd,
    scene,
    locale,
    assetCatalog,
    audioResolver,
    assetReader,
    scenes,
    actors,
    battleSprites,
    sprites = [],
    ambiences,
    shops,
    references,
    worldVariables,
    onOpenWorldVariable,
    onOpenSound,
    onOpenImage,
    onOpenBattleSprite,
    onOpenSpriteAction,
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
        scene={scene}
        scenes={scenes}
        actors={actors}
        battleSprites={battleSprites}
        sprites={sprites}
        assetCatalog={assetCatalog}
        assetReader={assetReader}
        references={references}
        onOpenImage={onOpenImage}
        onOpenBattleSprite={onOpenBattleSprite}
        onOpenSpriteAction={onOpenSpriteAction}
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
