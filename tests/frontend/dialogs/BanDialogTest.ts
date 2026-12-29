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

test("BanDialog: applies the duration and selected cleanup options", async (t) => {
    const alice = await client("alice")
    const admin = await client("diana")
    const page = await open(t, admin, "/user/alice")
    await page.locator(".user-opt-icon").nth(1).click()
    await page.locator(".dialog-checkbox").nth(1).click()
    await page.locator(".dialog-checkbox").last().click()
    const reason = "Repeated spam links"
    await page.locator(".dialog-input-taller").first().fill("3")
    await page.locator(".dialog-input-taller").last().fill(reason)
    await submit(page, "POST", "user/ban", {username: "alice", days: 3, reason, deleteUnverifiedChanges: true,
        deleteHistoryChanges: false, deleteComments: true, deleteMessages: false}, "Ban")
    assert.equal((await alice.get("user/ban?username=alice")).reason, reason)
})