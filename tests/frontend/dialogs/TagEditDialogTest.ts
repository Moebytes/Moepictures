/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submitData, postAction} from "../Dialog.ts"

test("TagEditDialog: separates tag groups and character tags", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Tag Edit")
    await page.locator(".dialog-input.character-tag-color").fill("flora")
    await page.locator(".dialog-input.series-tag-color").fill("spring")
    await page.locator(".dialog-input.meta-tag-color").fill("translated")
    await page.locator(".dialog-textarea").fill("Plants{garden rose}")
    await page.locator(".dialog-input").last().fill("Group related plants")
    const body = await submitData(page, "PUT", "post/quickedit", "Edit")
    assert.equal(body.postID, postID)
    assert.deepEqual(body.characters, ["flora"])
    assert.deepEqual(body.series, ["spring"])
    assert.deepEqual(body.tags, ["garden", "rose", "translated"])
    assert.deepEqual(body.tagGroups, [{name: "Plants", tags: ["garden", "rose"]}])
    const updated = await admin.get("post?postID=" + postID)
    assert.deepEqual(updated.tagGroups, [{postID, name: "Plants", tags: ["garden", "rose"]}])
    assert.ok(updated.tags.includes("flora"))
})