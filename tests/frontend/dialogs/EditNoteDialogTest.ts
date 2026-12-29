/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {editTranslation, submitData} from "../Dialog.ts"

test("EditNoteDialog: saves a revised translation on page two", async (t) => {
    const {admin, postID} = await publish(t, true)
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 36, imageHeight: 24, imageHash: "abc", rotation: 0}
    await admin.post("note/save", {postID, order: 2, data: [note]})
    const page = await editTranslation(t, admin, postID)
    const body = await submitData(page, "POST", "note/save")
    assert.equal(body.postID, postID)
    assert.equal(body.order, 2)
    assert.equal(body.reason, "Better translation")
    assert.equal(body.data[0].transcript, note.transcript)
    assert.equal(body.data[0].translation, "Greetings")
    const notes = await admin.get("notes?postID=" + postID)
    assert.deepEqual(notes.map((n) => [n.order, n.translation]), [[2, "Greetings"]])
})