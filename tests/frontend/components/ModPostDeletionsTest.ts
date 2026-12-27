import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {proposal} from "../Moderation.ts"

test("ModPostDeletions: moves the requested post to the bin", async t => {
    const data = {postID: await post()}
    const admin = await proposal(t, "post-deletions", "post/delete", data, data)
    assert.equal((await admin.get("post/deleted"))[0].postID, data.postID)
})