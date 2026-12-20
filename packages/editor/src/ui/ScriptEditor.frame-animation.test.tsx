// @vitest-environment jsdom
import { FRAME_SEQUENCE_MEDIA_TYPE } from '@type-pal/content'
import { expect, test } from 'vitest'
import { encodeFrameAnimationRequest } from '../core/frame-animation-codec.js'
import { checkbox, commandForm, input } from './__tests__/script-command-dialog-fixture.js'
import { addCommandProjectAsset } from './__tests__/script-command-project-assets.js'
import { describeCanonicalCommand } from './script-command-description.js'

test('配置已登记帧动画时，首帧淡入和保留末帧保留帧范围及播放帧率', async () => {
  const command = {
    kind: 'playFrameAnimation' as const,
    asset: 'animation-gate',
    startFrame: 0,
    endFrame: 2,
    frameRate: 16,
  }
  const form = await commandForm(command, {
    requireLeafFormRow: false,
    prepareProject: async (files) => {
      const bytes = await encodeFrameAnimationRequest({
        width: 1,
        height: 1,
        defaultFrameMs: 40,
        colorTreatment: 'preserve',
        frames: [25, 70, 155].map((red) => ({ rgba: Uint8Array.of(red, 0, 0, 255).buffer })),
      })
      await addCommandProjectAsset(files, {
        id: command.asset,
        kind: 'frame-animation',
        label: '城门过场',
        extension: 'tpfs',
        mediaType: FRAME_SEQUENCE_MEDIA_TYPE,
        bytes,
      })
    },
  })
  await input('首帧淡入（毫秒）', 600)
  await checkbox('播放后保留末帧')
  const expected = { ...command, initialFadeInMs: 600, holdLastFrame: true }
  await form.finish(expected)
  const submitted = form.onChange.mock.calls[0]?.[0][0]
  if (!submitted) throw new Error('缺少已提交的帧动画指令')
  const summary = describeCanonicalCommand(submitted, form.context)
  expect(summary.detail).toContain('首帧淡入 600ms')
  expect(summary.detail).toContain('保留末帧')
  expect(describeCanonicalCommand({ kind: 'clearFrameAnimation' }, form.context).label).toBe(
    '清除帧动画画面',
  )
})
