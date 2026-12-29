/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, base, one, services} from "../../Helpers.ts"
import {png} from "../../Uploads.ts"
import {open} from "../Browser.ts"
import sharp from "sharp"

test("UploadPage: publishes the file, title and tags", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const page = await open(t, admin, "/upload")
    const [similar] = await Promise.all([
        page.waitForResponse(base + "/api/search/similar"),
        page.locator("#file-upload").setInputFiles({name: "garden.png", mimeType: "image/png", buffer: png})
    ])
    assert.equal(similar.status(), 200)
    // Similarity search uses the canvas thumbnail. The published file must retain every original byte.
    const thumbnail = sharp(Buffer.from(similar.request().postDataJSON().bytes))
    const {width, height} = await thumbnail.metadata()
    assert.equal(width / height, 48 / 32)
    const sample = (image: ReturnType<typeof sharp>) => image.resize(1, 1).removeAlpha().raw().toBuffer()
    assert.deepEqual(await sample(thumbnail), await sample(sharp(png)))
    const title = page.locator(".upload-container-row").filter({hasText: /^Title:/}).locator("input")
    await title.fill("Spring garden")
    const tags = page.locator(".upload-textarea[contenteditable=\"true\"]").last()
    await tags.fill("garden flower rose tree grass")
    await tags.blur()
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/post/upload"),
        page.locator(".upload-button-submit-text").filter({hasText: /^Submit$/}).click()
    ])
    assert.equal(response.status(), 200, await response.text())
    const payload = response.request().postDataJSON()
    assert.equal(payload.source.title, "Spring garden")
    assert.equal(payload.imageChunks.length, 1)
    assert.equal(payload.imageChunks[0].bytes, undefined)
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const live = await admin.get("post?postID=" + postID)
    assert.equal(live.title, "Spring garden")
    for (const tag of ["garden", "flower", "rose", "tree", "grass"]) assert.ok(live.tags.includes(tag), tag)
    const [image] = live.images
    assert.deepEqual((await admin.get(`/image/${postID}-1-${image.filename}?hash=${image.pixelHash}`)).bytes, png)
})