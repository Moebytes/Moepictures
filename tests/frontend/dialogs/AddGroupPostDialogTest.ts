/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {garden} from "../Moderation.ts"
import {submit, groupAction} from "../Dialog.ts"

test("AddGroupPostDialog: appends multiple IDs in order", async (t) => {
    const first = await garden()
    const postIDs = [await post(), await post()]
    const page = await groupAction(t, "Add")
    await page.locator(".dialog-input-taller").fill(postIDs.join("   "))
    await submit(page, "POST", "group", {name: "garden", postIDs}, "Add")
    const admin = await client("diana")
    assert.deepEqual((await admin.get("group?name=garden")).posts.map((p) => p.postID), [first, ...postIDs])
})

test("AddGroupPostDialog: includes existing posts in a request", async (t) => {
    const first = await garden()
    const next = await post()
    const page = await groupAction(t, "Add", "bob")
    const reason = "Same illustration set"
    await page.locator(".dialog-input-taller").first().fill(next)
    await page.locator(".dialog-input-taller").last().fill(reason)
    await submit(page, "POST", "group/request", {name: "garden", postIDs: [first, next], reason}, "Submit Request")
    const admin = await client("diana")
    assert.deepEqual((await admin.get("group/request/list"))[0].postIDs, [first, next])
})