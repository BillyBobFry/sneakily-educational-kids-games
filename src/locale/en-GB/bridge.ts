import type { Op } from '../../games/bridge/level'

const sayOp = (op: Op): string => {
  if (op.kind === 'double') return 'double'
  if (op.look === 'skeletons' || op.look === 'boss') return `fight ${op.n} ${op.n === 1 ? 'skeleton' : 'skeletons'}`
  if (op.look === 'cage') return `rescue ${op.n}`
  return op.kind === 'add' ? `add ${op.n}` : `take away ${op.n}`
}

export const bridge = {
  title: 'Knight Bridge',
  about:
    'Your child leads an army of knights, picking the gate that makes it biggest. Ten knights join up to make a giant, so 23 looks like two giants and three knights. In a fight, each skeleton knocks out one knight.',
  colour: 'Change colour',
  skin: 'Change face',
  helmet: 'Change helmet',
  sword: 'Change sword',
  castleNeeds: (n: number) => `The castle needs ${n}`,
  won: 'You did it!',
  reward: { helmet: 'New helmet!', sword: 'New sword!' },
  missing: (n: number) => `${n} more needed!`,
  gate: { double: 'double' },
  say: {
    count: (n: number) => `${n}!`,
    giant: 'Ten! Giant!',
    lanes: (lanes: Op[][]) => `${lanes.map((lane) => lane.map(sayOp).join(', then ')).join('. Or, ')}?`,
    goal: (n: number) => `Get ${n} knights to break the castle!`,
    won: ['Hooray!', 'Smashing!', 'Castle crushed!', 'Brilliant!'],
    missing: (n: number) => `So close! ${n} more needed.`,
  },
}
