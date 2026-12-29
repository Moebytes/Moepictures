/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, base} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("PostImageOptions: adds and removes a favorite", async (t) => {
    const {postID} = await publish(t)
    const alice = await client("alice")
    const page = await open(t, alice, "/post/" + postID + "/garden", "favorite")
    for (const favorited of [true, false]) {
        const button = page.locator(".post-image-options-box").filter({hasText: favorited ? /^Favorite$/i : /^Favorited$/i}).first()
        const [response] = await Promise.all([page.waitForResponse(base + "/api/favorite/update"), button.click()])
        assert.equal(response.status(), 200)
        assert.deepEqual(response.request().postDataJSON(), {postID, favorited})
        const saved = await alice.get("favorite?postID=" + postID)
        if (favorited) assert.equal(saved.postID, postID)
        else assert.equal(saved, "")
    }
})