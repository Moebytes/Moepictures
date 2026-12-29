/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("DeleteTagFavoritesDialog: clears the current user's favorites", async (t) => {
    const alice = await client("alice")
    const bob = await client("bob")
    await post(["rose", "garden"])
    await alice.post("tagfavorite/toggle", {tag: "rose"})
    await alice.post("tagfavorite/toggle", {tag: "garden"})
    await bob.post("tagfavorite/toggle", {tag: "rose"})
    const page = await open(t, alice, "/posts", "search/posts")
    await page.locator(".autosearch").last().click()
    await page.locator(".fav-search-button").click()
    await submit(page, "DELETE", "tagfavorites/delete", {})
    assert.deepEqual(await alice.get("tagfavorites"), [])
    assert.equal((await bob.get("tagfavorites"))[0].tag, "rose")
})