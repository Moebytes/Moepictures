/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("HistoryPage: searches the selected history tab", async (t) => {
    const page = await open(t, await client("diana"), "/history?type=tag", "tag/history")
    const input = page.locator(".history-search")
    await input.fill("spring garden")
    const [response] = await Promise.all([
        page.waitForResponse((r) => {
            const url = new URL(r.url())
            return url.pathname === "/api/tag/history" && url.searchParams.get("query") === "spring garden"
        }),
        input.press("Enter")
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("offset"), "0")
})