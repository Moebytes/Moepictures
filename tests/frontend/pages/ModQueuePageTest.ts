/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("ModQueuePage: opens the requested queue and page", async (t) => {
    const path = "/mod-queue?type=tag-edits&page=7"
    // Queue badge counts use the same endpoint without an offset.
    await open(t, await client("diana"), path, (url) => {
        return url.pathname === "/api/tag/edit/request/list" && url.searchParams.has("offset")
    }, (request) => {
        assert.equal(new URL(request.url()).searchParams.get("offset"), "90")
    })
})