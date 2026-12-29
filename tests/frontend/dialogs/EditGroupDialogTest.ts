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

test("EditGroupDialog: renames a group using the original slug", async (t) => {
    const postID = await garden()
    const page = await groupAction(t, "Edit")
    const name = "Summer flowers"
    const description = "Blooming roses"
    await page.locator(".dialog-input-taller").fill(name)
    await page.locator(".dialog-textarea").fill(description)
    await submit(page, "PUT", "group/edit", {slug: "garden", name, description}, "Edit")
    const admin = await client("diana")
    const group = await admin.get("group?name=summer-flowers")
    assert.equal(group.description, description)
    assert.equal(group.posts[0].postID, postID)
})

test("EditGroupDialog: queues a rename for review", async (t) => {
    await garden()
    const page = await groupAction(t, "Edit", "bob")
    const name = "Summer flowers"
    const description = "Blooming roses"
    const reason = "More specific title"
    await page.locator(".dialog-input-taller").first().fill(name)
    await page.locator(".dialog-textarea").fill(description)
    await page.locator(".dialog-input-taller").last().fill(reason)
    await submit(page, "POST", "group/edit/request", {slug: "garden", name, description, reason}, "Submit Request")
    const admin = await client("diana")
    assert.equal((await admin.get("group/edit/request/list"))[0].reason, reason)
    assert.equal((await admin.get("group?name=garden")).name, "Garden")
})