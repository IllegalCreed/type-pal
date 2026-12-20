import { deriveFieldAdoptionTruth } from '../../../scripts/design-system-audit.mjs'
import manifest from '../design-system/field-layout-adoption.json' with { type: 'json' }
import { required } from './adoption-registry.js'
import {
  componentIdentity,
  type InspectorComponent,
  inspectorComponents,
} from './inspector-render.js'

type Components = ReadonlyMap<string, InspectorComponent>

function registeredRoots() {
  return Object.values(deriveFieldAdoptionTruth()).flatMap((entry) =>
    entry.evidence.map((root) => componentIdentity(root.source, root.component)),
  )
}

// The same owner can be mounted both inside and outside an Inspector.
// Remember one witness for each context, even in a cycle.
function contextPaths(components: Components, roots: string[], includeIslands = false) {
  const paths = new Map<string, string>()
  const queue: Array<{ id: string; inside: boolean; path: string }> = []
  function enqueue(id: string, inside: boolean, path: string) {
    const key = `${id}|${inside}`
    if (paths.has(key)) return
    paths.set(key, path)
    queue.push({ id, inside, path })
  }
  let next = 0
  function propagate() {
    while (next < queue.length) {
      const current = required(queue[next++], 'queued component')
      for (const edge of components.get(current.id)?.edges ?? []) {
        if (!edge.callee || !components.has(edge.callee)) continue
        const inside = edge.location === 'inside' || (edge.location === 'inherit' && current.inside)
        enqueue(edge.callee, inside, `${current.path} > ${edge.callee}:${edge.line}`)
      }
    }
  }
  for (const root of roots) enqueue(root, false, root)
  propagate()
  if (includeIslands) {
    for (const id of components.keys()) {
      if (!paths.has(`${id}|false`) && !paths.has(`${id}|true`))
        enqueue(id, false, `${id} (unresolved root)`)
    }
    propagate()
  }
  return paths
}

export function checkRegisteredRoutes(components: Components) {
  const paths = contextPaths(components, registeredRoots())
  for (const entry of [
    ...manifest.exceptions.inspectorHosts,
    ...manifest.exceptions.inspectorTabs,
  ]) {
    const id = componentIdentity(entry.source, entry.component)
    if (!paths.has(`${id}|true`) && !paths.has(`${id}|false`))
      throw new Error(`${id} must be reachable from a registered route`)
  }
}

function assertPortalOwnership(
  owner: InspectorComponent,
  host: InspectorComponent,
  components: Components,
) {
  const callers = [...components.values()].flatMap((caller) =>
    caller.edges.filter((edge) => edge.callee === owner.id).map((edge) => ({ caller, edge })),
  )
  if (!callers.length) throw new Error(`${host.id} must render ${owner.id}`)
  for (const index of new Set(owner.grids.map((grid) => grid.portal))) {
    if (index === undefined)
      throw new Error(`${owner.id} must use one real DsInspectorPortal per grid`)
    const target = required(owner.portals[index], `${owner.id} portal ${index}`)
    const prop = /^props\.([A-Za-z0-9_]+)$/.exec(target.host)?.[1]
    if (!prop)
      throw new Error(`${owner.id} governed portal host must come from an explicit component prop`)
    for (const { caller, edge } of callers) {
      if (caller !== host)
        throw new Error(`${caller.id}:${edge.line} cannot substitute for ${host.id}`)
      const value = edge.attributes[prop]
      const setter = value && host.hostBindings.get(value)
      if (
        !setter ||
        ![...host.inspectorRefs].some(
          (ref) => ref === setter || host.refCallbacks.get(ref) === setter,
        )
      ) {
        throw new Error(
          `${caller.id}:${edge.line} must attach ${prop} state to an intrinsic DOM ref inside DsInspectorTabs.items.panel`,
        )
      }
    }
  }
}

export function validateInspectorOwnership(overrides: Record<string, string> = {}) {
  const components = inspectorComponents(overrides)
  const roots = new Set(components.keys())
  const ownerNames = new Set(manifest.exceptions.inspectorOwners.map((entry) => entry.component))
  for (const component of components.values()) {
    for (const edge of component.edges) {
      if (edge.callee) roots.delete(edge.callee)
      if (ownerNames.has(edge.tag) && (!edge.callee || !components.has(edge.callee)))
        throw new Error(`${component.id}:${edge.line} cannot resolve Inspector owner ${edge.tag}`)
    }
  }
  const paths = contextPaths(components, [...roots], true)
  for (const entry of manifest.exceptions.inspectorHosts) {
    const hostId = componentIdentity(entry.source, entry.component)
    const host = components.get(hostId)
    if (!host || host.hosts < 1) throw new Error(`${hostId} must own a real DsInspectorHost`)
  }
  for (const entry of manifest.exceptions.inspectorTabs) {
    const hostId = componentIdentity(entry.source, entry.component)
    const host = components.get(hostId)
    if (!host || host.tabs < 1) throw new Error(`${hostId} must own a real DsInspectorTabs`)
  }

  for (const entry of manifest.exceptions.inspectorOwners) {
    const ownerId = componentIdentity(entry.source, entry.component)
    const hostId = componentIdentity(entry.host.source, entry.host.component)
    const owner = components.get(ownerId)
    const host = components.get(hostId)
    if (!owner) throw new Error(`missing Inspector owner ${ownerId}`)
    if (!host) throw new Error(`missing Inspector host ${hostId}`)
    if (owner.grids.length !== entry.propertyGrids)
      throw new Error(
        `${ownerId} PropertyGrid census changed: expected ${entry.propertyGrids}, received ${owner.grids.length}`,
      )

    for (const grid of owner.grids) {
      const outside =
        grid.location === 'outside'
          ? 'ordinary portal'
          : grid.location === 'inherit'
            ? paths.get(`${ownerId}|false`)
            : undefined
      if (outside)
        throw new Error(
          `${ownerId}:${grid.line} can render outside a real Inspector host via ${outside}`,
        )
    }
    if (entry.host.kind === 'public-inspector-portal') {
      assertPortalOwnership(owner, host, components)
      continue
    }
    if (ownerId === hostId) {
      if (owner.grids.some((grid) => grid.location !== 'inside'))
        throw new Error(`${ownerId} must place every PropertyGrid under its own Inspector host`)
      continue
    }
    if (!contextPaths(components, [hostId]).has(`${ownerId}|true`))
      throw new Error(`${hostId} has no Inspector-context path to ${ownerId}`)
  }
  return components
}
