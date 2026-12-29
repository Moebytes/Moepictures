/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, base, one, services} from "../../Helpers.ts"
import {upload} from "../../Uploads.ts"
import {open} from "../Browser.ts"

test("Comments: submits the comment and refreshes", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const alice = await client("alice")
    const admin = await client("diana")
    await admin.post("post/upload", await upload(admin))
    const {postID, slug} = await one("SELECT \"postID\", slug FROM posts")
    const page = await open(t, alice, `/post/${postID}/${slug}`)
    const comment = "These pink flowers are beautiful."
    await page.locator(".comments textarea").fill(comment)
    const [created] = await Promise.all([
        page.waitForResponse(base + "/api/comment/create"), page.locator(".comments .textbox-button").click()
    ])
    assert.equal(created.status(), 200)
    assert.deepEqual(created.request().postDataJSON(), {postID, comment})
    await page.locator(".comments .comment").filter({hasText: comment}).waitFor()
    assert.equal((await alice.get("post/comments?postID=" + postID))[0].comment, comment)
})