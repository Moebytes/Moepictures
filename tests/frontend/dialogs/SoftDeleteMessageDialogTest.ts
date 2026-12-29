/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {open, message} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("SoftDeleteMessageDialog: keeps the sender's copy", async (t) => {
    const {alice, bob, messageID} = await message()
    const page = await open(t, bob, "/mail", "search/messages")
    await page.locator(".message").filter({hasText: "Spring drawing"}).locator(".message-opt-icon").last().click()
    await submit(page, "POST", "message/softdelete", {messageID})
    assert.deepEqual(await bob.get("search/messages"), [])
    assert.equal((await alice.get("message?messageID=" + messageID)).messageID, messageID)
})