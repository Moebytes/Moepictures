/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("PrivatePostDialog: restricts the selected post", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Private")
    await submit(page, "POST", "post/private", {postID})
    assert.equal((await admin.get("post?postID=" + postID)).private, true)
})