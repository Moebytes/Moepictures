/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {message, open} from "../Browser.ts"

test("MailPage: preserves the query when hiding system mail", async (t) => {
    const {bob} = await message()
    const page = await open(t, bob, "/mail?query=Spring", "search/messages")
    const [response] = await Promise.all([
        page.waitForResponse((r) => {
            const url = new URL(r.url())
            return url.pathname === "/api/search/messages" && url.searchParams.get("hideSystem") === "true"
        }),
        page.getByText("Hide System", {exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.equal(new URL(response.url()).searchParams.get("query"), "Spring")
})