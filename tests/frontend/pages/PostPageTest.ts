/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish, second, checkPages} from "../../backend/Media.ts"
import {png, upload} from "../../Uploads.ts"
import {open} from "../Browser.ts"
import {revertPreview} from "../History.ts"

test("PostPage: restores the previewed image and title", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.put("post/edit", {...await upload(admin, second), postID, source: {title: "Summer"}})
    const [, original] = await admin.get("post/history?postID=" + postID)
    const page = await open(t, admin, `/post/${postID}/summer?history=${original.historyID}`, "post/history")
    const body = await revertPreview(page, "post/edit")
    assert.equal(body.postID, postID)
    assert.equal(body.source.title, "Garden")
    assert.equal(body.imageChunks.length, 1)
    assert.equal((await admin.get("post?postID=" + postID)).title, "Garden")
    await checkPages(admin, postID, [png])
})