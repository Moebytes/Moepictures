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

test("PromoteDialog: grants the selected role", async (t) => {
    const alice = await client("alice")
    const page = await open(t, await client("diana"), "/user/alice")
    await page.locator(".user-opt-icon").last().click()
    await page.locator(".dialog-checkbox").nth(3).click()
    await submit(page, "POST", "user/promote", {username: "alice", role: "contributor"}, "Promote")
    assert.equal((await alice.session()).role, "contributor")
})