/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {submit, tagAction} from "../Dialog.ts"

test("AliasTagDialog: merges the source into the target", async (t) => {
    const admin = await client("diana")
    const postID = await post(["rose"])
    await post(["flower"])
    const page = await tagAction(t, admin, "Alias")
    await page.locator(".dialog-input-taller").fill("flower")
    await submit(page, "POST", "tag/aliasto", {tag: "rose", aliasTo: "flower"}, "Alias")
    assert.deepEqual((await admin.get("post?postID=" + postID)).tags, ["flower"])
})

test("AliasTagDialog: submits an alias for review", async (t) => {
    await post(["rose", "flower"])
    const page = await tagAction(t, await client("alice"), "Alias")
    const reason = "Duplicate spelling"
    await page.locator(".dialog-input-taller").first().fill("flower")
    await page.locator(".dialog-input-taller").last().fill(reason)
    await submit(page, "POST", "tag/aliasto/request", {tag: "rose", aliasTo: "flower", reason}, "Submit")
    const admin = await client("diana")
    assert.equal((await admin.get("tag/aliasto/request/list"))[0].aliasTo, "flower")
    assert.equal((await admin.get("tag?tag=rose")).tag, "rose")
})