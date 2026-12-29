/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {submit, favgroupAction} from "../Dialog.ts"

test("EditFavgroupDialog: renames and restricts a collection", async (t) => {
    const {owner, page, postID} = await favgroupAction(t, "Edit")
    await page.locator(".dialog-input-taller").fill("Flowers")
    await page.locator(".dialog-checkbox").last().click()
    await submit(page, "PUT", "favgroup/edit", {key: "Garden", name: "Flowers", isPrivate: true}, "Edit")
    const path = "favgroup?username=claire&name=flowers"
    assert.equal((await owner.get(path)).posts[0].postID, postID)
    const bob = await client("bob")
    await bob.get(path, 403)
})