/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("TagRow: deletes the selected tag", async (t) => {
    const admin = await client("diana")
    await post(["rose", "flower"])
    const page = await open(t, admin, "/tags?query=rose", "search/tags")
    await page.locator(".tagrow").filter({hasText: "rose"}).locator(".tag-button").last().click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/tag/delete"),
        page.getByRole("button", {name: "Yes", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("tag"), "rose")
    assert.equal(await admin.get("tag?tag=rose"), "")
    assert.equal((await admin.get("tag?tag=flower")).tag, "flower")
})