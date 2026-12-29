/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {submit, postAction} from "../Dialog.ts"

test("GroupDialog: adds the current post to a named group", async (t) => {
    const {admin, postID} = await publish(t)
    const page = await postAction(t, admin, postID, "Add to Group")
    await page.locator(".dialog-input-taller").fill("Flowers")
    await submit(page, "POST", "group", {name: "Flowers", postIDs: [postID]}, "Add")
    assert.equal((await admin.get("group?name=flowers")).posts[0].postID, postID)
})