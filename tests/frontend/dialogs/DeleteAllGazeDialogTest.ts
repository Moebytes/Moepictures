/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("DeleteAllGazeDialog: clears synced viewing history", async (t) => {
    const premium = await client("claire")
    await premium.put("user/syncgaze", {history: [await post(), await post()]})
    const page = await open(t, premium, "/history?type=gaze", "posts")
    await page.getByText("Delete All", {exact: true}).click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => r.url() === base + "/api/user/syncgaze" && r.request().postDataJSON().clear),
        page.getByRole("button", {name: "Yes", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {history: [], clear: true})
    assert.deepEqual(await premium.put("user/syncgaze", {history: []}), {history: []})
})