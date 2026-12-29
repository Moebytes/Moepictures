/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {queue} from "../../backend/Media.ts"
import {review} from "../Moderation.ts"

test("ModRejected: restores a rejected upload", async (t) => {
    const {alice, postID} = await queue(t)
    const admin = await client("diana")
    await admin.post("post/reject", {postID})
    const body = await review(t, admin, "rejected", "post/undelete/unverified", "Restore")
    assert.deepEqual(body, {postID})
    assert.equal((await alice.get("post/pending"))[0].postID, postID)
    assert.deepEqual(await alice.get("post/rejected"), [])
})