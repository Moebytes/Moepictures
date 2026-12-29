/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("Comment: quotes the author and comment ID", async (t) => {
    const {admin, postID} = await publish(t)
    const alice = await client("alice")
    await alice.post("comment/create", {postID, comment: "Lovely garden"})
    const path = "post/comments?postID=" + postID
    const [{commentID}] = await admin.get(path)
    const page = await open(t, admin, "/post/" + postID + "/garden")
    await page.locator(".comment-options-text").filter({hasText: "Quote"}).click()
    const input = page.locator(".comments textarea")
    await input.press("ControlOrMeta+End")
    await input.press("Enter")
    await input.press("Enter")
    await input.pressSequentially("Thank you!")
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/comment/create"),
        page.locator(".comments .textbox-button").click()
    ])
    assert.equal(response.status(), 200)
    const data = response.request().postDataJSON()
    assert.equal(data.postID, postID)
    assert.ok(data.comment.includes(`>>>[${commentID}] Alice said:`))
    assert.ok(data.comment.includes("> Lovely garden"))
    assert.ok(data.comment.endsWith("Thank you!"))
    assert.equal((await admin.get(path)).find((row) => row.username === "diana")?.comment, data.comment)
})