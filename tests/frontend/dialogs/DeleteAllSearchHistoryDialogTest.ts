/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("DeleteAllSearchHistoryDialog: clears all viewed posts", async (t) => {
    const premium = await client("claire")
    for (const postID of [await post(), await post()]) await premium.post("post/view", {postID})
    const page = await open(t, premium, "/history?type=search", "user/history")
    await page.getByText("Delete All", {exact: true}).click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/user/history/delete"),
        page.getByRole("button", {name: "Yes", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(Object.fromEntries(new URL(response.url()).searchParams), {all: "true"})
    assert.deepEqual(await premium.get("user/history?sort=date"), [])
})