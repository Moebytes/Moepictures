/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {postAction} from "../Dialog.ts"

test("AttachSourceDialog: syncs the source file and availability tag", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Attach Source File")
    await page.locator(".dialog button:enabled").filter({hasText: "Upload"}).waitFor()
    const buffer = Buffer.from("original drawing")
    const [upload, added] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith("/api/post/sourcefile") && r.request().method() === "POST"),
        page.waitForResponse((r) => r.url().endsWith("/api/post/quickedit")),
        page.locator(".dialog input[type=\"file\"]").setInputFiles({name: "art.psd", mimeType: "image/vnd.adobe.photoshop", buffer})
    ])
    assert.equal(upload.status(), 200)
    const {filekey} = await upload.json()
    assert.equal(added.status(), 200)
    assert.ok(added.request().postDataJSON().tags.includes("source-available"))
    const path = "post/sourcefile?postID=" + postID + "&filekey=" + filekey
    assert.deepEqual((await admin.get(path)).bytes, buffer)
    const [removed, edited] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/post/sourcefile?") && r.request().method() === "DELETE"),
        page.waitForResponse((r) => r.url().endsWith("/api/post/quickedit")),
        page.locator(".dialog-x-button").click()
    ])
    assert.equal(removed.status(), 200)
    assert.deepEqual(Object.fromEntries(new URL(removed.url()).searchParams), {postID, filekey})
    assert.equal(edited.status(), 200)
    const post = await admin.get("post?postID=" + postID)
    assert.ok(!post.tags.includes("source-available"))
    assert.ok(post.tags.includes("garden"))
    await admin.get(path, 404)
})