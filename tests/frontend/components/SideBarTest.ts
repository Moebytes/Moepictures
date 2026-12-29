/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, services} from "../../Helpers.ts"
import {upload} from "../../Uploads.ts"
import {open} from "../Browser.ts"

test("SideBar: submits a tag query", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    await admin.post("post/upload", await upload(admin))

    const page = await open(t, admin, "/posts")
    const search = page.locator("input.search")
    await search.fill("garden")
    const [response] = await Promise.all([
        page.waitForResponse((r) => {
            const url = new URL(r.url())
            return url.pathname === "/api/search/posts" && url.searchParams.get("query") === "garden"
        }),
        search.press("Enter")
    ])
    assert.equal(response.status(), 200)
    await page.waitForURL(/query=garden/)
})