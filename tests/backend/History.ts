/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import type {Client} from "../Helpers.ts"

export const checkDeletion = async (admin: Client, editor: Client, path: string) => {
    const history: {historyID: string}[] = await admin.get(path)
    const remove = (id: string) => path.replace("?", "/delete?") + "&historyID=" + id
    await editor.delete(remove(history[1].historyID), 403)
    await admin.delete(remove(history[0].historyID), 400)
    await admin.delete(remove(history[1].historyID))
    const remaining: typeof history = await admin.get(path)
    assert.deepEqual(remaining.map((h) => h.historyID), history.filter((_, i) => i !== 1).map((h) => h.historyID))
}