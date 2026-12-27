import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("LockPostDialog: locks the selected post", async t => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Lock")
    await submit(page, "POST", "post/lock", {postID})
    assert.equal((await admin.get("post?postID=" + postID)).locked, true)
})