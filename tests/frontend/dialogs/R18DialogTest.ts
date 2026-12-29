/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, rows} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("R18Dialog: saves the owner's visibility preference", async (t) => {
    await rows("UPDATE users SET username = 'moebytes' WHERE username = 'alice'")
    const owner = await client("moebytes")
    const page = await open(t, owner, "/profile")
    await page.locator(".user-text").filter({hasText: "Show R18"}).locator(".user-text-action").click()
    await submit(page, "POST", "user/r18", {r18: true}, "I'm over 18")
    assert.equal((await owner.session()).showR18, true)
})