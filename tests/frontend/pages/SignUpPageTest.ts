/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, one, password} from "../../Helpers.ts"
import {accountForm} from "../Browser.ts"

test("SignUpPage: submits email and username", async (t) => {
    const {page, captcha} = await accountForm(t, "/signup")
    await page.locator("input.sitepage-input").nth(0).fill("violet@example.org")
    await page.locator("input.sitepage-input").nth(1).fill("Violet")
    await page.locator("input.sitepage-pass-input").nth(0).fill(password)
    await page.locator("input.sitepage-pass-input").nth(1).fill(password)
    await page.locator("input.sitepage-input").last().fill(captcha)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/signup"),
        page.locator("button.sitepage-button").click()
    ])
    assert.equal(response.status(), 200, await response.text())
    assert.deepEqual(response.request().postDataJSON(), {username: "Violet", email: "violet@example.org", password, captchaResponse: captcha})
    const user = await one("SELECT email FROM users WHERE username = 'violet'")
    assert.equal(user.email, "violet@example.org")
})