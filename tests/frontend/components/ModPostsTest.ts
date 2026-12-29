/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test, type Context} from "../../Test.ts"
import {client, one} from "../../Helpers.ts"
import {queue} from "../../backend/Media.ts"
import {review} from "../Moderation.ts"

const reviewPost = async (t: Context, action: "Approve" | "Reject") => {
    const {alice, postID} = await queue(t)
    const body = await review(t, await client("diana"), "posts", "post/" + action.toLowerCase(), action)
    assert.deepEqual(body, {postID})
    assert.deepEqual(await alice.get("post/pending"), [])
    return {alice, postID}
}

test("ModPosts: publishes the approved upload", async (t) => {
    await reviewPost(t, "Approve")
    assert.deepEqual(await one("SELECT uploader, approver FROM posts"), {uploader: "alice", approver: "diana"})
})

test("ModPosts: returns a rejected upload to its owner", async (t) => {
    const {alice, postID} = await reviewPost(t, "Reject")
    assert.equal((await alice.get("post/rejected"))[0].postID, postID)
})