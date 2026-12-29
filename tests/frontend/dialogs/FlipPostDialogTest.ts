/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("FlipPostDialog: exchanges parent and child", async (t) => {
    const {admin, postID} = await publish(t, true)
    await admin.post("post/split", {postID, order: 2})
    const [child] = await admin.get("post/children?postID=" + postID)
    const page = await postAction(t, admin, child.postID, "Flip Parent")
    await submit(page, "POST", "post/flip", {postID: child.postID}, "Flip")
    assert.equal((await admin.get("post?postID=" + postID)).parentID, child.postID)
    assert.equal((await admin.get("post?postID=" + child.postID)).parentID, null)
})