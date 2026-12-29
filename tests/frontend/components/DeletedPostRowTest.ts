/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, rows} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {confirmHistory} from "../History.ts"

test("DeletedPostRow: restores the selected post", async (t) => {
    const admin = await client("diana")
    const postID = await post()
    await admin.delete("post/delete?postID=" + postID)
    const page = await open(t, admin, "/history?type=delete")
    const request = await confirmHistory(page, "Undelete", "post/undelete")
    assert.deepEqual(request.postDataJSON(), {postID})
    assert.deepEqual(await admin.get("post/deleted"), [])
    assert.equal((await admin.get("post?postID=" + postID)).postID, postID)
})

test("DeletedPostRow: permanently deletes the selected post", async (t) => {
    const admin = await client("diana")
    const postID = await post()
    await admin.delete("post/delete?postID=" + postID)
    const page = await open(t, admin, "/history?type=delete")
    const request = await confirmHistory(page, "Delete", "post/delete", "Delete")
    assert.equal(new URL(request.url()).searchParams.get("postID"), postID)
    assert.deepEqual(await rows("SELECT * FROM posts WHERE \"postID\" = $1", postID), [])
})