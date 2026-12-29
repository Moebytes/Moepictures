/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {one} from "../../Helpers.ts"
import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("CutenessMeter: clears a rating", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.post("cuteness/update", {postID, cuteness: 800})
    const page = await open(t, admin, "/post/" + postID + "/garden")
    const [response] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/cuteness/delete")),
        page.locator(".cuteness-img").click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("postID"), postID)
    assert.equal((await one("SELECT count(*)::int AS total FROM cuteness")).total, 0)
})