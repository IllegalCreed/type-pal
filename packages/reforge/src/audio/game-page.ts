import { type AudioAssetReader, type BgmPlayer, createBgmPlayer } from './bgm.js'
import { type SfxAssetReader, SfxPlayer } from './sfx.js'

const preferenceKey = 'reforge:audio'
type Preferences = { music: boolean; sound: boolean }

export interface GamePageAudio {
  bgm: BgmPlayer
  sfx: SfxPlayer
  preferences: () => Readonly<Preferences>
  setPreference: (kind: keyof Preferences, on: boolean) => void
}

function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(preferenceKey)
    if (raw) {
      const value: unknown = JSON.parse(raw)
      if (value && typeof value === 'object') {
        return {
          music: !('music' in value && value.music === false),
          sound: !('sound' in value && value.sound === false),
        }
      }
    }
  } catch {
    // A denied storage read or damaged JSON leaves both channels at their default.
  }
  return { music: true, sound: true }
}

/** The game page keeps both players after startup. A rejected boot has no owner to retry playback. */
export async function startWithGameAudio(
  reader: AudioAssetReader & SfxAssetReader,
  start: (audio: GamePageAudio, failed: AbortSignal) => Promise<void>,
): Promise<void> {
  const lifetime = new AbortController()
  const sfx = new SfxPlayer(reader)
  let music: BgmPlayer | undefined
  try {
    // Creating the second AudioContext can fail after the first has opened.
    const bgm = createBgmPlayer(reader)
    music = bgm
    const preferences = loadPreferences()
    bgm.setEnabled(preferences.music)
    sfx.setEnabled(preferences.sound)
    const resume = () => {
      // Browsers may suspend again. The players coalesce concurrent resume attempts.
      bgm.resume()
      void sfx.resume().catch((error: unknown) => {
        console.warn('[sfx] AudioContext resume 失败；下一次用户手势将重试', error)
      })
    }
    for (const event of ['pointerdown', 'keydown'] as const)
      window.addEventListener(event, resume, { capture: true, signal: lifetime.signal })

    await start(
      {
        bgm,
        sfx,
        preferences: () => preferences,
        setPreference(kind, on) {
          preferences[kind] = on
          if (kind === 'music') bgm.setEnabled(on)
          else sfx.setEnabled(on)
          try {
            localStorage.setItem(preferenceKey, JSON.stringify(preferences))
          } catch {
            // Storage may be read-only. The live setting still applies until the page closes.
          }
        },
      },
      lifetime.signal,
    )
  } catch (cause) {
    lifetime.abort()
    const releases = await Promise.allSettled([sfx.dispose(), music?.dispose()])
    for (const release of releases)
      if (release.status === 'rejected')
        console.warn('[reforge] 启动失败后音频释放失败', release.reason)
    throw cause
  }
}
