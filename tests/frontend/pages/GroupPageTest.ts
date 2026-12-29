/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {garden} from "../Moderation.ts"
import {open} from "../Browser.ts"
import {revertPreview} from "../History.ts"

test("GroupPage: restores the previewed group name", async (t) => {
    const postID = await garden()
    const admin = await client("diana")
    await admin.put("group/edit", {slug: "garden", name: "Summer", description: "Renamed"})
    const [, original] = await admin.get("group/history?slug=summer")
    const page = await open(t, admin, "/group/summer?history=" + original.historyID, "group/history")
    const body = await revertPreview(page, "group/edit")
    assert.equal(body.slug, "summer")
    assert.equal(body.name, "Garden")
    assert.deepEqual((await admin.get("group?name=garden")).posts.map((p) => p.postID), [postID])
})