/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {confirmHistory} from "../History.ts"
import {open} from "../Browser.ts"

test("AliasHistoryRow: sends undo and redo IDs", async (t) => {
    const admin = await client("diana")
    const postID = await post(["rose"])
    await post(["flower"])
    await admin.post("tag/aliasto", {tag: "rose", aliasTo: "flower"})
    const [change] = await admin.get("alias/history")
    const page = await open(t, admin, "/history?type=alias")
    assert.deepEqual((await confirmHistory(page, "Undo", "tag/aliasto/undo")).postDataJSON(), {historyID: change.historyID})
    assert.deepEqual((await admin.get("post?postID=" + postID)).tags, ["rose"])
    assert.deepEqual((await confirmHistory(page, "Redo", "tag/aliasto")).postDataJSON(), {tag: "rose", aliasTo: "flower"})
    assert.deepEqual((await admin.get("post?postID=" + postID)).tags, ["flower"])
})

test("AliasHistoryRow: undoes and reapplies an implication", async (t) => {
    const admin = await client("diana")
    await post(["rose"])
    await post()
    await admin.put("tag/edit", {tag: "rose", implications: ["flower"]})
    const page = await open(t, admin, "/history?type=alias")
    for (const action of ["Undo", "Redo"]) {
        const [change] = await admin.get("alias/history")
        const request = await confirmHistory(page, action, "tag/implication/" + action.toLowerCase())
        assert.deepEqual(request.postDataJSON(), {historyID: change.historyID})
        assert.deepEqual(await admin.get("tag/related?tag=flower"), action === "Undo" ? [] : ["rose"])
    }
})

test("AliasHistoryRow: deletes an implication record", async (t) => {
    const admin = await client("diana")
    await post(["rose"])
    await post()
    await admin.put("tag/edit", {tag: "rose", implications: ["flower"]})
    const [change] = await admin.get("alias/history")
    const page = await open(t, admin, "/history?type=alias")
    const request = await confirmHistory(page, "Delete", "alias/history/delete")
    assert.deepEqual(Object.fromEntries(new URL(request.url()).searchParams), {type: "implication", historyID: change.historyID})
    assert.deepEqual(await admin.get("alias/history"), [])
})