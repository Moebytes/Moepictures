/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("FavGroupDialog: adds the current post to a private collection", async (t) => {
    const {postID} = await publish(t)
    const owner = await client("claire")
    const page = await open(t, owner, "/post/" + postID + "/garden", "favorite")
    await page.getByText("Favgroup", {exact: true}).first().click()
    await page.locator(".dialog-input-taller").fill("Flowers")
    await page.locator(".dialog-checkbox").last().click()
    await submit(page, "POST", "favgroup/update", {name: "Flowers", postIDs: [postID], isPrivate: true}, "Add")
    assert.equal((await owner.get("favgroups?postID=" + postID))[0].private, true)
})