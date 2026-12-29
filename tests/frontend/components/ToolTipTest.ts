/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("ToolTip: fetches the hovered post", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.post("user/showtooltips")
    const page = await open(t, admin, "/posts", "search/posts")
    const image = page.locator(".image-box").first()
    await image.waitFor()
    // withGridWrapper ignores hover during the first 500 ms.
    await page.waitForTimeout(550)
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/post"),
        image.hover()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("postID"), postID)
})