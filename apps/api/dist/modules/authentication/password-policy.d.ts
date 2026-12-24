/** Length/complexity is validated by the shared zod schema; this adds contextual & common-password checks. */
export declare function passwordProblems(pw: string, email: string): string | null;
