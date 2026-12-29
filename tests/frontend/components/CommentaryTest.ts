/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, rows, services} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("Commentary: sends the original text for translation", async (t) => {
    const {admin, postID} = await publish(t)
    const text = "バラの花"
    await rows("UPDATE posts SET commentary = $1 WHERE \"postID\" = $2", text, postID)
    const translate = t.mock.method(services.util, "deepLTranslate", async () => "Rose")
    const page = await open(t, admin, "/post/" + postID + "/garden")
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/misc/translate"),
        page.locator(".commentary-img").click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), [text])
    assert.equal(translate.mock.calls[0].arguments[0], text)
})