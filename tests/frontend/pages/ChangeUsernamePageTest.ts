/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {accountForm} from "../Browser.ts"

test("ChangeUsernamePage: submits the new username", async (t) => {
    const {page, captcha} = await accountForm(t, "/change-username", "claire")
    const inputs = page.locator("input.sitepage-input")
    await inputs.first().fill("lilac")
    await inputs.last().fill(captcha)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/changeusername"),
        inputs.last().press("Enter")
    ])
    assert.equal(response.status(), 200, await response.text())
    assert.deepEqual(response.request().postDataJSON(), {newUsername: "lilac", captchaResponse: captcha})
})