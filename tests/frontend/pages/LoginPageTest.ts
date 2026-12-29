/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, password} from "../../Helpers.ts"
import {accountForm} from "../Browser.ts"

test("LoginPage: signs in with the current captcha", async (t) => {
    const {page, guest, captcha} = await accountForm(t, "/login")
    await page.locator("input.sitepage-input").first().fill("alice")
    await page.locator("input.sitepage-pass-input").fill(password)
    await page.locator("input.sitepage-input").last().fill(captcha)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/login"),
        page.locator("button.sitepage-button").click()
    ])
    assert.equal(response.status(), 200, await response.text())
    assert.deepEqual(response.request().postDataJSON(), {username: "alice", password, captchaResponse: captcha})
    assert.equal((await guest.session()).username, "alice")
})