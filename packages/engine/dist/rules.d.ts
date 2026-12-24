/**
 * Safe, data-driven rule evaluator (no eval, no code in config). Used for product eligibility,
 * conditional wizard questions, document requirements, fraud rules and routing.
 */
export type Op = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'exists' | 'contains' | 'between' | 'startsWith';
export type Condition = {
    all: Condition[];
} | {
    any: Condition[];
} | {
    not: Condition;
} | {
    fact: string;
    op: Op;
    value?: unknown;
};
export interface TraceEntry {
    fact: string;
    op: Op;
    expected: unknown;
    actual: unknown;
    passed: boolean;
}
export declare function getPath(facts: unknown, path: string): unknown;
export declare function evaluateWithTrace(cond: Condition, facts: unknown, trace?: TraceEntry[]): {
    passed: boolean;
    trace: TraceEntry[];
};
export declare function evaluate(cond: Condition | null | undefined, facts: unknown): boolean;
/** Runtime validation for conditions loaded from the database (untrusted shape). */
export declare function isCondition(x: unknown, depth?: number): x is Condition;
