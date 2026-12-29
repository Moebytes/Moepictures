/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {open, message} from "../Browser.ts"

test("MessagePage: marks the selected conversation read", async (t) => {
    const {bob, messageID} = await message()
    assert.equal(await bob.get("user/checkmail"), true)
    await open(t, bob, "/message/" + messageID, "message/read", (request) => {
        assert.deepEqual(request.postDataJSON(), {messageID, forceRead: true})
    })
    assert.equal(await bob.get("user/checkmail"), false)
})

test("MessagePage: delivers a reply to the sender", async (t) => {
    const {alice, bob, messageID} = await message()
    const page = await open(t, bob, "/message/" + messageID, "message/read")
    const content = "Try watercolor."
    await page.locator("textarea.textbox-textarea").fill(content)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/message/reply"),
        page.locator(".textbox-button").click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {messageID, content, r18: false})
    const [reply] = await alice.get("message/replies?messageID=" + messageID)
    assert.equal(reply.content, content)
    assert.equal(reply.creator, "bob")
})