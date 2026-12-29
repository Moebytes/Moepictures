/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {submitData, tagAction} from "../Dialog.ts"

test("EditTagDialog: saves aliases and the edit reason", async (t) => {
    const admin = await client("diana")
    await post(["rose"])
    const page = await tagAction(t, admin, "Edit")
    const description = "A flowering plant"
    const reason = "Add alternate names"
    await page.locator(".dialog-textarea-small").first().fill(description)
    await page.locator(".dialog-textarea-small").nth(1).fill("rosa  roses")
    await page.locator(".dialog-input-taller").last().fill(reason)
    const body = await submitData(page, "PUT", "tag/edit", "Edit")
    assert.equal(body.tag, "rose")
    assert.equal(body.description, description)
    assert.deepEqual(body.aliases, ["rosa", "roses"])
    assert.equal(body.reason, reason)
    assert.equal((await admin.get("tag?tag=rosa")).tag, "rose")
    assert.equal((await admin.get("tag/history?tag=rose"))[0].reason, reason)
})