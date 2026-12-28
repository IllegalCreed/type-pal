import { expect, test } from 'vitest'
import { dialogueRows, palInteraction, restoredWorld } from './__tests__/pal-interaction-fixture.js'

test('Wang alternates the restored second line and the first greeting instead of replaying only the greeting', async () => {
  // Original install 2335 -> L_3383; 3386 advances, 3388 resets to 3383.
  let run = palInteraction('s008')
  await run.install('s011', 'e180')
  for (let attempt = 0; attempt < 6; attempt++) {
    const commands = await run.activate('e180')
    expect(dialogueRows(commands)).toEqual(
      attempt % 2 === 0 ? ['dlg.1243', 'dlg.1244'] : ['dlg.1245'],
    )
    expect(commands.every((command) => command.kind === 'dialog')).toBe(true)
    expect(run.cursor('e180')).toEqual({
      kind: 'stage',
      stage: attempt % 2 === 0 ? 'praise-filial-piety' : 'initial',
    })
    run = palInteraction('s008', await restoredWorld(run.world, 's008'))
  }
})

const dialogueSuccessors = [
  {
    sceneId: 's008',
    entityId: 'e177',
    sourceScene: 's008',
    behaviorId: 'legacy-001',
    firstRows: [757, 758, 760, 761, 762, 764, 765, 766, 768, 769, 771, 772, 774, 775],
    repeatRows: [776],
    next: 'pout',
  },
  {
    sceneId: 's008',
    entityId: 'e177',
    sourceScene: 's011',
    behaviorId: 'legacy-002',
    firstRows: [875],
    repeatRows: [877, 878],
    next: 'fathers-chronic-illness',
  },
  {
    sceneId: 's008',
    entityId: 'e176',
    sourceScene: 's002',
    behaviorId: 'legacy-004',
    firstRows: [1163, 1164],
    repeatRows: [1165],
    next: 'remember-me',
  },
  {
    sceneId: 's020',
    entityId: 'e342',
    sourceScene: 's020',
    behaviorId: 'legacy-001',
    firstRows: [1783],
    repeatRows: [1784],
    next: 'urge-departure',
  },
  {
    sceneId: 's035',
    entityId: 'e591',
    sourceScene: 's036',
    behaviorId: 'legacy-001',
    firstRows: [3242, 3243],
    repeatRows: [3245],
    next: 'polite-greeting',
  },
  {
    sceneId: 's050',
    entityId: 'e844',
    sourceScene: 's059',
    behaviorId: 'legacy-001',
    firstRows: [4015, 4016],
    repeatRows: [4018, 4019],
    next: 'unsold-rice',
  },
  {
    sceneId: 's049',
    entityId: 'e813',
    sourceScene: 's059',
    behaviorId: 'legacy-001',
    firstRows: [4021, 4023, 4025, 4026, 4027, 4029],
    repeatRows: [4031],
    next: 'holiday-relief',
  },
  {
    sceneId: 's049',
    entityId: 'e811',
    sourceScene: 's059',
    behaviorId: 'legacy-001',
    firstRows: [4033, 4034],
    repeatRows: [4036, 4037],
    resident: 'walking',
    next: 'village-at-peace',
  },
  {
    sceneId: 's051',
    entityId: 'e883',
    sourceScene: 's059',
    behaviorId: 'legacy-001',
    firstRows: [4039, 4040, 4041, 4042],
    repeatRows: [4044, 4045],
    resident: 'standing',
    next: 'boast-of-restraint',
  },
  {
    sceneId: 's093',
    entityId: 'e1740',
    sourceScene: 's086',
    behaviorId: 'legacy-001',
    firstRows: [4824],
    repeatRows: [4825, 4826, 4827, 4828],
    next: 'elusive-thief',
  },
  {
    sceneId: 's100',
    entityId: 'e1812',
    sourceScene: 's108',
    behaviorId: 'legacy-001',
    firstRows: [7196, 7197],
    repeatRows: [7199, 7200],
    next: 'guard-orders',
  },
  {
    sceneId: 's234',
    entityId: 'e4212',
    sourceScene: 's233',
    behaviorId: 'legacy-001',
    firstRows: [11175, 11176, 11178, 11179],
    repeatRows: [11181],
    next: 'ask-for-plan',
  },
  {
    sceneId: 's132',
    entityId: 'e2313',
    sourceScene: 's100',
    behaviorId: 'legacy-001',
    firstRows: [7283, 7284, 7286, 7288, 7290],
    repeatRows: [5438, 5439],
    next: 'ordinary-greeting',
  },
  {
    sceneId: 's174',
    entityId: 'e2875',
    sourceScene: 's188',
    behaviorId: 'legacy-003',
    firstRows: [
      10118, 10120, 10121, 10122, 10124, 10125, 10126, 10127, 10128, 10129, 10131, 10132, 10133,
      10134, 10135, 10137, 10138, 10140, 10141, 10142, 10143, 10144, 10145, 10147, 10148, 10149,
      10151, 10152,
    ],
    repeatRows: [10154, 10156],
    next: 'anu-farewell',
  },
]

// 村道居民要暂停巡走，清页后交还控制。屋中居民只需转身站稳。
function residentReply(entry: (typeof dialogueSuccessors)[number], rows: number[]) {
  const target = { scene: entry.sceneId, entity: entry.entityId }
  const walking = entry.resident === 'walking'
  return [
    ...(walking ? [{ kind: 'takeEntity', target }] : []),
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 100 },
    {
      kind: 'dialog',
      cue: { speaker: 'spk.居民', slot: 'top', rows: rows.map((id) => ({ text: `dlg.${id}` })) },
    },
    ...(walking ? [{ kind: 'clearDialog' }, { kind: 'releaseEntity', target }] : []),
  ]
}

test.each(
  dialogueSuccessors,
)('$sceneId/$entityId/$behaviorId advances to the complete follow-up and keeps it after restore', async (entry) => {
  let run = palInteraction(entry.sceneId)
  await run.install(entry.sourceScene, entry.entityId, entry.behaviorId)
  const first = await run.activate(entry.entityId)
  if (entry.entityId === 'e1740')
    expect(first).toEqual([
      {
        kind: 'dialog',
        cue: { speaker: 'spk.掌柜', slot: 'top', rows: [{ text: 'dlg.4824' }] },
      },
    ])
  else if (entry.resident) expect(first).toEqual(residentReply(entry, entry.firstRows))
  else expect(dialogueRows(first)).toEqual(entry.firstRows.map((id) => `dlg.${id}`))
  expect(run.cursor(entry.entityId)).toEqual({ kind: 'stage', stage: entry.next })
  run = palInteraction(entry.sceneId, await restoredWorld(run.world, entry.sceneId))
  for (let attempt = 0; attempt < 3; attempt++) {
    const commands = await run.activate(entry.entityId)
    expect(dialogueRows(commands)).toEqual(entry.repeatRows.map((id) => `dlg.${id}`))
    if (
      entry.sceneId === 's035' &&
      entry.entityId === 'e591' &&
      entry.behaviorId === 'legacy-001'
    ) {
      const target = { scene: entry.sceneId, entity: entry.entityId }
      expect(commands).toEqual([
        { kind: 'takeEntity', target },
        { kind: 'faceEntityToParty', target },
        { kind: 'setEntityFrame', target, frame: 0 },
        {
          kind: 'dialog',
          cue: {
            speaker: 'spk.丫鬟',
            slot: 'top',
            rows: [{ text: 'dlg.3245' }],
          },
        },
      ])
    } else if (entry.entityId === 'e1812' || entry.entityId === 'e2313') {
      const guard = entry.entityId === 'e1812'
      const target = { scene: entry.sceneId, entity: entry.entityId }
      expect(commands).toEqual([
        ...(guard ? [{ kind: 'takeEntity', target }] : []),
        { kind: 'faceEntityToParty', target },
        { kind: 'setEntityFrame', target, frame: 0 },
        {
          kind: 'dialog',
          cue: {
            speaker: guard ? 'spk.守　卫' : 'spk.胖妓女',
            slot: 'top',
            rows: entry.repeatRows.map((id) => ({ text: `dlg.${id}` })),
          },
        },
        ...(guard ? [{ kind: 'clearDialog' }, { kind: 'releaseEntity', target }] : []),
      ])
    } else if (entry.entityId === 'e1740') {
      expect(commands).toEqual([
        {
          kind: 'dialog',
          cue: { slot: 'top', rows: entry.repeatRows.map((id) => ({ text: `dlg.${id}` })) },
        },
      ])
    } else if (entry.resident) {
      expect(commands).toEqual(residentReply(entry, entry.repeatRows))
    } else {
      expect(
        commands.every((command) => command.kind === 'dialog' || command.kind === 'clearDialog'),
      ).toBe(true)
    }
    expect(run.cursor(entry.entityId)).toEqual({ kind: 'stage', stage: entry.next })
    expect(run.world.inventory).toEqual([])
  }
})

test('the antique merchant alternates both lamentations after each normal activation and restore', async () => {
  let run = palInteraction('s097')
  await run.install('s097', 'e1782')
  for (let attempt = 0; attempt < 6; attempt++) {
    const commands = await run.activate('e1782')
    expect(commands).toEqual([
      { kind: 'faceEntityToParty', target: { scene: 's097', entity: 'e1782' } },
      {
        kind: 'dialog',
        cue: {
          ...(attempt % 2 === 0 ? { speaker: 'spk.古董商' } : {}),
          slot: 'top',
          rows: (attempt % 2 === 0 ? [4702, 4703] : [4704, 4705]).map((id) => ({
            text: `dlg.${id}`,
          })),
        },
      },
    ])
    expect(run.cursor('e1782')).toEqual({
      kind: 'stage',
      stage: attempt % 2 === 0 ? 'lament-bankruptcy' : 'initial',
    })
    run = palInteraction('s097', await restoredWorld(run.world, 's097'))
  }
})

test('the minister household maid has two follow-ups, not only the first missing advance', async () => {
  let run = palInteraction('s108')
  await run.install('s108', 'e1998')
  for (const expected of [
    { rows: [6954, 6955], next: 'defend-her-sincerity' },
    { rows: [6957, 6958, 6959], next: 'pity-young-madam' },
    { rows: [6961], next: 'pity-young-madam' },
    { rows: [6961], next: 'pity-young-madam' },
  ]) {
    const commands = await run.activate('e1998')
    expect(dialogueRows(commands)).toEqual(expected.rows.map((id) => `dlg.${id}`))
    expect(commands.every((command) => command.kind === 'dialog')).toBe(true)
    expect(run.cursor('e1998')).toEqual({ kind: 'stage', stage: expected.next })
    run = palInteraction('s108', await restoredWorld(run.world, 's108'))
  }
})
