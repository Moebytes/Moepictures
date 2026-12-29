/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {message, open} from "../Browser.ts"

test("MessageReply: edits the selected reply", async (t) => {
    const {alice, bob, messageID} = await message()
    await bob.post("message/reply", {messageID, content: "Try watercolor.", r18: false})
    const path = "message/replies?messageID=" + messageID
    const [{replyID}] = await alice.get(path)
    const page = await open(t, bob, "/message/" + messageID, "message/read")
    await page.locator(".reply-options-text").filter({hasText: "Edit"}).click()
    const content = "Try pen and ink."
    await page.locator(".minitextbox-textarea").fill(content)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/message/reply/edit"),
        page.getByRole("button", {name: "Edit", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {replyID, content, r18: false})
    assert.equal((await alice.get(path))[0].content, content)
})