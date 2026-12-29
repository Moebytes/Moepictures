/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {accountForm} from "../Browser.ts"

test("VerifyEmailPage: requests verification", async (t) => {
    const {page, captcha} = await accountForm(t, "/verify-email", "eve")
    const inputs = page.locator("input.sitepage-input")
    await inputs.first().fill("eve@example.org")
    await inputs.last().fill(captcha)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/verifyemail"),
        inputs.last().press("Enter")
    ])
    assert.equal(response.status(), 200, await response.text())
    assert.deepEqual(response.request().postDataJSON(), {email: "eve@example.org", captchaResponse: captcha})
})