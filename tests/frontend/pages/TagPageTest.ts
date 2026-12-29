/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {seedTagImage, second} from "../../backend/Media.ts"
import {png} from "../../Uploads.ts"
import {open} from "../Browser.ts"
import {revertPreview} from "../History.ts"

test("TagPage: restores the previewed image and description", async (t) => {
    const admin = await client("diana")
    await seedTagImage()
    await admin.put("tag/edit", {tag: "iris", description: "Updated", image: [...second]})
    const [, original] = await admin.get("tag/history?tag=iris")
    const page = await open(t, admin, "/tag/iris?history=" + original.historyID, "tag/history")
    const body = await revertPreview(page, "tag/edit")
    assert.equal(body.tag, "iris")
    assert.deepEqual(Buffer.from(body.image), png)
    assert.equal((await admin.get("tag?tag=iris")).description, "Original")
    assert.deepEqual((await admin.get("/tag/iris.png")).bytes, png)
})