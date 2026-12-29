/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {submitData, postAction} from "../Dialog.ts"

test("SourceEditDialog: submits numeric counts and source lists", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Source Edit")
    const fields = page.locator(".dialog-input-small")
    await fields.first().fill("Summer garden")
    await fields.nth(3).fill("4")
    await fields.last().fill("123")
    await page.locator(".dialog-input").nth(2).fill("summer,flowers")
    await page.locator(".dialog-input").nth(3).fill("ink,brush")
    const body = await submitData(page, "PUT", "post/quickedit", "Edit")
    assert.equal(body.postID, postID)
    assert.equal(body.source.bookmarks, 123)
    assert.equal(body.source.sourceImageCount, 4)
    assert.deepEqual(body.source.pixivTags, ["summer", "flowers"])
    assert.deepEqual(body.source.drawingTools, ["ink", "brush"])
    const [current, prior] = await admin.get("post/history?postID=" + postID)
    assert.equal(current.title, "Summer garden")
    assert.equal(prior.title, "Garden")
})

test("SourceEditDialog: sends proposed edits to moderation", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, await client("bob"), postID, "Source Edit")
    const reason = "Correct original title"
    await page.locator(".dialog-input-small").first().fill("Summer garden")
    await page.locator(".dialog-input").last().fill(reason)
    const body = await submitData(page, "PUT", "post/quickedit/unverified", "Submit Request")
    assert.equal(body.postID, postID)
    assert.equal(body.reason, reason)
    assert.equal(body.source.title, "Summer garden")
    const [pending] = await admin.get("post-edits/list/unverified")
    assert.equal(pending.originalID, postID)
    assert.equal(pending.title, "Summer garden")
    assert.equal((await admin.get("post?postID=" + postID)).title, "Garden")
})