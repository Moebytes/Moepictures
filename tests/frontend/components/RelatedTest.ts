/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, one, services} from "../../Helpers.ts"
import {upload} from "../../Uploads.ts"
import {open} from "../Browser.ts"

test("Related: searches by character before artist", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    await admin.post("post/upload", {...await upload(admin), characters: [{tag: "lily"}]})
    const {postID} = await one("SELECT \"postID\" FROM posts")
    await admin.post("user/showrelated")
    await open(t, admin, "/post/" + postID + "/garden", "search/posts", (request) => {
        const params = new URL(request.url()).searchParams
        assert.equal(params.get("query"), "lily")
        assert.equal(params.get("type"), "image")
        assert.equal(params.get("sort"), "random")
        assert.equal(params.get("rating"), "all")
    })
})