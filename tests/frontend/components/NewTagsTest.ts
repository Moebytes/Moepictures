/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {queue} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("NewTags: looks up unpublished tags only", async (t) => {
    await post(["alice"])
    const {postID} = await queue(t)
    const admin = await client("diana")
    await open(t, admin, "/unverified/post/" + postID, "tag/list/unverified", (request) => {
        const tags = new URL(request.url()).searchParams.getAll("tags")
        assert.ok(tags.includes("garden"))
        assert.ok(!tags.includes("alice"))
    })
})