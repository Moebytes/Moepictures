/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {open, message} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("DeleteUnreadDialog: keeps read conversations", async (t) => {
    const {alice, bob, messageID} = await message()
    await bob.post("message/read", {messageID, forceRead: true})
    await alice.post("message/create", {title: "Another drawing", content: "Hello Bob!", recipients: ["bob"], r18: false})
    const page = await open(t, bob, "/mail", "search/messages")
    await page.getByRole("button", {name: "Delete Unread"}).click()
    await submit(page, "DELETE", "message/deleteunread", {})
    assert.deepEqual((await bob.get("search/messages")).map((item) => item.messageID), [messageID])
})