// The test runner is a prefix-only built-in. Keep its runtime access here.
export const {test, beforeEach, afterEach, after, mock} = process.getBuiltinModule("node:test")
export type Context = Parameters<NonNullable<Parameters<typeof test>[0]>>[0]