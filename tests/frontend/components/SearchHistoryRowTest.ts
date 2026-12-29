/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {confirmHistory} from "../History.ts"

test("SearchHistoryRow: deletes one view", async (t) => {
    const premium = await client("claire")
    const postID = await post()
    await premium.post("post/view", {postID})
    const page = await open(t, premium, "/history?type=search")
    const request = await confirmHistory(page, "Delete", "user/history/delete")
    assert.equal(new URL(request.url()).searchParams.get("postID"), postID)
    assert.deepEqual(await premium.get("user/history?sort=date"), [])
    assert.equal((await premium.get("post?postID=" + postID)).postID, postID)
})