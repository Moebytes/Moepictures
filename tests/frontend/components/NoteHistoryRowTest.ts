/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, rows, services} from "../../Helpers.ts"
import {png} from "../../Uploads.ts"
import {deleteRevision} from "../History.ts"
import {open, revert} from "../Browser.ts"

test("NoteHistoryRow: restores the selected translation", async (t) => {
    const admin = await client("diana")
    const postID = await post()
    await services.files.uploadFile(`image/${postID}-1-flower.png`, png, false)
    await rows(`UPDATE posts SET slug='spring' WHERE "postID"=$1`, postID)
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 48, imageHeight: 32, imageHash: "abc", rotation: 0}
    await admin.post("note/save", {postID, order: 1, data: [note]})
    await admin.put("note/save", {postID, order: 1, data: [{...note, translation: "Hi"}]})
    const page = await open(t, admin, `/note/history/${postID}/spring/1`)
    const payload = await revert(page, "note/save")
    assert.deepEqual(payload, {postID, order: 1, data: [note]})
    assert.equal((await admin.get("notes?postID=" + postID))[0].translation, "Hello")
})

test("NoteHistoryRow: deletes only the older revision", async (t) => {
    const admin = await client("diana")
    const postID = await post()
    await services.files.uploadFile(`image/${postID}-1-flower.png`, png, false)
    await rows(`UPDATE posts SET slug='spring' WHERE "postID"=$1`, postID)
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 48, imageHeight: 32, imageHash: "abc", rotation: 0}
    await admin.post("note/save", {postID, order: 1, data: [note]})
    await admin.put("note/save", {postID, order: 1, data: [{...note, translation: "Hi"}]})
    const page = await open(t, admin, `/note/history/${postID}/spring/1`)
    await deleteRevision(page, admin, "note", {postID, order: "1"})
})