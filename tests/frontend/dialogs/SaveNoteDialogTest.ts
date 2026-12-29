/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {editTranslation, submitData} from "../Dialog.ts"

test("SaveNoteDialog: queues the translation without changing the original", async (t) => {
    const {admin, postID} = await publish(t, true)
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 36, imageHeight: 24, imageHash: "abc", rotation: 0}
    await admin.post("note/save", {postID, order: 2, data: [note]})
    const page = await editTranslation(t, await client("bob"), postID)
    const body = await submitData(page, "POST", "note/save/request", "Submit Request")
    assert.equal(body.postID, postID)
    assert.equal(body.order, 2)
    assert.equal(body.reason, "Better translation")
    assert.equal(body.data[0].translation, "Greetings")
    const [pending] = await admin.get("note/list/unverified")
    assert.equal(pending.originalID, postID)
    assert.equal((await admin.get("notes/unverified?postID=" + pending.postID))[0].translation, "Greetings")
    assert.equal((await admin.get("notes?postID=" + postID))[0].translation, "Hello")
})