/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {submit, saveSearches} from "../Dialog.ts"

test("SaveSearchDialog: saves a query with exclusions", async (t) => {
    const premium = await client("claire")
    const page = await saveSearches(t, premium)
    await page.locator(".save-search-button").click()
    const tags = "rose -blue"
    await page.locator(".dialog-input-taller").fill("flowers")
    await page.locator(".dialog-textarea-small").fill(tags)
    await submit(page, "POST", "user/savesearch", {name: "flowers", tags}, "Save")
    assert.deepEqual((await premium.session()).savedSearches, {flowers: tags})
})