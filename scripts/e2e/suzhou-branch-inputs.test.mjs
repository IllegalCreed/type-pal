import assert from 'node:assert/strict'
import test from 'node:test'
import { checkPromptInputs, checkShopInputs } from './side-stories/suzhou-branch-inputs.mjs'

test('the third pawnshop prompt cannot borrow a token from the previous refusal', () => {
  // Reforge, e536. Two refusals precede acceptance. The next Enter closes
  // the following line, so it cannot serve as this prompt's submission.
  const prompt = {
    engine: 'reforge',
    ip: 7484,
    index: 2,
    initial: { owner: 3, id: 3, selectedYes: false, atMs: 13762.4 },
    selected: { owner: 3, id: 3, selectedYes: true, atMs: 13808.1 },
    inputs: [
      { key: 'Enter', atMs: 13537.1 },
      { key: 'ArrowRight', atMs: 13765.9 },
      { key: 'Enter', atMs: 13822.1 },
      { key: 'Enter', atMs: 14218.4 },
    ],
  }
  assert.equal(checkPromptInputs(prompt).atMs, 13822.1)
  prompt.initial.owner = 2
  prompt.selected.owner = 2
  assert.throws(() => checkPromptInputs(prompt), /prompt owner/)
})

test('a food stall draw can be in order but still predate the key that selected its row', () => {
  // Game, two purchases. Times are rounded to tenths of a millisecond.
  const inputs = [
    ['Enter', 13925.9],
    ['ArrowDown', 14042.5],
    ['ArrowDown', 14098.6],
    ['Enter', 14210.9],
    ['ArrowRight', 14322.1],
    ['Enter', 14435.4],
    ['ArrowDown', 14496.5],
    ['ArrowDown', 14609.1],
    ['Enter', 14723.5],
    ['ArrowRight', 14838.8],
    ['Enter', 14898.1],
    ['Escape', 15012.3],
  ].map(([key, atMs]) => ({ key, atMs }))
  const draws = [
    13986.8, 14084.6, 14187.3, 14283.8, 14385.8, 14485, 14586.3, 14686.4, 14787.2, 14883.9, 14983.8,
  ].map((atMs) => ({ atMs }))
  const receipt = { draws, closedAt: 15132.7 }
  checkShopInputs(receipt, inputs)
  draws[1].atMs = 14042.4
  assert.throws(() => checkShopInputs(receipt, inputs), /shop draw 1 outside its input window/)
})
