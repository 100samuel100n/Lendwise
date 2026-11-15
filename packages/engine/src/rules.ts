/**
 * Safe, data-driven rule evaluator (no eval, no code in config). Used for product eligibility,
 * conditional wizard questions, document requirements, fraud rules and routing.
 */
export type Op = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'exists' | 'contains' | 'between' | 'startsWith';
export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { fact: string; op: Op; value?: unknown };

export interface TraceEntry {
  fact: string;
  op: Op;
  expected: unknown;
  actual: unknown;
  passed: boolean;
}

export function getPath(facts: unknown, path: string): unknown {
  let cur: any = facts;
  for (const part of path.split('.')) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    if (part === '__proto__' || part === 'constructor' || part === 'prototype') return undefined;
    cur = cur[part];
  }
  return cur;
}

function cmp(op: Op, actual: any, expected: any): boolean {
  switch (op) {
    case 'eq': return actual === expected;
    case 'ne': return actual !== expected;
    case 'gt': return actual !== undefined && actual !== null && actual > expected;
    case 'gte': return actual !== undefined && actual !== null && actual >= expected;
    case 'lt': return actual !== undefined && actual !== null && actual < expected;
    case 'lte': return actual !== undefined && actual !== null && actual <= expected;
    case 'in': return Array.isArray(expected) && expected.includes(actual);
    case 'nin': return Array.isArray(expected) && !expected.includes(actual);
    case 'exists': return expected === false ? actual === undefined || actual === null : actual !== undefined && actual !== null;
    case 'contains': return Array.isArray(actual) ? actual.includes(expected) : typeof actual === 'string' && typeof expected === 'string' && actual.includes(expected);
    case 'startsWith': return typeof actual === 'string' && typeof expected === 'string' && actual.startsWith(expected);
    case 'between': return Array.isArray(expected) && expected.length === 2 && actual >= expected[0] && actual <= expected[1];
    default: return false;
  }
}

export function evaluateWithTrace(cond: Condition, facts: unknown, trace: TraceEntry[] = []): { passed: boolean; trace: TraceEntry[] } {
  if ('all' in cond) {
    const passed = cond.all.map((c) => evaluateWithTrace(c, facts, trace).passed).every(Boolean);
    return { passed, trace };
  }
  if ('any' in cond) {
    const passed = cond.any.map((c) => evaluateWithTrace(c, facts, trace).passed).some(Boolean);
    return { passed, trace };
  }
  if ('not' in cond) return { passed: !evaluateWithTrace(cond.not, facts, trace).passed, trace };
  const actual = getPath(facts, cond.fact);
  const passed = cmp(cond.op, actual, cond.value);
  trace.push({ fact: cond.fact, op: cond.op, expected: cond.value, actual, passed });
  return { passed, trace };
}

export function evaluate(cond: Condition | null | undefined, facts: unknown): boolean {
  if (!cond) return true;
  return evaluateWithTrace(cond, facts).passed;
}

/** Runtime validation for conditions loaded from the database (untrusted shape). */
export function isCondition(x: unknown, depth = 0): x is Condition {
  if (depth > 8 || typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  if (Array.isArray(o.all)) return o.all.every((c) => isCondition(c, depth + 1));
  if (Array.isArray(o.any)) return o.any.every((c) => isCondition(c, depth + 1));
  if ('not' in o) return isCondition(o.not, depth + 1);
  return typeof o.fact === 'string' && typeof o.op === 'string' && ['eq','ne','gt','gte','lt','lte','in','nin','exists','contains','between','startsWith'].includes(o.op);
}
