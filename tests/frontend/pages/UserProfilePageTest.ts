/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client, sql} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("UserProfilePage: saves excluded tags", async (t) => {
    const page = await open(t, await client("alice"), "/profile")
    const blacklist = "garden pink"
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/blacklist"),
        page.locator(".user-column").filter({hasText: "Blacklist Tags"}).locator("textarea").fill(blacklist)
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {blacklist})
    assert.equal((await sql.user.user("alice"))!.blacklist, blacklist)
})

test("UserProfilePage: sends the search interval in seconds", async (t) => {
    const alice = await client("alice")
    const page = await open(t, alice, "/profile")
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/autosearchinterval"),
        page.locator("input.user-input").fill("8")
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {interval: 8})
    assert.equal((await alice.session()).autosearchInterval, 8000)
})