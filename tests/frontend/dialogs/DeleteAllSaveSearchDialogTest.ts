/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {submit, saveSearches} from "../Dialog.ts"

test("DeleteAllSaveSearchDialog: clears every saved query", async (t) => {
    const premium = await client("claire")
    await premium.post("user/savesearch", {name: "flowers", tags: "rose"})
    await premium.post("user/savesearch", {name: "sky", tags: "clouds"})
    const page = await saveSearches(t, premium)
    await page.locator(".autosearch-purple").click()
    await submit(page, "DELETE", "user/savesearch/delete", {all: "true"})
    assert.equal((await premium.session()).savedSearches, null)
})