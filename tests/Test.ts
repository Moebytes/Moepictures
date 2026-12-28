/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

// The test runner is a prefix-only built-in. Keep its runtime access here.
export const {test, beforeEach, afterEach, after, mock} = process.getBuiltinModule("node:test")
export type Context = Parameters<NonNullable<Parameters<typeof test>[0]>>[0]