/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {submit, tagAction} from "../Dialog.ts"

test("CategorizeTagDialog: changes the selected tag type", async (t) => {
    const admin = await client("diana")
    await post(["rose"])
    const page = await tagAction(t, admin, "Categorize")
    await page.locator(".dialog-checkbox").nth(1).click()
    await submit(page, "PUT", "tag/edit", {tag: "rose", type: "character"}, "Categorize")
    assert.equal((await admin.get("tag?tag=rose")).type, "character")
})