/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post, one, services} from "../../Helpers.ts"
import {png} from "../../Uploads.ts"
import {review} from "../Moderation.ts"

test("ModNotes: applies the translation to the original", async (t) => {
    const admin = await client("diana")
    const alice = await client("alice")
    await post()
    const originalID = await post()
    await services.files.uploadFile(`image/${originalID}-1-flower.png`, png, false)
    const data = [{transcript: "Bonjour", translation: "Hello", x: 2, y: 5, width: 22, height: 9,
        imageWidth: 48, imageHeight: 32, imageHash: "abc"}]
    await alice.post("note/save/request", {postID: originalID, order: 1, data, reason: "Translation"})
    const {postID} = await one("SELECT \"postID\" FROM \"unverified posts\" WHERE \"originalID\" = $1", originalID)
    const body = await review(t, admin, "notes", "note/approve")
    assert.equal(body.postID, postID)
    assert.equal(body.originalID, originalID)
    assert.equal(body.username, "alice")
    assert.equal(body.order, 1)
    assert.equal(body.data[0].translation, "Hello")
    assert.equal((await admin.get("notes?postID=" + originalID))[0].translation, "Hello")
    assert.deepEqual(await admin.get("note/list/unverified"), [])
})