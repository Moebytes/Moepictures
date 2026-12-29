/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("NoteEditor: requests the linked translation revision", async (t) => {
    const {postID, admin} = await publish(t)
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 48, imageHeight: 32, imageHash: "abc", rotation: 0}
    await admin.post("note/save", {postID, order: 1, data: [note]})
    await admin.put("note/save", {postID, order: 1, data: [{...note, translation: "Greetings"}]})
    const [{historyID}] = await admin.get("note/history?postID=" + postID + "&order=1")
    await open(t, admin, "/post/" + postID + "/garden?note=" + historyID, "note/history", (request) => {
        assert.deepEqual(Object.fromEntries(new URL(request.url()).searchParams), {postID, historyID})
    })
})