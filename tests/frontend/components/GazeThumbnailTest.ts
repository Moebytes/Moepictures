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

test("GazeThumbnail: requests the selected post", async (t) => {
    const {postID} = await publish(t)
    const premium = await client("claire")
    await premium.put("user/syncgaze", {history: [postID]})
    const page = await open(t, premium, "/history?type=gaze", "posts")
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/post"),
        page.locator(".gaze-thumbnail .image-filters").click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("postID"), postID)
})