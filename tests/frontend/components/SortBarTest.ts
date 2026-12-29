/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("SortBar: favorites the grid selection", async (t) => {
    const {postID} = await publish(t)
    const alice = await client("alice")
    const page = await open(t, alice, "/posts", "search/posts")
    const controls = page.locator(".sortbar-right .sortbar-item")
    await controls.first().click()
    await page.locator(".image-box").first().click()
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/favorite/toggle"),
        controls.nth(1).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {postID})
    assert.equal((await alice.get("favorite?postID=" + postID)).postID, postID)
})