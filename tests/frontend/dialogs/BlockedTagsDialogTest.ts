/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("BlockedTagsDialog: blocks multiple tags and removes one", async (t) => {
    const admin = await client("diana")
    const page = await open(t, admin, "/tags", "search/tags")
    await page.getByRole("button", {name: "＋"}).click()
    await page.locator(".dialog-input-taller").fill("rose   lily")
    await submit(page, "PUT", "tag/blocktags", {tags: ["rose", "lily"]}, "+")
    assert.deepEqual((await admin.get("tag/blockedtags")).sort(), ["lily", "rose"])
    await page.locator(".dialog-input-taller").fill("rose")
    await submit(page, "PUT", "tag/unblocktags", {tags: ["rose"]}, "-")
    assert.deepEqual(await admin.get("tag/blockedtags"), ["lily"])
})