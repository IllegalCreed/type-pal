// The three routes from the Earth Pearl share the same choke points.
// L29299/29302 crosses the entire open width of the chicken pen.
// Include the trailing companion's offset, not just the leader: two
// steps after turning down he checks the cell above the corner. Even
// off the leader's path a child on that cell changes the formation.
export const returnStreet = [
  ['D14 R10 D2 R15 D6 R1 D3', [132, 27], { yieldTo: 3481, until: [133, 28] }],
  ['D9 L1 D8 R9', [140, 44], { yieldTo: 3475, clear: [[140, 43]] }],
  [
    'D2 R9 D11 L14 D10 L2 D8 L6',
    [127, 75],
    {
      yieldTo: 3479,
      clear: [
        [126, 75],
        [126, 74],
      ],
    },
  ],
]
export const westStreet = [
  ...returnStreet,
  [
    'L1 D1 L5',
    [121, 76],
    {
      yieldTo: 3479,
      clear: [
        [121, 75],
        [121, 74],
        [120, 74],
        [122, 74],
        [120, 75],
        [116, 74],
      ],
    },
  ],
  [
    'U2 L1 U1 L4 U8 L2',
    [114, 65],
    {
      yieldTo: 3479,
      clear: [
        [114, 66],
        [113, 66],
        [112, 66],
        [115, 66],
      ],
    },
  ],
]

// Each leg records the actual input, contact cell, entity and initial original script address.
// A transition adds the scripted release. A search adds page count, item grant or service.
export const road = [
  ['221', 'lingshan-pass', 70, 'D', [['L1', [121, 7], 3131, 25960, [179, 142, 38, 'down']]]],
  [
    '222',
    'dali-road',
    70,
    'L',
    [
      [
        'D8 L6 U8 L8 U2 L9 D4 L14 U2 L1 U9 L6 U9 R15 U9 R10',
        [123, 11],
        2954,
        27713,
        [202, 38, 25, 'right'],
      ],
    ],
  ],
  [
    '223',
    'gate-recognition',
    70,
    'D',
    [['U1 R27 U32 R8 U10', [73, -18], 3392, 29047, [202, 73, -18, 'up'], 6]],
  ],
  ['224', 'white-miao', 70, 'D', [['U5', [73, -23], 3383, 28867, [206, 120, 98, 'up']]]],
  [
    '225',
    'council-hall',
    55,
    'D',
    [
      [
        'U15 R2 U7 L1 U2 L1 U1 L4 U8 L2 D1 L2 U1 L16 U7 L7 U5 L22 U9 L7 U11 L12 U29 L15',
        [33, 4],
        3460,
        28887,
        [205, 146, 53, 'left'],
      ],
    ],
  ],
  [
    '226',
    'chieftain',
    55,
    'D',
    [['L36 D2 L3 U1', [107, 54], 3441, 29504, [205, 102, 34, 'up'], 34]],
  ],
  ['227', 'prisoners', 55, 'D', [['R2 D11', [104, 45], 3442, 29703, [206, 34, 3, 'right'], 7]]],
  [
    '228',
    'south-crossing',
    55,
    'L',
    [['R14 D31 R12 D11 R14 D10 R18 D9 R15 D1 R5 D1 R2 U1 R3 D8 R3', [120, 73]]],
  ],
  [
    '229',
    'watchman',
    55,
    'L',
    [
      [
        'D2 R1 D1 R5 U1 R8 U16 R13 U3 R2 U10 L15 U2 L3 U12 R1 U3',
        [132, 29],
        { yieldTo: 3481, until: [133, 28] },
      ],
      ['U9 L14 U2 L3 U1', [115, 17], 3471, 29126, [206, 115, 17, 'right'], 10],
    ],
  ],
  ['230', 'kiln-mouth', 55, 'D', [['U2 L9 U15', [106, 0], 3470, 29027, [212, 109, 92, 'up']]]],
  ['231', 'lava-east', 83, 'U', 'march', [['U34 R22 U9 R17 U14 L21 U3 L16 D17', [111, 49]]]],
  ['232', 'lava-centre', 83, 'D', 'march', [['L12 U14 L20 D4 L4 D9 L10 U28 R17 U9', [82, 11]]]],
  [
    '233',
    'lava-west',
    83,
    'R',
    'march',
    [['R18 U9 R2 U1 L2 U5 L7 D2 R2 U5 L8 U11 L14 U4 L7 D4 L1 D25 L17', [48, 7]]],
  ],
  ['234', 'lava-inner', 83, 'D', [['L1', [47, 7], 3585, 29031, [201, 135, 27, 'left']]]],
  [
    '235',
    'ember-bridge',
    83,
    'U',
    'march',
    [['L8 U12 L10 U8 L8 U1 L5 D1 L28 U12 L1 U7 L1 D3 R3 U24 L30 D8', [47, -25]]],
  ],
  [
    '236',
    'ember-tunnel',
    83,
    'L',
    'march',
    [['L3 D9 L9 D20 L1 D9 R16 U5 R19 D3 R10 D8 R12 D20 R18', [109, 39]]],
  ],
  [
    '237',
    'ember-corner',
    83,
    'D',
    'march',
    [['D1 R4 D14 R13 D17 L22 U2 R3 U4 L3 U16 L1 D1 L18 U1 L3 U2 L5 U25', [77, 22]]],
  ],
  ['238', 'ember-pillars', 83, 'U', 'march', [['L9 D16 R1 D2 R1 D19 R12 D8', [82, 67]]]],
  [
    '239',
    'ember-lair',
    83,
    'R',
    'march',
    [['R4 U2 R2 D2 R3 D1 R3 D14 R2 D2 R39 U5 R1 U8 L1 U8 R9 U20 L4', [140, 43]]],
  ],
  ['240', 'ember-qilin', 83, 'R', [['U1', [140, 42], 3353, 29953, 45]]],
  ['241', 'horn-return', 83, 'D', 'jewel', [['earth', 39805, [206, 106, 2], 'left']]],
  [
    '242',
    'goddess-exterior',
    83,
    'D',
    [...westStreet, ['D1 L2 U1 L16 U7 L7 U5 L15 U10', [74, 43], 3461, 28895, [211, 97, 62, 'up']]],
  ],
]
