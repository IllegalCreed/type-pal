import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { FileSource } from '@type-pal/reforge'
import { loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { ScriptEditSession, visitCanonicalScriptCommands } from '../src/core/script-editor.js'

const projectRoot = resolve(import.meta.dirname, '../../../projects/pal')

function projectFile(rel: string): string {
  const path = resolve(projectRoot, rel)
  if (path !== projectRoot && !path.startsWith(`${projectRoot}/`))
    throw new Error(`PAL test source path escapes project root: ${rel}`)
  return path
}

function palSource(): FileSource {
  const read = async (rel: string) => {
    try {
      return await readFile(projectFile(rel))
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
        throw new DOMException(`missing ${rel}`, 'NotFoundError')
      throw error
    }
  }
  return {
    async readText(rel) {
      return (await read(rel)).toString('utf8')
    },
    async readJson<T>(rel: string) {
      return JSON.parse((await read(rel)).toString('utf8')) as T
    },
    async readBytes(rel) {
      return Uint8Array.from(await read(rel)).buffer
    },
    async urlFor(rel) {
      return pathToFileURL(projectFile(rel)).href
    },
  }
}

describe('PAL editor boot smoke', () => {
  test('loads every canonical scene and preserves s056/e940 source-derived facing commands', async () => {
    const project = await loadCurrentProjectFrom(palSource())
    const scenes = await loadAllAuthorScenes(project)
    const session = new ScriptEditSession({
      scenes,
      items: project.authorContent.items,
      sharedScripts: project.authorContent.sharedScripts,
    })
    const state = session.getState()
    expect(state.scenes.map(({ id }) => id)).toEqual(project.sceneIndex.scenes.map(({ id }) => id))
    const e940 = state.scenes
      .find((scene) => scene.id === 's056')
      ?.entities.find((entity) => entity.id === 'e940')
    expect(e940).toMatchObject({ zone: true })
    const facingSteps: string[] = []
    visitCanonicalScriptCommands(state, (command, _path, { owner }) => {
      if (
        owner.kind === 'entity-behavior' &&
        owner.sceneId === 's056' &&
        owner.entityId === 'e940' &&
        command.kind === 'setEntityFacing'
      ) {
        facingSteps.push(
          `${owner.channel}:${command.target.scene}/${command.target.entity}:${command.facing}`,
        )
      }
    })
    expect(facingSteps).toEqual([
      'auto:s056/e940:down',
      'auto:s056/e940:down',
      'auto:s056/e940:down',
      'auto:s056/e940:down',
    ])
  })
})
