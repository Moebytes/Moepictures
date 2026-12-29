/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("SendMessageDialog: delivers to multiple recipients", async (t) => {
    const page = await open(t, await client("alice"), "/user/bob")
    await page.locator(".user-opt-icon").first().click()
    const title = "Spring drawing"
    const content = "Can we paint together?"
    await page.locator(".dialog-input-taller").first().fill("bob   claire")
    await page.locator(".dialog-input-taller").last().fill(title)
    await page.locator(".minitextbox-textarea").fill(content)
    await submit(page, "POST", "message/create", {title, content, recipients: ["bob", "claire"], r18: false}, "Send")
    for (const username of ["bob", "claire"]) {
        const recipient = await client(username)
        assert.equal((await recipient.get("search/messages"))[0].title, title)
    }
})