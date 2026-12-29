/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("ImageGrid: sends a tag search with exclusions", async (t) => {
    const premium = await client("claire")
    await open(t, premium, "/posts?query=garden%20-rose", "search/posts", (request) => {
        const params = new URL(request.url()).searchParams
        assert.equal(params.get("query"), "garden -rose")
        assert.equal(params.get("rating"), "all")
        assert.equal(params.get("type"), "all")
        assert.equal(params.get("style"), "all")
        assert.equal(params.get("showChildren"), "true")
    })
})