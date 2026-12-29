/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {open, message} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("DeleteMessageReplyDialog: removes only the selected reply", async (t) => {
    const {alice, bob, messageID} = await message()
    for (const content of ["Try ink.", "Try watercolor."]) {
        await bob.post("message/reply", {messageID, content, r18: false})
    }
    const path = "message/replies?messageID=" + messageID
    const [first, last] = await alice.get(path)
    const page = await open(t, bob, "/message/" + messageID, "message/read")
    await page.locator(".reply-options-text").filter({hasText: "Delete"}).last().click()
    await submit(page, "DELETE", "message/reply/delete", {messageID, replyID: last.replyID})
    assert.deepEqual((await alice.get(path)).map((reply) => reply.replyID), [first.replyID])
})