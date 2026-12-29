/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, base} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("CookieBanner: persists consent", async (t) => {
    const guest = await client()
    const page = await open(t, guest, "/posts")
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/cookieconsent"),
        page.locator(".show-cookie-banner .cookie-button").click()
    ])
    assert.deepEqual(response.request().postDataJSON(), {consent: true})
    assert.equal(response.status(), 200)
    assert.equal((await guest.session()).cookieConsent, true)
})