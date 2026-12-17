// Serialized by evidenceObserverScript into each page. All mutable state belongs
// to that page, and only the final read exports its complete trace.
export function installWorldEquipmentObserver(_context, makeRecorder) {
  const paints = []
  const equips = []
  const removals = []
  const errors = []
  let overflow = false
  let lastPaint, pending, quantity, icon, stats, roleNames
  const { append, fail } = makeRecorder({
    context: () => ({ atMs: performance.now() }),
    errors,
    onOverflow: () => {
      overflow = true
    },
  })
  function sampleFrame({ width, height, data }) {
    function offsetAt(x, y) {
      return (Math.floor((y * height) / 200) * width + Math.floor((x * width) / 320)) * 4
    }
    function meanLuma(left, top, right, bottom) {
      let sum = 0
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const offset = offsetAt(x + 0.5, y + 0.5)
          sum += 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2]
        }
      }
      return sum / ((right - left) * (bottom - top))
    }
    let digest = 2166136261
    const colors = new Set()
    // Sample the logical 320 × 200 board regardless of the backing canvas scale.
    for (let y = 0; y < 200; y += 5)
      for (let x = 0; x < 320; x += 5) {
        const offset = offsetAt(x, y)
        const rgb = data[offset] * 65536 + data[offset + 1] * 256 + data[offset + 2]
        colors.add(rgb)
        digest = Math.imul(digest ^ rgb, 16777619)
      }
    if (colors.size <= 1) throw new Error('equipment canvas sample is blank')
    return {
      width,
      height,
      colors: colors.size,
      digest: (digest >>> 0).toString(16).padStart(8, '0'),
      appearance: {
        boardLuma: meanLuma(96, 151, 217, 181),
        itemShadowLuma: meanLuma(73, 29, 77, 64),
        itemBackdropLuma: meanLuma(80, 29, 85, 64),
      },
    }
  }
  globalThis.__worldEquipmentEvidence = Object.freeze({
    begin: () => {
      quantity = null
      icon = null
      stats = []
      roleNames = []
    },
    amount: (value) => {
      quantity = value
    },
    icon: (value) => {
      icon = value
    },
    stat: (value) => {
      stats.push(value)
      return value
    },
    roleName: (value) => {
      roleNames.push(value)
    },
    draw: (value) => {
      pending = { ...value, quantity, icon, stats, roleNames }
    },
    present: (pixels) => {
      const draw = pending
      pending = undefined
      if (!draw) {
        lastPaint = undefined
        return
      }
      // Ignore palette cycling on the selected name when deduplicating paints.
      const signature = JSON.stringify({
        ...draw,
        roleNames: draw.roleNames.map(({ color: _blink, ...row }) => row),
      })
      if (signature === lastPaint) return
      lastPaint = signature
      try {
        append(paints, { ...draw, frame: sampleFrame(pixels()) }, 2048)
      } catch (error) {
        fail(error)
      }
    },
    equip: (command) => append(equips, command, 512),
    remove: (command) => append(removals, command, 256),
    read: (full) =>
      full
        ? { paints, equips, removals, errors, overflow, timeOrigin: performance.timeOrigin }
        : {
            paint: paints.at(-1) ?? null,
            equip: equips.at(-1) ?? null,
            removal: removals.at(-1) ?? null,
          },
  })
}
