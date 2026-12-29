/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {accountForm} from "../Browser.ts"

test("ForgotPasswordPage: requests a reset link", async (t) => {
    const {page, captcha} = await accountForm(t, "/forgot-password", "")
    const inputs = page.locator("input.sitepage-input")
    await inputs.first().fill("alice@example.org")
    await inputs.last().fill(captcha)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/forgotpassword"),
        inputs.last().press("Enter")
    ])
    assert.equal(response.status(), 200, await response.text())
    assert.deepEqual(response.request().postDataJSON(), {email: "alice@example.org", captchaResponse: captcha})
})