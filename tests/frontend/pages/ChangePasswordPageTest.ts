/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, base, password} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("ChangePasswordPage: submits both passwords", async (t) => {
    const page = await open(t, await client("alice"), "/change-password")
    const inputs = page.locator("input.sitepage-pass-input")
    const newPassword = "New-password-4455"
    await inputs.nth(0).fill(password)
    await inputs.nth(1).fill(newPassword)
    await inputs.nth(2).fill(newPassword)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/changepassword"),
        page.getByRole("button", {name: "Change Password"}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {oldPassword: password, newPassword})
})