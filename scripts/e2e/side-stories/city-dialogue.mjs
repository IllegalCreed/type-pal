import assert from 'node:assert/strict'
import { sourceDialogueGroups } from '../rendered-dialogue-comparison.mjs'

// Each interval follows a single path in the original event table. A repeat
// starts with a fresh dialog style even when its text repeats an earlier line.
const paths = {
  398: [6176, 6180],
  410: [6711, 6752],
  '410-again': [6753, 6755],
  425: [6260, 6262],
  428: [6991, 6994],
  430: [6995, 6997],
  431: [6263, 6285],
  '431-again': [6286, 6289],
  432: [6290, 6293],
  '432-again': [6294, 6303],
  433: [6343, 6343, 6349, 6377],
  '433-again': [6344, 6348],
  '433-short': [6343, 6343, 6349, 6349, 6344, 6348],
  '433-afterShort': [6345, 6348],
  434: [6308, 6316],
  435: [6305, 6307],
  436: [6317, 6320],
  439: [6207, 6209],
  440: [6210, 6212],
  441: [6213, 6216],
  '441-again': [6217, 6219],
  448: [6221, 6225],
  '448-again': [6226, 6227],
  449: [6228, 6251],
  '449-again': [6252, 6255],
  460: [7343, 7345],
  466: [7520, 7521],
  467: [7522, 7526],
  474: [38592, 38597],
  475: [38304, 38309],
  476: [38556, 38561],
  477: [38616, 38621],
  480: [6424, 6428],
  481: [6429, 6454],
  '481-again': [6455, 6457],
  '481-morning': [6458, 6462],
  482: [6463, 6476],
  484: [6463, 6476],
  485: [6463, 6476],
  486: [6477, 6494],
  487: [6477, 6494],
  488: [6505, 6509],
  489: [6495, 6500],
  '489-again': [6501, 6504],
  490: [6510, 6514],
  491: [6515, 6518],
  492: [6961, 6968],
  515: [7238, 7241],
  '515-again': [7242, 7244],
  535: [6589, 6596],
  '535-sell': [6589, 6596],
  '535-again': [6595, 6596],
  536: [7482, 7484, 7485, 7491],
  '536-refuse': [7482, 7484, 7477, 7481],
  537: [7497, 7501],
  '537-afterLoan': [7502, 7506],
  539: [6605, 6611],
  '539-again': [6610, 6611],
  540: [7445, 7452, 7453, 7465],
  '540-refuse': [7445, 7452, 7469, 7475],
  '540-short': [7445, 7454, 7477, 7481],
  '540-afterHelp': [7462, 7465],
  '540-afterRefuse': [7466, 7468],
  542: [6597, 6604],
  '542-again': [6603, 6604],
}
function intervals({ owner, variant }) {
  const key = variant === 'call' ? String(owner) : `${owner}-${variant}`
  assert(Object.hasOwn(paths, key), `Unknown visit ${key}`)
  return paths[key]
}

export function cityCommands(turn) {
  const ips = intervals(turn)
  const sequence = []
  for (let i = 0; i < ips.length; i += 2)
    for (let ip = ips[i]; ip <= ips[i + 1]; ip++) sequence.push(ip)
  return sequence
}

export function cityPages(commands, turn) {
  const ips = intervals(turn)
  const { scene } = turn
  const windows = []
  for (let i = 0; i < ips.length; i += 2)
    windows.push({ scene, first: ips[i], last: ips[i + 1], initialSlot: 'top' })
  return sourceDialogueGroups(commands, windows)
}
