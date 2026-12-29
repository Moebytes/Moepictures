/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("DeletePostDialog: moves the post to the bin", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Delete")
    await submit(page, "DELETE", "post/delete", {postID})
    assert.equal((await admin.get("post?postID=" + postID)).deleted, true)
})

test("DeletePostDialog: requests removal without deleting", async (t) => {
    const {admin, postID} = await publish(t)
    const bob = await client("bob")
    const page = await postAction(t, bob, postID, "Delete")
    const reason = "Duplicate upload"
    await page.locator(".dialog-input").fill(reason)
    await submit(page, "POST", "post/delete/request", {postID, reason}, "Submit Request")
    assert.equal((await admin.get("post/delete/request/list"))[0].postID, postID)
    assert.equal((await bob.get("post?postID=" + postID)).postID, postID)
})