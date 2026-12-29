/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, rows, services} from "../../Helpers.ts"
import {png} from "../../Uploads.ts"
import {open, revert} from "../Browser.ts"
import sharp from "sharp"

test("RevertTagHistoryDialog: restores the previous image", async (t) => {
    const admin = await client("diana")
    await post(["iris"])
    await rows(`UPDATE tags SET creator='alice', "createDate"=now(), image='iris.png', "imageHash"=$1 WHERE tag='iris'`, services.util.md5(png))
    await services.files.uploadFile("tag/iris.png", png, false)
    const replacement = await sharp(png).negate().png().toBuffer()
    await admin.put("tag/edit", {tag: "iris", image: [...replacement]})
    const page = await open(t, admin, "/tag/history/iris")
    const payload = await revert(page, "tag/edit")
    assert.deepEqual(Buffer.from(payload.image), png)
    assert.deepEqual((await admin.get("/tag/iris.png")).bytes, png)
})