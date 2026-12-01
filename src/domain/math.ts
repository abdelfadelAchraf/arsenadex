type Fraction = readonly [bigint, bigint];
type Linear = { coefficient: Fraction; constant: Fraction };
const zero: Fraction = [0n, 1n];

function fraction(n: bigint, d: bigint): Fraction {
  if (d === 0n) throw new Error('division_by_zero');
  let a = n < 0n ? -n : n;
  let b = d < 0n ? -d : d;
  while (b) [a, b] = [b, a % b];
  return d < 0n ? [-n / a, -d / a] : [n / a, d / a];
}

const add = ([a, b]: Fraction, [c, d]: Fraction) => fraction(a * d + c * b, b * d);
const multiply = ([a, b]: Fraction, [c, d]: Fraction) => fraction(a * c, b * d);
const negate = ([a, b]: Fraction): Fraction => [-a, b];
const equal = ([a, b]: Fraction, [c, d]: Fraction) => a === c && b === d;
const scale = (value: Linear, factor: Fraction): Linear => ({
  coefficient: multiply(value.coefficient, factor), constant: multiply(value.constant, factor),
});
const combine = (a: Linear, b: Linear): Linear => ({
  coefficient: add(a.coefficient, b.coefficient), constant: add(a.constant, b.constant),
});

function parse(input: string): Linear {
  const normalized = input.toLowerCase().replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/');
  const tokens = normalized.match(/\d+(?:\.\d+)?|[x()+*/-]|[^\s]/g) ?? [];
  if (tokens.length > 100) throw new Error('unsupported');
  let position = 0;

  function factor(): Linear {
    const token = tokens[position++];
    if (token === '+') return factor();
    if (token === '-') return scale(factor(), [-1n, 1n]);
    if (token === '(') {
      const result = expression();
      if (tokens[position++] !== ')') throw new Error('unsupported');
      return result;
    }
    if (token === 'x') return { coefficient: [1n, 1n], constant: zero };
    if (!token || !/^\d+(?:\.\d+)?$/.test(token)) throw new Error('unsupported');
    const [whole, decimals = ''] = token.split('.');
    return { coefficient: zero, constant: fraction(BigInt(whole + decimals), 10n ** BigInt(decimals.length)) };
  }

  function term(): Linear {
    let result = factor();
    while (position < tokens.length) {
      const next = tokens[position];
      const implicit = (next === 'x' || next === '(') && /^(?:\d+(?:\.\d+)?|\))$/.test(tokens[position - 1] ?? '');
      if (next !== '*' && next !== '/' && !implicit) break;
      if (!implicit) position++;
      const right = factor();
      if (next === '/') {
        if (tokens[position] === 'x' || tokens[position] === '(') throw new Error('unsupported');
        if (!equal(right.coefficient, zero)) throw new Error('unsupported');
        result = scale(result, fraction(right.constant[1], right.constant[0]));
      } else if (equal(right.coefficient, zero)) {
        result = scale(result, right.constant);
      } else if (equal(result.coefficient, zero)) {
        result = scale(right, result.constant);
      } else {
        throw new Error('unsupported');
      }
    }
    return result;
  }

  function expression(): Linear {
    let result = term();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const sign = tokens[position++];
      const right = term();
      result = combine(result, sign === '-' ? scale(right, [-1n, 1n]) : right);
    }
    return result;
  }

  const result = expression();
  if (position !== tokens.length) throw new Error('unsupported');
  return result;
}

function equation(input: string) {
  if (input.length > 240) throw new Error('unsupported');
  const sides = input.split('=');
  if (sides.length !== 2) throw new Error('unsupported');
  const left = parse(sides[0]);
  const right = parse(sides[1]);
  return { left, right, difference: combine(left, scale(right, [-1n, 1n])) };
}

function solution(difference: Linear): Fraction | 'all' | 'none' {
  const { coefficient, constant } = difference;
  if (equal(coefficient, zero)) return equal(constant, zero) ? 'all' : 'none';
  return multiply(negate(constant), fraction(coefficient[1], coefficient[0]));
}

export type Verification = { verdict: 'correct' | 'incorrect' | 'unsupported'; reason: string };

export function verifyStep(before: string, after: string): Verification {
  try {
    const original = equation(before);
    const candidate = equation(after);
    const a = solution(original.difference);
    const b = solution(candidate.difference);
    if (b === 'none' && !/x/i.test(after)) {
      return { verdict: 'incorrect', reason: 'arithmetic' };
    }
    const matches = typeof a === 'string' || typeof b === 'string' ? a === b : equal(a, b);
    if (matches) return { verdict: 'correct', reason: 'equivalent' };
    const changeLeft = add(candidate.left.constant, negate(original.left.constant));
    const changeRight = add(candidate.right.constant, negate(original.right.constant));
    const signError = !equal(changeLeft, zero) && equal(changeLeft, negate(changeRight)) &&
      equal(candidate.left.coefficient, original.left.coefficient) &&
      equal(candidate.right.coefficient, original.right.coefficient);
    return { verdict: 'incorrect', reason: signError ? 'sign' : 'changed_solution' };
  } catch (error) {
    return error instanceof Error && error.message === 'division_by_zero'
      ? { verdict: 'incorrect', reason: 'division_by_zero' }
      : { verdict: 'unsupported', reason: 'unsupported_expression' };
  }
}

export function solveLinear(input: string) {
  try {
    if (!/x/i.test(input)) return null;
    const result = solution(equation(input).difference);
    return typeof result === 'string' ? null : result[1] === 1n ? `${result[0]}` : `${result[0]}/${result[1]}`;
  } catch {
    return null;
  }
}

export function isolateLinear(input: string) {
  try {
    const { difference: { coefficient, constant } } = equation(input);
    if (equal(coefficient, zero)) return null;
    const format = ([n, d]: Fraction) => d === 1n ? `${n}` : `${n}/${d}`;
    const left = equal(coefficient, [1n, 1n]) ? 'x' : coefficient[1] === 1n ? `${coefficient[0]}x` : `(${format(coefficient)}) * x`;
    return `${left} = ${format(negate(constant))}`;
  } catch { return null; }
}
