/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {garden} from "../Moderation.ts"
import {submit, groupAction} from "../Dialog.ts"

test("DeleteGroupDialog: requests deletion by slug", async (t) => {
    await garden()
    const page = await groupAction(t, "Delete", "bob")
    const reason = "Duplicate collection"
    await page.locator(".dialog-input-taller").fill(reason)
    await submit(page, "POST", "group/delete/request", {slug: "garden", reason}, "Submit Request")
    const admin = await client("diana")
    assert.equal((await admin.get("group/delete/request/list"))[0].slug, "garden")
})