/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {message, open} from "../Browser.ts"

test("MessageRow: toggles unread status from the inbox", async (t) => {
    const {bob, messageID} = await message()
    const page = await open(t, bob, "/mail", "search/messages")
    const row = page.locator(".message").filter({hasText: "Spring drawing"})
    for (const unread of [false, true]) {
        const [response] = await Promise.all([
            page.waitForResponse(base + "/api/message/read"),
            row.locator(".message-opt-icon").first().click()
        ])
        assert.equal(response.status(), 200)
        assert.deepEqual(response.request().postDataJSON(), {messageID})
        assert.equal(await bob.get("user/checkmail"), unread)
    }
})