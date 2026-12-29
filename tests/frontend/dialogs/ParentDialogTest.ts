/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("ParentDialog: assigns a parent by ID", async (t) => {
    const {admin, postID} = await publish(t)
    const parentID = await post()
    const page = await postAction(t, admin, postID, "Add to Parent")
    await page.locator(".dialog-input-taller").fill(parentID)
    await submit(page, "PUT", "post/quickedit", {postID, parentID, type: "image", rating: "cute", style: "2d"}, "Parent")
    assert.equal((await admin.get("post?postID=" + postID)).parentID, parentID)
})

test("ParentDialog: queues the proposed parent for review", async (t) => {
    const {admin, postID} = await publish(t)
    const parentID = await post()
    const previous = await post()
    await admin.put("post/quickedit", {postID, parentID: previous})
    const page = await postAction(t, await client("bob"), postID, "Add to Parent")
    const reason = "Alternate version"
    await page.locator(".dialog-input-taller").first().fill(parentID)
    await page.locator(".dialog-input-taller").last().fill(reason)
    await submit(page, "PUT", "post/quickedit/unverified", {postID, parentID, reason, type: "image",
        rating: "cute", style: "2d"}, "Submit Request")
    const [pending] = await admin.get("post-edits/list/unverified")
    assert.equal(pending.originalID, postID)
    assert.equal(pending.parentID, parentID)
    assert.equal((await admin.get("post?postID=" + postID)).parentID, previous)
    await admin.post("post/approve", {postID: pending.postID})
    assert.equal((await admin.get("post?postID=" + postID)).parentID, parentID)
    assert.equal((await admin.get("post/parent?postID=" + postID)).parentID, parentID)
    assert.deepEqual(await admin.get("post/children?postID=" + previous), [])
})