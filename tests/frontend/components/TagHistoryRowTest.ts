/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, rows} from "../../Helpers.ts"
import {deleteRevision} from "../History.ts"
import {open, revert} from "../Browser.ts"

test("TagHistoryRow: restores aliases and description", async (t) => {
    const admin = await client("diana")
    await post(["iris"])
    await rows(`UPDATE tags SET creator='alice', "createDate"=now(), description='Original' WHERE tag='iris'`)
    await admin.put("tag/edit", {tag: "iris", description: "Updated", aliases: ["flower"]})
    const page = await open(t, admin, "/tag/history/iris")
    const payload = await revert(page, "tag/edit")
    assert.equal(payload.tag, "iris")
    assert.deepEqual(payload.aliases, [])
    assert.equal((await admin.get("tag?tag=iris")).description, "Original")
})

test("TagHistoryRow: deletes only the older revision", async (t) => {
    const admin = await client("diana")
    await post(["iris"])
    await rows(`UPDATE tags SET creator='alice', "createDate"=now(), description='Original' WHERE tag='iris'`)
    await admin.put("tag/edit", {tag: "iris", description: "Updated", aliases: ["flower"]})
    const page = await open(t, admin, "/tag/history/iris")
    await deleteRevision(page, admin, "tag", {tag: "iris"})
})