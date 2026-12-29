/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, one} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("DeleteAccountDialog: schedules deletion for the signed-in user", async (t) => {
    const page = await open(t, await client("alice"), "/profile")
    await page.locator(".user-link").filter({hasText: "Delete Account"}).click()
    await submit(page, "DELETE", "user/delete", {}, "Delete Account")
    const user = await one(`SELECT deleted, "deletionDate" FROM users WHERE username = 'alice'`)
    assert.equal(user.deleted, true)
    assert.ok(new Date(user.deletionDate) > new Date())
})