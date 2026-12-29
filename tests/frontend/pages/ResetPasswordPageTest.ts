/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client, mail} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("ResetPasswordPage: redeems the emailed token", async (t) => {
    const guest = await client()
    await guest.post("user/forgotpassword", {email: "alice@example.org", captchaResponse: await guest.captcha()})
    const template = mail.mock.calls[0].arguments[2]
    const link = new URL((template!.props as {link: string}).link)
    const page = await open(t, guest, link.pathname + link.search, "user/session")
    const inputs = page.locator("input.sitepage-pass-input")
    const password = "New-password-4455"
    await inputs.first().fill(password)
    await inputs.last().fill(password)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/resetpassword"),
        inputs.last().press("Enter")
    ])
    assert.equal(response.status(), 200, await response.text())
    assert.deepEqual(response.request().postDataJSON(), {username: "alice", token: link.searchParams.get("token"), password})
    const fresh = await client()
    await fresh.post("user/login", {username: "alice", password, captchaResponse: await fresh.captcha()})
    assert.equal((await fresh.session()).username, "alice")
})