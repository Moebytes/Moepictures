/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("ImageSourceDialog: records links on the second image", async (t) => {
    const {admin, postID} = await publish(t, true)
    const {images} = await admin.get("post?postID=" + postID)
    const page = await open(t, admin, "/post/" + postID + "/garden?order=2", "favorite")
    await page.locator(".post-image-top-buttons > svg").first().dispatchEvent("click")
    const directLink = "https://example.org/art.png"
    const altSource = "https://example.org/art"
    const reason = "Second page source"
    await page.locator(".dialog-input").first().fill(directLink)
    await page.locator(".dialog-input").nth(1).fill(altSource)
    await page.locator(".dialog-input").last().fill(reason)
    await submit(page, "PUT", "image/source", {imageID: images[1].imageID, directLink, altSource, reason}, "Set")
    const [current, previous] = await admin.get("post/history?postID=" + postID)
    assert.deepEqual(current.imageLinks, {"2": directLink})
    assert.deepEqual(current.imageSources, {"2": altSource})
    assert.deepEqual(previous.imageLinks, {})
})

test("ImageSourceDialog: preserves other pages in a source request", async (t) => {
    const {admin, postID} = await publish(t, true)
    const {images} = await admin.get("post?postID=" + postID)
    const first = {altSource: "https://example.org/one", directLink: "https://example.org/one.png"}
    await admin.put("image/source", {imageID: images[0].imageID, ...first})
    const page = await open(t, await client("bob"), "/post/" + postID + "/garden?order=2", "favorite")
    await page.locator(".post-image-top-buttons > svg").first().dispatchEvent("click")
    const directLink = "https://example.org/two.png"
    const altSource = "https://example.org/two"
    const reason = "Second page source"
    await page.locator(".dialog-input").first().fill(directLink)
    await page.locator(".dialog-input").nth(1).fill(altSource)
    await page.locator(".dialog-input").last().fill(reason)
    await submit(page, "PUT", "post/quickedit/unverified", {postID, type: "image", rating: "cute", style: "2d", reason,
        imageSources: {"1": first.altSource, "2": altSource}, imageLinks: {"1": first.directLink, "2": directLink}}, "Submit Request")
    const [pending] = await admin.get("post-edits/list/unverified")
    assert.equal(pending.originalID, postID)
    const proposed = await admin.get("post/unverified?postID=" + pending.postID)
    assert.deepEqual(proposed.images.map((image) => image.directLink), [first.directLink, directLink])
    assert.deepEqual(proposed.images.map((image) => image.altSource), [first.altSource, altSource])
})