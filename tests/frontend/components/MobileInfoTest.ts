/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {queue} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("MobileInfo: approves the viewed submission", async (t) => {
    const {alice, postID} = await queue(t)
    const page = await open(t, await client("diana"), "/unverified/post/" + postID, "post/unverified", undefined, 390)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/post/approve"),
        page.locator(".mobile-option-tag-green").filter({hasText: "Approve"}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {postID})
    assert.deepEqual(await alice.get("post/pending"), [])
})