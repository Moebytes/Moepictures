/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("TagToolTip: requests random examples for the hovered tag", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.post("user/showtagtooltips")
    const page = await open(t, admin, "/post/" + postID + "/garden")
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/search/posts" && new URL(r.url()).searchParams.get("sort") === "random"),
        page.locator(".tag-hover").filter({hasText: /garden/i}).first().hover()
    ])
    assert.equal(response.status(), 200)
    const params = new URL(response.url()).searchParams
    assert.equal(params.get("query"), "garden")
    assert.equal(params.get("rating"), "all")
    assert.equal(params.get("limit"), "32")
})