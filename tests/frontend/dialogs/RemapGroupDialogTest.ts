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

test("RemapGroupDialog: replaces membership in input order", async (t) => {
    await garden()
    const postIDs = [await post(), await post()].reverse()
    const page = await groupAction(t, "Remap")
    await page.locator(".dialog-textarea").fill("  " + postIDs.join("\n") + " ")
    await submit(page, "PUT", "group/remap", {slug: "garden", postIDs}, "Remap")
    const admin = await client("diana")
    assert.deepEqual((await admin.get("group?name=garden")).posts.map((p) => p.postID), postIDs)
})