/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, one, services} from "../../Helpers.ts"
import {upload} from "../../Uploads.ts"
import {review} from "../Moderation.ts"

test("ModPostEdits: publishes the pending revision", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    await post()
    await admin.post("post/upload", await upload(admin))
    const {postID: originalID} = await one("SELECT \"postID\" FROM posts WHERE title = 'Garden'")
    const alice = await client("alice")
    const reason = "New title"
    await alice.put("post/edit/unverified", {...await upload(alice), postID: originalID, source: {title: "Summer"}, reason})
    const [{postID}] = await admin.get("post-edits/list/unverified")
    assert.notEqual(postID, originalID)
    const body = await review(t, admin, "post-edits", "post/approve")
    assert.deepEqual(body, {postID, reason})
    assert.equal((await admin.get("post?postID=" + originalID)).title, "Summer")
    assert.deepEqual(await admin.get("post-edits/list/unverified"), [])
})