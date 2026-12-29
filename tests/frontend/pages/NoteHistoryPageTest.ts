/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {test} from "../../Test.ts"
import {searchUserHistory} from "../History.ts"

test("NoteHistoryPage: scopes the search to one user", async (t) => {
    await searchUserHistory(t, "note", ["postID", "order"])
})