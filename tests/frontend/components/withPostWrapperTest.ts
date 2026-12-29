/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("withPostWrapper: enables upscaled images", async (t) => {
    const {postID} = await publish(t)
    const premium = await client("claire")
    const page = await open(t, premium, "/post/" + postID + "/garden", "favorite")
    const buttons = page.locator(".post-image-top-buttons > svg")
    await buttons.first().waitFor({state: "attached"})
    // The upscale control precedes the note and expand controls.
    const upscale = buttons.nth(await buttons.count() - 3)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/upscaledimages"),
        upscale.dispatchEvent("click")
    ])
    assert.equal(response.status(), 200)
    assert.equal(response.request().postData(), null)
    assert.equal((await premium.session()).upscaledImages, true)
})