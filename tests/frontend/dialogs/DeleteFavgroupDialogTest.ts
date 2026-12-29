/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {submit, favgroupAction} from "../Dialog.ts"

test("DeleteFavgroupDialog: removes the collection and keeps the post", async (t) => {
    const {owner, page, postID} = await favgroupAction(t, "Delete")
    await submit(page, "DELETE", "favgroup/delete", {name: "Garden"})
    assert.deepEqual(await owner.get("favgroups?postID=" + postID), [])
    assert.equal((await owner.get("post?postID=" + postID)).postID, postID)
})