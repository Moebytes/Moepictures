/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client} from "../Helpers.ts"
import {open} from "./Browser.ts"

test("LocalStorage: restores the saved sort order", async (t) => {
    const page = await open(t, await client(), "/posts", "search/posts")
    await page.evaluate(() => localStorage.setItem("sort", "date"))
    const [response] = await Promise.all([
        page.waitForResponse((r) => {
            const url = new URL(r.url())
            return url.pathname === "/api/search/posts" && url.searchParams.get("sort") === "date"
        }),
        page.reload()
    ])
    assert.equal(response.status(), 200)
})