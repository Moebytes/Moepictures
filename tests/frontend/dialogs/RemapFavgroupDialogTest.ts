/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {submit, favgroupAction} from "../Dialog.ts"

test("RemapFavgroupDialog: replaces favorites in input order", async (t) => {
    const {owner, page} = await favgroupAction(t, "Remap")
    const postIDs = [await post(), await post()].reverse()
    await page.locator(".dialog-textarea").fill(postIDs.join("\n"))
    await submit(page, "PUT", "favgroup/remap", {name: "Garden", postIDs}, "Remap")
    const group = await owner.get("favgroup?username=claire&name=garden")
    assert.deepEqual(group.posts.map((p) => p.postID), postIDs)
})