import type { AuthorCommand } from '@type-pal/content'
// Independent oracle extracted from s023/e433, s202/e3392 and s213/e3638 of 2c6678e54.
// The original vendor cues are adjusted by the test using the raw command positions.
export function originalPartyBranches() {
  const vendor: Extract<AuthorCommand, { kind: 'branch' }> = {
    kind: 'branch',
    cond: { kind: 'inParty', actorId: 'zhao-linger' },
    then: [
      {
        kind: 'branch',
        cond: { kind: 'not', cond: { kind: 'hasMoney', atLeast: 400 } },
        then: [],
        else: [
          { kind: 'giveMoney', delta: -400 },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2273' }],
              identity: { kind: 'unbound', speaker: 'spk.杂货小贩' },
            },
          },
          { kind: 'clearDialog' },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2275' }, { text: 'dlg.2276' }],
              identity: {
                kind: 'unbound',
                speaker: 'spk.李逍遥',
                portrait: { asset: 'portrait.pal.006', side: 'right' },
              },
            },
          },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2277' }],
              slot: 'top',
              identity: { kind: 'unbound', portrait: { asset: 'portrait.pal.011', side: 'left' } },
            },
          },
          { kind: 'clearDialog' },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2279' }, { text: 'dlg.2280' }],
              identity: {
                kind: 'unbound',
                speaker: 'spk.李逍遥',
                portrait: { asset: 'portrait.pal.001', side: 'right' },
              },
            },
          },
          { kind: 'clearDialog' },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2282' }],
              identity: {
                kind: 'unbound',
                speaker: 'spk.李逍遥',
                portrait: { asset: 'portrait.pal.001', side: 'right' },
              },
            },
          },
          { kind: 'clearDialog' },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2284' }, { text: 'dlg.2285' }],
              identity: { kind: 'unbound', speaker: 'spk.杂货小贩' },
              slot: 'top',
            },
          },
          { kind: 'clearDialog' },
          {
            kind: 'dialog',
            cue: {
              rows: [{ text: 'dlg.2286' }, { text: 'dlg.2287' }],
              identity: { kind: 'unbound', speaker: 'spk.杂货小贩' },
              slot: 'top',
            },
          },
          { kind: 'giveItem', itemId: '199' },
          { kind: 'finishStep', next: { kind: 'stage', stage: 'after-checkpoint' } },
        ],
      },
    ],
    else: [],
  }
  const others = [
    {
      kind: 'branch',
      cond: { actorId: 'anu', kind: 'inParty' },
      then: [
        {
          kind: 'setEntityTriggerActivation',
          target: { scene: 's202', entity: 'e3392' },
          selection: { kind: 'use', value: { on: 'interact', range: 2 } },
        },
        { facing: 'down', kind: 'setEntityFacing', target: { scene: 's202', entity: 'e3392' } },
        { frame: 0, kind: 'setEntityFrame', target: { scene: 's202', entity: 'e3392' } },
        { kind: 'clearDialog' },
        {
          cue: {
            rows: [{ text: 'dlg.10225' }],
            slot: 'top',
            identity: { kind: 'unbound', speaker: 'spk.士兵' },
          },
          kind: 'dialog',
        },
        { kind: 'clearDialog' },
        {
          cue: {
            identity: {
              kind: 'unbound',
              portrait: { asset: 'portrait.pal.027', side: 'right' },
              speaker: 'spk.阿奴',
            },
            rows: [{ text: 'dlg.10227' }, { text: 'dlg.10228' }],
          },
          kind: 'dialog',
        },
        { kind: 'clearDialog' },
        {
          cue: {
            rows: [
              { text: 'dlg.10230' },
              { text: 'dlg.10231' },
              { text: 'dlg.10232' },
              { text: 'dlg.10233' },
            ],
            slot: 'top',
            identity: { kind: 'unbound', speaker: 'spk.士兵' },
          },
          kind: 'dialog',
        },
        { kind: 'clearDialog' },
        {
          cue: {
            identity: {
              kind: 'unbound',
              portrait: { asset: 'portrait.pal.027', side: 'right' },
              speaker: 'spk.阿奴',
            },
            rows: [{ text: 'dlg.10235' }],
          },
          kind: 'dialog',
        },
        {
          cue: {
            rows: [{ text: 'dlg.10237' }, { text: 'dlg.10238' }],
            slot: 'top',
            identity: { kind: 'unbound', speaker: 'spk.士兵' },
          },
          kind: 'dialog',
        },
        { kind: 'clearDialog' },
        {
          cue: {
            cursorFrame: 1,
            identity: {
              kind: 'unbound',
              portrait: { asset: 'portrait.pal.029', side: 'right' },
              speaker: 'spk.阿奴',
            },
            rows: [{ text: 'dlg.10240' }, { text: 'dlg.10241' }],
          },
          kind: 'dialog',
        },
        {
          kind: 'selectEntityBehavior',
          target: { scene: 's202', entity: 'e3392' },
          channel: 'auto',
          selection: { kind: 'use', value: 'legacy-001' },
        },
      ],
    },
    {
      kind: 'branch',
      cond: { actorId: 'zhao-linger', kind: 'inParty' },
      then: [{ kind: 'learnSkill', role: 1, skill: '389' }],
    },
  ]
  return [vendor, others[0], ...others] as const
}
