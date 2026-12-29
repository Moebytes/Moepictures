/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("SourceFile: links the original attachment", async (t) => {
    const {admin, postID} = await publish(t)
    const form = new FormData()
    form.set("postID", postID)
    form.set("file", new Blob(["art"]), "garden.psd")
    const {filekey} = await admin.post("post/sourcefile", form)
    const page = await open(t, admin, "/post/" + postID + "/garden")
    const link = await page.locator("a[download=\"garden.psd\"]").getAttribute("href")
    const url = new URL(link!, base)
    assert.equal(url.pathname, "/api/post/sourcefile")
    assert.equal(url.searchParams.get("filekey"), filekey)
    assert.equal(url.searchParams.get("postID"), postID)
    assert.equal((await admin.get(url.pathname.slice(5) + url.search)).bytes.toString(), "art")
})