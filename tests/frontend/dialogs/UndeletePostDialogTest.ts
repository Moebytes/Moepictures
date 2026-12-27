import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("UndeletePostDialog: restores a deleted post", async t => {
    const {admin, postID} = await publish(t)
    await admin.delete("post/delete?postID=" + postID)
    const page = await postAction(t, admin, postID, "Undelete")
    await submit(page, "PUT", "post/undelete", {postID})
    assert.equal((await admin.get("post?postID=" + postID)).deleted, false)
})