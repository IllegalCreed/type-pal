import type {
  AuthorCommand,
  AuthorItemData,
  AuthorSceneDef,
  AuthorScriptFlow,
} from '@type-pal/content'

/** Current PAL may retire only the authors’ verified replacement paths. */
export function expectedPalAuthorItemSchemes(
  items: readonly AuthorItemData[],
  scenes: readonly AuthorSceneDef[],
): number {
  let expected = 49
  // The handkerchief's direct trigger replaces the retired auto by address.
  const handkerchief = scenes
    .find((scene) => scene.id === 's273')
    ?.entities.find((entity) => entity.id === 'e4724')?.behaviors
  const handkerchiefRunsTrigger = items
    .find((item) => item.id === '292')
    ?.use?.effects.some(
      (effect) =>
        effect.kind === 'itemPrivateScript' &&
        effect.script.body.some(
          (command) =>
            command.kind === 'runEntityTrigger' &&
            command.target.scene === 's273' &&
            command.target.entity === 'e4724',
        ),
    )
  if (
    handkerchiefRunsTrigger &&
    Object.hasOwn(handkerchief?.trigger ?? {}, 'c8-f4bde04ce9f0') &&
    !Object.hasOwn(handkerchief?.auto ?? {}, 'c8-a0ab54723b62')
  )
    expected--

  // The purple pill scene moves the three actors in its trigger now. Verify both
  // the removed addresses and their live movement before allowing the lower total.
  const inn = scenes.find(({ id }) => id === 's003')
  const exit = inn?.entities.find(({ id }) => id === 'e59')?.behaviors?.trigger?.['c8-ed1d621e396b']
  if (!inn || exit?.flow.kind !== 'stages') return expected

  const moved = new Set<string>()
  for (const { body } of exit.flow.stages) {
    for (const command of body) {
      if (command.kind !== 'sceneTimeline') continue
      for (const { target, cues } of command.tracks) {
        if (target?.scene !== inn.id) continue
        const moves = cues.some(({ body }) =>
          body.some((cue) => cue.kind === 'nudgeEntity' && (cue.dx !== 0 || cue.dy !== 0)),
        )
        if (moves) moved.add(target.entity)
      }
    }
  }
  const replacedAutos = [
    ['e59', 'c8-9013d2e11d8c'],
    ['e60', 'c8-460397709cd4'],
    ['e61', 'c8-714c2db7894a'],
  ] as const
  const confirmed = replacedAutos.every(([entityId, autoId]) => {
    const entity = inn.entities.find(({ id }) => id === entityId)
    return entity && moved.has(entityId) && !Object.hasOwn(entity.behaviors?.auto ?? {}, autoId)
  })
  return confirmed ? expected - replacedAutos.length : expected
}

const OPAQUE_ITEM_SCHEME_LABEL = /^物品剧情行为 [0-9a-f]{12}$/

type SchemeAddress =
  | {
      kind: 'entity'
      sceneId: string
      entityId: string
      channel: 'trigger' | 'auto'
      id: string
    }
  | { kind: 'hook'; sceneId: string; channel: 'onEnter' | 'onTeleport'; id: string }

interface SchemeNode {
  key: string
  id: string
  label: string
  order: number
  path: string
  edges: SelectionEdge[]
}

interface SelectionEdge {
  target: string
  path: string
}

export interface PalItemSchemeLabelReport {
  schemes: number
  itemRoots: number
  opaqueLabels: number
  labels: Array<{ id: string; itemId: string; path: string; label: string }>
}

interface PalItemSchemeLabelArgs {
  items: readonly AuthorItemData[]
  scenes: readonly AuthorSceneDef[]
  expectedSchemes: number
  expectedItemRoots?: number
}

function keyOf(address: SchemeAddress): string {
  return address.kind === 'entity'
    ? JSON.stringify([address.kind, address.sceneId, address.entityId, address.channel, address.id])
    : JSON.stringify([address.kind, address.sceneId, address.channel, address.id])
}

function walkCommands(
  commands: readonly AuthorCommand[],
  path: string,
  visit: (command: AuthorCommand, path: string) => void,
): void {
  commands.forEach((command, index) => {
    const commandPath = `${path}[${index}]`
    visit(command, commandPath)
    switch (command.kind) {
      case 'branch':
        walkCommands(command.then, `${commandPath}.then`, visit)
        walkCommands(command.else ?? [], `${commandPath}.else`, visit)
        break
      case 'loop':
      case 'repeat':
        walkCommands(command.body, `${commandPath}.body`, visit)
        break
      case 'startBattle':
        walkCommands(command.onLose ?? [], `${commandPath}.onLose`, visit)
        walkCommands(command.onFlee ?? [], `${commandPath}.onFlee`, visit)
        break
      case 'teleportOut':
        walkCommands(command.onFail ?? [], `${commandPath}.onFail`, visit)
        break
      case 'confirm':
        walkCommands(command.onYes, `${commandPath}.onYes`, visit)
        walkCommands(command.onNo, `${commandPath}.onNo`, visit)
        break
    }
  })
}

function selectionEdges(commands: readonly AuthorCommand[], path: string): SelectionEdge[] {
  const edges: SelectionEdge[] = []
  walkCommands(commands, path, (command, commandPath) => {
    if (command.kind === 'selectEntityBehavior' && command.selection.kind === 'use') {
      edges.push({
        target: keyOf({
          kind: 'entity',
          sceneId: command.target.scene,
          entityId: command.target.entity,
          channel: command.channel,
          id: command.selection.value,
        }),
        path: `${commandPath}.selection.value`,
      })
      return
    }
    if (command.kind !== 'selectSceneHooks') return
    for (const channel of ['onEnter', 'onTeleport'] as const) {
      const selection = command.selection[channel]
      if (selection?.kind !== 'use') continue
      edges.push({
        target: keyOf({
          kind: 'hook',
          sceneId: command.scene,
          channel,
          id: selection.value,
        }),
        path: `${commandPath}.selection.${channel}.value`,
      })
    }
  })
  return edges
}

function flowEdges(flow: AuthorScriptFlow, path: string): SelectionEdge[] {
  // Built-in acquisition recipes contain rewards, without behavior selections.
  if (flow.kind === 'acquisition') return []
  return flow.stages.flatMap((stage, index) => [
    ...selectionEdges(stage.entry?.prepare ?? [], `${path}.stages[${index}].entry.prepare`),
    ...selectionEdges(stage.body, `${path}.stages[${index}].body`),
  ])
}

function isCanonicalTopLabel(label: string, itemNames: readonly string[]): boolean {
  return itemNames.some((name) => {
    const base = `${name}剧情方案`
    if (label === base) return true
    if (!label.startsWith(`${base} `)) return false
    const suffix = label.slice(base.length + 1)
    return /^(?:[2-9]|[1-9][0-9]+)$/.test(suffix)
  })
}

function isCandidate(node: SchemeNode, itemNames: readonly string[]): boolean {
  return OPAQUE_ITEM_SCHEME_LABEL.test(node.label) || isCanonicalTopLabel(node.label, itemNames)
}

function collectNodes(scenes: readonly AuthorSceneDef[]): Map<string, SchemeNode> {
  const nodes = new Map<string, SchemeNode>()
  const add = (
    address: SchemeAddress,
    { flow, ...node }: Omit<SchemeNode, 'key' | 'id' | 'edges'> & { flow: AuthorScriptFlow },
  ): void => {
    const key = keyOf(address)
    if (nodes.has(key)) throw new Error(`PAL 物品剧情方案节点重复: ${node.path}`)
    nodes.set(key, { ...node, key, id: address.id, edges: flowEdges(flow, `${node.path}.flow`) })
  }
  for (const scene of scenes) {
    for (const entity of scene.entities) {
      for (const channel of ['trigger', 'auto'] as const) {
        for (const [id, behavior] of Object.entries(entity.behaviors?.[channel] ?? {})) {
          const address = {
            kind: 'entity' as const,
            sceneId: scene.id,
            entityId: entity.id,
            channel,
            id,
          }
          add(address, {
            label: behavior.label,
            order: behavior.order,
            flow: behavior.flow,
            path: `scenes.${scene.id}.entities.${entity.id}.behaviors.${channel}.${id}`,
          })
        }
      }
    }
    for (const channel of ['onEnter', 'onTeleport'] as const) {
      for (const [id, hook] of Object.entries(scene.hooks?.[channel]?.variants ?? {})) {
        const address = { kind: 'hook' as const, sceneId: scene.id, channel, id }
        add(address, {
          label: hook.label,
          order: hook.order,
          flow: hook.flow,
          path: `scenes.${scene.id}.hooks.${channel}.variants.${id}`,
        })
      }
    }
  }
  return nodes
}

/** 根由物品私有脚本的选择指令给出。共享的可达节点按地址归属并去重。 */
function inspectSchemeGraph(args: PalItemSchemeLabelArgs): PalItemSchemeLabelReport {
  const nodes = collectNodes(args.scenes)
  const rootsByNode = new Map<string, Set<string>>()
  const itemOrder = new Map(args.items.map((item, index) => [item.id, index]))
  const itemNames = args.items.map((item) => item.name)

  const visitRoot = (
    itemId: string,
    edge: SelectionEdge,
    visiting: Set<string>,
    stack: string[],
    done: Set<string>,
  ): void => {
    const node = nodes.get(edge.target)
    if (!node) throw new Error(`PAL 物品剧情方案悬空引用: ${edge.path} -> ${edge.target}`)
    const roots = rootsByNode.get(node.key) ?? new Set<string>()
    roots.add(itemId)
    rootsByNode.set(node.key, roots)
    if (visiting.has(node.key))
      throw new Error(`PAL 物品剧情方案选择图成环: ${[...stack, node.path].join(' -> ')}`)
    if (done.has(node.key)) return
    visiting.add(node.key)
    stack.push(node.path)
    for (const child of node.edges) visitRoot(itemId, child, visiting, stack, done)
    stack.pop()
    visiting.delete(node.key)
    done.add(node.key)
  }

  for (const item of args.items) {
    const done = new Set<string>()
    for (const [effectIndex, effect] of (item.use?.effects ?? []).entries()) {
      if (effect.kind !== 'itemPrivateScript') continue
      const path = `items.${item.id}.use.effects[${effectIndex}].script.body`
      for (const edge of selectionEdges(effect.script.body, path))
        visitRoot(item.id, edge, new Set(), [], done)
    }
  }

  const candidates = new Set(rootsByNode.keys())
  for (const node of nodes.values()) if (isCandidate(node, itemNames)) candidates.add(node.key)

  const grouped = new Map<string, SchemeNode[]>()
  for (const key of candidates) {
    const node = nodes.get(key)!
    const roots = rootsByNode.get(key) ?? new Set<string>()
    if (roots.size === 0) throw new Error(`PAL 物品剧情方案零 item root: ${node.path}`)
    if (roots.size > 1)
      throw new Error(
        `PAL 物品剧情方案多个 item root: ${node.path} -> ${[...roots].sort().join(', ')}`,
      )
    const itemId = [...roots][0]!
    const group = grouped.get(itemId) ?? []
    group.push(node)
    grouped.set(itemId, group)
  }

  if (candidates.size !== args.expectedSchemes)
    throw new Error(`PAL 物品剧情方案数量漂移: ${candidates.size} != ${args.expectedSchemes}`)
  if (args.expectedItemRoots !== undefined && grouped.size !== args.expectedItemRoots)
    throw new Error(
      `PAL 物品剧情方案 item root 数漂移: ${grouped.size} != ${args.expectedItemRoots}`,
    )

  const labels: PalItemSchemeLabelReport['labels'] = []
  for (const [itemId, group] of [...grouped].sort(
    ([left], [right]) => itemOrder.get(left)! - itemOrder.get(right)!,
  )) {
    group.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id))
    for (let index = 1; index < group.length; index++) {
      const previous = group[index - 1]!
      const current = group[index]!
      if (previous.order === current.order && previous.id === current.id)
        throw new Error(`PAL 物品剧情方案 order + id 不唯一: ${previous.path} / ${current.path}`)
    }
    group.forEach((node) => {
      labels.push({
        id: node.id,
        itemId,
        path: node.path,
        label: node.label,
      })
    })
  }

  const opaqueLabels = [...nodes.values()].reduce(
    (count, node) => count + Number(OPAQUE_ITEM_SCHEME_LABEL.test(node.label)),
    0,
  )
  return { schemes: labels.length, itemRoots: grouped.size, opaqueLabels, labels }
}

/** Read-only author graph audit. Scheme names belong to the author. */
export function inspectPalItemSchemeRoots(args: PalItemSchemeLabelArgs): PalItemSchemeLabelReport {
  const report = inspectSchemeGraph(args)
  if (report.opaqueLabels)
    throw new Error(`PAL 物品剧情方案仍含 ${report.opaqueLabels} 个 opaque label`)
  return report
}
