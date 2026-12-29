/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("LoginHistoryPage: signs out other sessions only", async (t) => {
    const alice = await client("alice")
    const other = await client("alice")
    const page = await open(t, alice, "/login-history", "user/login/history")
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/logout-sessions"),
        page.getByRole("button", {name: "Logout Other Sessions"}).click()
    ])
    assert.equal(response.status(), 200)
    assert.equal((await alice.session()).username, "alice")
    await other.get("user/session", 401)
})