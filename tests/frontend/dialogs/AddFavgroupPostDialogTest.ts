/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {submit, favgroupAction} from "../Dialog.ts"

test("AddFavgroupPostDialog: appends IDs in the supplied order", async (t) => {
    const {owner, page, postID} = await favgroupAction(t, "Add")
    const postIDs = [await post(), await post()].reverse()
    await page.locator(".dialog-input-taller").fill(postIDs.join("  "))
    await submit(page, "POST", "favgroup/update", {name: "garden", postIDs, isPrivate: false}, "Add")
    const group = await owner.get("favgroup?username=claire&name=garden")
    assert.deepEqual(group.posts.map((p) => p.postID), [postID, ...postIDs])
})