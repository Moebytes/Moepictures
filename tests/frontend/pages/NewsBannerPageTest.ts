/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("NewsBannerPage: publishes a message and link", async (t) => {
    const page = await open(t, await client("diana"), "/news-banner", "user/session")
    const banner = {text: "See the new tags", link: "/tags?query=rose"}
    const inputs = page.locator("input.sitepage-input")
    await inputs.first().fill(banner.text)
    await inputs.last().fill(banner.link)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/misc/setbanner"),
        page.getByRole("button", {name: "Set Banner"}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), banner)
    const published = await (await client()).get("misc/banner")
    assert.equal(published.link, banner.link)
    assert.equal(published.text, banner.text)
})