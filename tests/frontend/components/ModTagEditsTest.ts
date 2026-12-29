/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {proposal} from "../Moderation.ts"

test("ModTagEdits: applies the requested description", async (t) => {
    await post()
    const data = {tag: "flower", description: "Edited", r18: false}
    const admin = await proposal(t, "tag-edits", "tag/edit", data, {tag: "flower"})
    assert.equal((await admin.get("tag?tag=flower")).description, "Edited")
})