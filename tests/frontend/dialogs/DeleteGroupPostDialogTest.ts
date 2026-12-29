/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {garden} from "../Moderation.ts"
import {submit, groupAction} from "../Dialog.ts"

test("DeleteGroupPostDialog: requests removal of one member", async (t) => {
    const postID = await garden()
    const page = await groupAction(t, "Remove", "bob")
    await page.locator("img.group-thumbnail-img-outlined").click()
    const reason = "Unrelated illustration"
    await page.locator(".dialog-input-taller").fill(reason)
    await submit(page, "POST", "group/post/delete/request", {reason, removalItems: [{postID, slug: "garden"}]}, "Submit Request")
    const admin = await client("diana")
    assert.equal((await admin.get("group/delete/request/list"))[0].post.postID, postID)
})