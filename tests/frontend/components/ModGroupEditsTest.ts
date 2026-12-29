/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {garden, proposal} from "../Moderation.ts"

test("ModGroupEdits: renames the original group", async (t) => {
    await garden()
    const data = {slug: "garden", name: "Flowers", description: "Plants"}
    const admin = await proposal(t, "group-edits", "group/edit", data, {slug: "flowers"})
    assert.equal((await admin.get("group?name=flowers")).description, "Plants")
})