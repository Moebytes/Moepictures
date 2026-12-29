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

test("UnbanDialog: restores access for the selected user", async (t) => {
    const admin = await client("diana")
    const alice = await client("alice")
    await admin.post("user/ban", {username: "alice", days: 2, reason: "Spam"})
    const page = await open(t, admin, "/user/alice")
    await page.locator(".user-opt-icon").nth(1).click()
    await submit(page, "POST", "user/unban", {username: "alice"}, "Unban")
    assert.equal((await alice.session()).banned, false)
})