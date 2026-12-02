import { describe, expect, it } from 'vitest';
import { dispatch, emptyBoard, type Element } from '../../src/domain/board';
import { localLesson, validateLesson } from '../../src/domain/lesson';
import { exampleIds, exampleLesson, examples, offlineLesson } from '../../src/domain/examples';
import { solveLinear, verifyStep } from '../../src/domain/math';

describe('subject lessons and visual aids', () => {
  it.each(exampleIds)('validates offline example %s', id => {
    const lesson = exampleLesson(id, 'en');
    expect(lesson && validateLesson(lesson)).toBe(true);
    expect(offlineLesson(examples[id].prompt, 'en', examples[id].subject)).toEqual(lesson);
  });

  it('keeps authored subject practice separate from exact equation checking', () => {
    const lesson = exampleLesson('loop', 'en');
    if (!lesson?.practice) throw new Error('Missing practice');
    expect(lesson.equation).toBeNull();
    expect(lesson.practice.choices[lesson.practice.answer]).toBe('6');
    expect(validateLesson({ ...lesson, practice: { ...lesson.practice, answer: 99 } })).toBe(false);
    expect(offlineLesson(examples.loop.prompt, 'en', 'english')).toBeNull();
  });

  it('rejects an invalid tutor diagram at the dispatcher boundary', () => {
    expect(dispatch(emptyBoard, { type: 'add', elements: [
      { id: 'diagram', owner: 'tutor', kind: 'diagram', diagram: { kind: 'contrast', title: 'Compare', labels: ['Only one option'] } },
    ] }, 'tutor')).toBe(emptyBoard);
  });
});

describe('mathematics', () => {
  it.each([
    ['3x + 5 = 14', '3x = 14 + 5', 'incorrect', 'sign'],
    ['3x + 5 = 14', '3x = 14 - 5', 'correct', 'equivalent'],
    ['3x = 9', 'x = 3', 'correct', 'equivalent'],
    ['0.1x = 0.3', 'x = 3', 'correct', 'equivalent'],
    ['2(x - 1) = 7', 'x = 9/2', 'correct', 'equivalent'],
    ['x = 1', 'x / (1 - 1) = 1', 'incorrect', 'division_by_zero'],
    ['x = 1', 'x² = 1', 'unsupported', 'unsupported_expression'],
    ['x = 1', 'x/x = 1', 'unsupported', 'unsupported_expression'],
    ['x = 1', 'globalThis.alert(1)', 'unsupported', 'unsupported_expression'],
    ['x = x', '2x = 2x', 'correct', 'equivalent'],
    ['x = 1', '0 = 0', 'incorrect', 'changed_solution'],
    ['4 + 3 = 7', '4 + 3 = 8', 'incorrect', 'arithmetic'],
    ['x = 2', '1/2x = 1', 'unsupported', 'unsupported_expression'],
  ])('checks %s → %s', (before, after, verdict, reason) => {
    expect(verifyStep(before, after)).toEqual({ verdict, reason });
  });

  it('uses exact rational results and validates lesson segments', () => {
    expect(solveLinear('3x = 2')).toBe('2/3');
    const lesson = localLesson('3x + 5 = 14', 'fr');
    expect(lesson && validateLesson(lesson)).toBe(true);
    if (!lesson) throw new Error('Missing fixture');
    expect(validateLesson({ ...lesson, segments: [{ equation: 'x = 4', explanation: 'Wrong' }] })).toBe(false);
  });
});

describe('board command dispatcher', () => {
  const element: Element = { id: '1', kind: 'text', text: 'Student note', position: { x: 10, y: 20 }, owner: 'student' };
  const command = { type: 'add', elements: [element] } as const;
  const add = { ...command, elements: [...command.elements] };
  const board = dispatch(emptyBoard, add, 'student');
  it('commits once and tracks the student revision', () => {
    expect(board.studentRevision).toBe(1);
    expect(dispatch(board, add, 'student')).toBe(board);
  });
  it('protects student work and rejects missing annotation targets atomically', () => {
    expect(dispatch(board, { type: 'erase', id: element.id }, 'tutor')).toBe(board);
    expect(dispatch(board, { type: 'clear' }, 'tutor')).toBe(board);
    expect(dispatch(board, { type: 'add', elements: [{ ...element, owner: 'tutor', id: '2' }, { id: '3', owner: 'tutor', kind: 'error', target: 'missing' }] }, 'tutor')).toBe(board);
  });
  it('rejects out-of-bounds board data before applying a transaction', () => {
    expect(dispatch(board, { type: 'add', elements: [
      { ...element, id: 'out-of-bounds', kind: 'equation', position: { x: -4, y: 80 } },
    ] }, 'student')).toBe(board);
  });
});
