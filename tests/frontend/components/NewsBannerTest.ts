/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("NewsBanner: follows the published search link", async (t) => {
    const admin = await client("diana")
    await admin.post("misc/setbanner", {text: "Find roses", link: "/tags?query=rose"})
    const page = await open(t, await client(), "/posts", "misc/banner")
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/search/tags"),
        page.locator(".news-banner-link").click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("query"), "rose")
})