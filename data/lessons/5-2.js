// Level 5-2: Solve Two-Step Equations.
// Everything a teacher might want to reword lives in this file: the stories,
// the instructions, the questions and the class discussion prompt.
// `beat` is the section: 0 Explore, 1 Name it, 2 Use it, 3 Boss.
// `gen` names a problem generator in js/generator.js; `key` makes several
// screens share one generated problem.

import { parts } from '../../js/equation.js';
import { rnd } from '../../js/generator.js';

export const lesson = {
  id: '5-2',
  title: 'Solve Two-Step Equations',

  stories: {
    names: ['Tia', 'Kai', 'Rosa', 'Malik', 'Jun', 'Amara', 'Diego', 'Noor', 'Eli', 'Priya'],
    // {p} items at x dollars each, plus one extra costing {q}; total {r}.
    buy: [
      { item: 'sketchbook', items: 'sketchbooks', extra: 'pencil set', text: '{who} buys {p} {items} and one ${q} {extra}. The total is ${r}. Each {item} costs <i>x</i> dollars.' },
      { item: 'plant', items: 'plants', extra: 'bag of soil', text: '{who} buys {p} {items} and one ${q} {extra} for a garden. The total is ${r}. Each {item} costs <i>x</i> dollars.' },
      { item: 'ticket', items: 'tickets', extra: 'parking pass', text: '{who} pays for {p} skating {items} and one ${q} {extra}. The total is ${r}. Each {item} costs <i>x</i> dollars.' },
      { item: 'jar of paint', items: 'jars of paint', extra: 'brush', text: '{who} buys {p} {items} and one ${q} {extra}. The total is ${r}. Each {item} costs <i>x</i> dollars.' },
    ],
    // Start with {q}, use {p} each time, {r} left after x times.
    usedUp: [
      { text: 'A roll holds {q} feet of ribbon. Each bow uses {p} feet. After making <i>x</i> bows, {r} feet are left.' },
      { text: 'A jug holds {q} cups of juice. Each glass takes {p} cups. After pouring <i>x</i> glasses, {r} cups are left.' },
      { text: 'A board is {q} feet long. Each shelf needs {p} feet. After cutting <i>x</i> shelves, {r} feet are left.' },
    ],
    // A one-time fee of {fee} plus {rate} per visit; {total} paid for x visits.
    rate: [
      {
        text: 'A climbing gym charges a ${fee} sign-up fee plus ${rate} for each visit. {who} has paid ${total} so far. Let <i>x</i> be the number of visits.',
        right: 'Each visit adds the rate, and the fee is added once.',
        swapped: 'That says each visit costs ${fee} and the one-time amount is ${rate}. The fee and the rate are switched.',
        grouped: 'That charges the rate on the fee too, as if the fee were ${fee} more visits. The fee is only paid once.',
      },
      {
        text: 'A bike shop charges ${fee} to rent a helmet plus ${rate} for each hour of riding. {who} paid ${total}. Let <i>x</i> be the number of hours.',
        right: 'Each hour adds the rate, and the helmet is paid for once.',
        swapped: 'That says each hour costs ${fee} and the helmet costs ${rate}. The two amounts are switched.',
        grouped: 'That multiplies the helmet cost by the hourly rate as well. The helmet is only paid for once.',
      },
    ],
  },

  steps: [
    // ---------- 1. Explore ----------
    // `drive` says which form the student may act on: 'bar', 'strip' (the
    // build and undo rows) or 'eq' (the move buttons). The others follow along.
    {
      beat: 0, type: 'solve', gen: 'barStory', par: false, drive: ['bar'],
      prompt: 'Start with the bar diagram. The top bar is the whole total. The bottom bar shows how that total was built. Drag the money piece off the bottom bar (or tap it), and tap an <i>x</i> box to cut the bar into equal parts. Whatever you do to the bottom bar happens to the top bar too. Find <i>x</i>, then watch the same move play out on the equation and on the build and undo rows.',
    },
    {
      beat: 0, type: 'solve', gen: 'barStory', drive: ['strip'],
      prompt: 'Now work on the build and undo rows. The top row shows how the total was built from <i>x</i>, one step at a time. Work backwards from the total: tap a backwards arrow and choose what undoes that step. Any choice plays out. If it doesn\'t help, Undo it.',
    },
    {
      beat: 0, type: 'solve', gen: 'barStory', drive: ['eq'],
      prompt: 'This time work on the equation itself: pick an operation and a number, then Apply. Every move is done to both sides. Try any move you like, because nothing breaks. If a move doesn\'t help, Undo it.',
    },
    {
      beat: 0, type: 'solve', gen: 'barStory', typed: true, driveSeq: [['bar'], ['strip']],
      prompt: 'Connect the three. Make your first move on the bar diagram and your second move on the build and undo rows. After each move, you write the new equation line yourself.',
    },
    {
      beat: 0, type: 'solve', gen: 'oneSide', sideToggle: true, oneSideFirst: true, drive: ['eq'],
      prompt: (p) => `${p.who} wants the ${p.eq.left.b.n} gone, so ${p.who} subtracts ${p.eq.left.b.n} from the left side only. Do exactly what ${p.who} did and watch the bars and the hidden-value line. Then fix it and solve the equation.`,
    },
    {
      beat: 0, type: 'solve', gen: 'usedUp',
      prompt: 'Your choice now: use the build and undo rows, the equation, or both. Here an amount is being used up, so the simple bar picture doesn\'t fit, but the build row still shows what was done to <i>x</i>, step by step.',
    },

    // ---------- 2. Name it ----------
    {
      beat: 1, type: 'info',
      html: `<h2>What you just found</h2>
        <ol class="ideas">
          <li><strong>Do the same thing to both sides and the equation stays true.</strong> These are the properties of equality. Change only one side and the two sides stop matching.</li>
          <li><strong>To get the variable alone, undo what was done to it, in reverse order.</strong> Each operation is undone by its inverse operation: adding by subtracting, multiplying by dividing.</li>
          <li><strong>Any legal move keeps the same solution.</strong> Some moves make the next step easier and some make it harder. Choosing well is part of solving.</li>
        </ol>
        <p class="book">In your book: enVision Lesson 5-2, Key Concept, page 272.</p>`,
    },
    {
      beat: 1, type: 'mcq',
      prompt: 'Look at <span class="math"><span class="frac"><span class="num"><i>x</i></span><span class="den">4</span></span> + 2 = 18</span>. First <i>x</i> was divided by 4, then 2 was added. Which pair of moves gets <i>x</i> alone?',
      options: [
        { text: 'Subtract 2 from both sides, then multiply both sides by 4.', ok: true, why: 'Subtracting 2 gives x/4 = 16, and multiplying by 4 gives x = 64.' },
        { text: 'Multiply both sides by 4, then subtract 2 from both sides.', why: 'Multiplying by 4 first also multiplies the 2, giving x + 8 = 72. Subtracting 2 then leaves x + 6 = 70, so x is not alone yet.' },
        { text: 'Subtract 2 from both sides, then divide both sides by 4.', why: 'x was divided by 4. Dividing again makes x/16. Undo a division with a multiplication.' },
        { text: 'Add 2 to both sides, then multiply both sides by 4.', why: 'The 2 was added. Adding 2 more gives x/4 + 4 = 20. Undo an addition with a subtraction.' },
      ],
    },
    {
      beat: 1, type: 'mcq',
      prompt: 'Why does subtracting 5 from both sides of <span class="math">4<i>x</i> + 5 = 33</span> give an equation with the same solution?',
      options: [
        { text: 'The two sides were equal, and the same amount was taken from each, so they are still equal.', ok: true, why: 'That is the Subtraction Property of Equality.' },
        { text: 'Subtracting always makes an equation simpler.', why: 'Subtracting 2 from both sides would also keep it true, but it would not make it simpler. Being true and being simpler are different things.' },
        { text: 'The 5 is on the left side, so it has to move to the right side.', why: 'Nothing moves across. The same amount is taken away from each side.' },
      ],
    },

    // ---------- 3. Use it ----------
    {
      beat: 2, type: 'solve', gen: 'intNegative', typed: true,
      prompt: 'From now on you can work on any of the three forms, and you work out the result of each move: make the move, then type the new number. This one has negative numbers. The moves work the same way.',
    },
    {
      beat: 2, type: 'solve', gen: 'divForm', typed: true,
      prompt: 'Here <i>x</i> was divided. Read the build row to see what was done to <i>x</i>, and in what order.',
    },
    {
      beat: 2, type: 'solve', gen: 'twoRoutes', key: 'routes', fresh: true, typed: true, storeAs: 'routeA',
      firstMove: (p) => ({ op: 'sub', k: parts(p.eq).vs.b }),
      prompt: 'Solve this equation two ways. Route 1: start by subtracting.',
    },
    {
      beat: 2, type: 'solve', gen: 'twoRoutes', key: 'routes', typed: true, referenceFrom: 'routeA', showBar: false,
      firstMove: (p) => ({ op: 'div', k: parts(p.eq).vs.a }),
      prompt: 'Route 2: same equation, but start by dividing. Compare the answer with your first route.',
    },
    {
      beat: 2, type: 'mcq',
      prompt: 'Both routes gave the same solution. Now look at <span class="math">3<i>x</i> + 5 = 26</span>. Which first move is the better choice here?',
      options: [
        { text: 'Subtract 5 first. That leaves 3x = 21, all whole numbers.', ok: true, why: 'Dividing first is still legal, but it gives x + 5/3 = 26/3, which is much harder to work with.' },
        { text: 'Divide by 3 first. You must always divide before you subtract.', why: 'There is no such rule. Dividing first here gives x + 5/3 = 26/3, which is legal but harder.' },
        { text: 'Neither works. This equation has no whole-number solution.', why: 'It does: subtracting 5 gives 3x = 21, so x = 7.' },
      ],
    },
    {
      beat: 2, type: 'build',
      target: () => -rnd(2, 6),
      prompt: (v) => `Now work backwards. Make your own two-step equation whose solution is <i>x</i> = ${v.target}. Fill in the three boxes.`,
    },
    {
      beat: 2, type: 'mcq', gen: 'rateStory', key: 'rate', fresh: true,
      prompt: 'Which equation matches this situation?',
    },
    {
      beat: 2, type: 'solve', gen: 'rateStory', key: 'rate', typed: true,
      prompt: 'Solve the equation you chose. The numbers are decimals, but they work out without a calculator.',
    },

    // ---------- 4. Boss ----------
    { beat: 3, type: 'check', gen: 'mistake', key: 'mistake', fresh: true },
    { beat: 3, type: 'locate', gen: 'mistake', key: 'mistake' },
    {
      beat: 3, type: 'mcq', gen: 'mistake', key: 'mistake', showStory: false,
      prompt: 'What went wrong in that line?',
    },
    {
      beat: 3, type: 'solve', gen: 'mistake', key: 'mistake', typed: true, drive: ['eq'], showBar: false, showStrip: false,
      prompt: 'Now solve the same equation correctly. In the Boss you have only the equation, the way you would on paper.',
    },
    {
      beat: 3, type: 'solve', gen: 'transfer', typed: true, mastery: true, drive: ['eq'], showBar: false, showStrip: false,
      prompt: 'Last one, and it looks different from the others. Picture the build row in your head: what was done to <i>x</i>, and in what order? Then undo it. To pass, solve it in the fewest moves with every result right the first time.',
    },
  ],

  discussion: 'Kai says, "You always have to subtract before you divide." Use 4<i>x</i> + 8 = 28 to show whether Kai is right. Then explain why most people still choose to subtract first for 3<i>x</i> + 5 = 26.',
  book: 'enVision Lesson 5-2, pages 269–274. Practice problems start on page 273.',
};
