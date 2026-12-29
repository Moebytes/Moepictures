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

test("DeleteCommentDialog: deletes the selected comment", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.post("comment/create", {postID, comment: "Lovely garden"})
    const [{commentID}] = await admin.get("post/comments?postID=" + postID)
    const page = await open(t, admin, "/post/" + postID + "/garden")
    await page.locator(".comment-options-text").filter({hasText: "Delete"}).first().click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/comment/delete"),
        page.getByRole("button", {name: "Yes", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("commentID"), commentID)
    assert.deepEqual(await admin.get("post/comments?postID=" + postID), [])
})