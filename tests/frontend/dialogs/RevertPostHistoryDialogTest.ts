/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, one, services} from "../../Helpers.ts"
import {png, upload} from "../../Uploads.ts"
import {open, revert} from "../Browser.ts"
import sharp from "sharp"

test("RevertPostHistoryDialog: restores archived image bytes", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    await admin.post("post/upload", await upload(admin))
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const replacement = await sharp(png).negate().png().toBuffer()
    await admin.put("post/edit", {...await upload(admin, replacement), postID, source: {title: "Summer"}})
    const page = await open(t, admin, `/post/history/${postID}/summer`)
    const payload = await revert(page, "post/edit")
    assert.equal(payload.postID, postID)
    assert.equal(payload.imageChunks.length, 1)
    assert.equal(payload.upscaledChunks.length, 0)
    const live = await admin.get("post?postID=" + postID)
    assert.equal(live.title, "Garden")
    assert.equal(live.hasUpscaled, false)
    const [image] = live.images
    assert.deepEqual((await admin.get(`/image/${postID}-1-${image.filename}?hash=${image.pixelHash}`)).bytes, png)
})