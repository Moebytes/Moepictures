/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("NavBar: signs out the current session", async (t) => {
    const alice = await client("alice")
    const page = await open(t, alice, "/posts", "search/posts", undefined, 390)
    await page.locator(".titlebar-hamburger").click()
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/logout"),
        page.locator(".mobile-nav-logout-img").click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.request().method(), "POST")
    await alice.post("client-key", {publicKey: "test-client"})
    assert.equal((await alice.session()).username, undefined)
})