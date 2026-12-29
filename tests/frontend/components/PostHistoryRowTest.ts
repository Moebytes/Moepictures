/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, one, services} from "../../Helpers.ts"
import {png, upload} from "../../Uploads.ts"
import {deleteRevision} from "../History.ts"
import {open, revert} from "../Browser.ts"
import sharp from "sharp"

test("PostHistoryRow: uses quick edit for title changes", async (t) => {
    const admin = await client("diana")
    const postID = await post()
    await services.files.uploadFile(`image/${postID}-1-flower.png`, png, false)
    await admin.put("post/quickedit", {postID, source: {title: "Summer"}})
    const page = await open(t, admin, `/post/history/${postID}/summer`)
    const payload = await revert(page, "post/quickedit")
    assert.equal(payload.postID, postID)
    assert.equal(payload.source.title, "Spring")
    assert.equal((await admin.get("post?postID=" + postID)).title, "Spring")
})

test("PostHistoryRow: keeps the JPEG upscale separate", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const body = await upload(admin)
    const jpeg = await sharp(png).resize(96, 64).jpeg().toBuffer()
    body.upscaledChunks = (await upload(admin, jpeg, "jpg")).imageChunks
    await admin.post("post/upload", body)
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const replacement = await sharp(png).negate().png().toBuffer()
    await admin.put("post/edit", {...await upload(admin, replacement), postID, source: {title: "Summer"}})
    const page = await open(t, admin, `/post/history/${postID}/summer`)
    const payload = await revert(page, "post/edit")
    assert.equal(payload.imageChunks[0].ext, "png")
    assert.equal(payload.upscaledChunks[0].ext, "jpg")
    const live = await admin.get("post?postID=" + postID)
    assert.equal(live.hasUpscaled, true)
    const [image] = live.images
    const url = `/image/${postID}-1-${image.upscaledFilename}?upscaled=true&hash=${image.pixelHash}`
    assert.deepEqual((await admin.get(url)).bytes, jpeg)
})

test("PostHistoryRow: deletes only the older revision", async (t) => {
    const admin = await client("diana")
    const postID = await post()
    await services.files.uploadFile(`image/${postID}-1-flower.png`, png, false)
    await admin.put("post/quickedit", {postID, source: {title: "Summer"}})
    const page = await open(t, admin, `/post/history/${postID}/summer`)
    await deleteRevision(page, admin, "post", {postID})
})