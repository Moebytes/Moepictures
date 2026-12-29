/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("EditCommentDialog: edits the selected comment", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.post("comment/create", {postID, comment: "Lovely garden"})
    const [{commentID}] = await admin.get("post/comments?postID=" + postID)
    const page = await open(t, admin, "/post/" + postID + "/garden")
    await page.locator(".comment-options-text").filter({hasText: "Edit"}).first().click()
    const comment = "Updated garden comment"
    await page.locator(".minitextbox-textarea").fill(comment)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/comment/edit"),
        page.getByRole("button", {name: "Edit", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {commentID, comment})
    assert.equal((await admin.get("comment?commentID=" + commentID)).comment, comment)
})