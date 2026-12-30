import bubbleFrames from './pal-blood-pool-frames.json' with { type: 'json' }

// L_35627 advances one frame per world tick. Each run starts at the first
// listed event object. Initial frames come from the original currentFrameNum.
function strip(scene: string, first: number, size: number, starts: number[]) {
  return starts.map((start, i) => ({ key: `${scene}/e${first + i}/default`, size, start }))
}
export const worldStrips = [
  ...strip('s040', 656, 25, [0, 0, 0, 0, 0, 0, 0]),
  ...strip('s040', 663, 4, [0, 0]),
  ...strip('s041', 681, 4, [0, 0]),
  ...strip('s044', 715, 25, [0, 0, 0, 0]),
  ...strip('s044', 719, 4, [0, 0, 0, 0]),
  ...strip('s059', 1079, 24, bubbleFrames),
  ...strip('s067', 1348, 8, [0, 3, 6, 2, 4, 0, 7]),
  ...strip('s067', 1355, 11, [0, 3]),
  ...strip('s076', 1438, 11, [3, 0, 6, 2, 0, 8, 1, 0, 4, 0, 6, 0, 9, 5, 0, 4, 0, 7]),
  ...strip('s076', 1456, 11, [0, 0, 0, 5, 0, 0, 0, 0, 0, 8, 0, 0, 7, 0, 0, 1, 0, 0, 0, 4, 0]),
  ...strip('s077', 1493, 11, [0, 3]),
  ...strip('s091', 1668, 8, [0, 4, 2, 6, 0, 3, 1, 7, 0]),
  ...strip('s091', 1677, 11, [0, 0, 5]),
  ...strip('s092', 1711, 11, [0, 0, 0, 0, 0, 0, 0, 0, 5, 2, 7, 4]),
  // s156 e2585..2639, sprite 272, original event-object currentFrameNum.
  ...strip(
    's156',
    2585,
    24,
    [
      9, 0, 22, 14, 2, 6, 6, 16, 12, 9, 0, 11, 20, 9, 0, 22, 14, 2, 9, 0, 22, 14, 2, 6, 6, 16, 12,
      9, 0, 11, 20, 9, 0, 22, 14, 2, 6, 6, 16, 12, 9, 0, 22, 14, 2, 9, 0, 22, 14, 2, 6, 6, 16, 12,
      9,
    ],
  ),
]
