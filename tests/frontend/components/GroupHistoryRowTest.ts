/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, services} from "../../Helpers.ts"
import {png} from "../../Uploads.ts"
import {deleteRevision} from "../History.ts"
import {open, revert} from "../Browser.ts"

test("GroupHistoryRow: restores name and order", async (t) => {
    const admin = await client("diana")
    const ids = [await post(), await post()]
    for (const id of ids) await services.files.uploadFile(`image/${id}-1-flower.png`, png, false)
    await admin.post("group", {postIDs: ids, name: "Garden"})
    await admin.put("group/reorder", {slug: "garden", posts: [{postID: ids[1], order: 1}, {postID: ids[0], order: 2}]})
    await admin.put("group/edit", {slug: "garden", name: "Summer", description: "New name"})
    const page = await open(t, admin, "/group/history/summer")
    const payload = await revert(page, "group/edit")
    assert.equal(payload.slug, "summer")
    assert.equal(payload.name, "Garden")
    assert.deepEqual((await admin.get("group?name=garden")).posts.map((p) => p.postID), ids)
})

test("GroupHistoryRow: deletes only the older revision", async (t) => {
    const admin = await client("diana")
    const ids = [await post(), await post()]
    for (const id of ids) await services.files.uploadFile(`image/${id}-1-flower.png`, png, false)
    await admin.post("group", {postIDs: ids, name: "Garden"})
    await admin.put("group/edit", {slug: "garden", name: "Summer", description: "New name"})
    const page = await open(t, admin, "/group/history/summer")
    await deleteRevision(page, admin, "group", {slug: "summer"})
})