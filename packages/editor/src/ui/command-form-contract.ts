import type { AuthorCommand, Command } from '@type-pal/content'

const formFamilyByKind = {
  dialog: 'dialogue',
  wait: 'world',
  fade: 'world',
  holdScreen: 'world',
  revealScreen: 'world',
  ditherScreen: 'world',
  teleportParty: 'world',
  setPartyFacing: 'world',
  moveParty: 'world',
  nudgeParty: 'world',
  setActorSprite: 'world',
  setActorAppearance: 'world',
  loadScene: 'world',
  applyActorCondition: 'actor',
  clearActorCondition: 'actor',
  setParty: 'actor',
  setFlag: 'control',
  setVar: 'control',
  addVar: 'control',
  playSound: 'control',
  playMusic: 'control',
  openShop: 'control',
  setAmbience: 'control',
  giveMoney: 'control',
  learnSkill: 'control',
  giveItem: 'control',
  loseItem: 'control',
  cameraPan: 'control',
  clearDialog: 'control',
} as const satisfies Partial<Record<AuthorCommand['kind'], string>>

type FamilyByKind = typeof formFamilyByKind
type FormCommandKind = keyof FamilyByKind
type FormFamily = FamilyByKind[FormCommandKind]
type FamilyCommandKind<Family extends FormFamily> = {
  [Kind in FormCommandKind]: FamilyByKind[Kind] extends Family ? Kind : never
}[FormCommandKind]

export type AuthorFormCommand<Family extends FormFamily = FormFamily> = Extract<
  AuthorCommand,
  { kind: FamilyCommandKind<Family> }
>

/** The world command fields still declare their runtime command shape at this boundary. */
export type CommandFormCommand = Command | AuthorFormCommand

export function isAuthorFormFamily<Family extends FormFamily>(
  command: AuthorFormCommand,
  family: Family,
): command is AuthorFormCommand<Family> {
  return formFamilyByKind[command.kind] === family
}

function hasAuthoredForm(
  command: AuthorCommand | CommandFormCommand,
): command is AuthorFormCommand {
  return (
    Object.hasOwn(formFamilyByKind, command.kind) &&
    (command.kind !== 'dialog' || 'identity' in command.cue)
  )
}

/** Commit a form edit into its original authored command kind. */
export function createAuthorCommandFormBridge(command: AuthorCommand) {
  if (!hasAuthoredForm(command)) return undefined
  return {
    command,
    commit(next: CommandFormCommand): AuthorFormCommand {
      if (next.kind !== command.kind)
        throw new Error(`CommandForm changed command kind: ${command.kind} -> ${next.kind}`)
      if (!hasAuthoredForm(next)) throw new Error('CommandForm removed canonical dialogue identity')
      return next
    },
  }
}
