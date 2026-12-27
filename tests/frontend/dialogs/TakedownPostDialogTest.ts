import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("TakedownPostDialog: hides the selected post", async t => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Takedown")
    await submit(page, "POST", "post/takedown", {postID})
    assert.equal((await admin.get("post?postID=" + postID)).hidden, true)
})