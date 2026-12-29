/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("NoteRow: requests history for the annotated page", async (t) => {
    const {admin, postID} = await publish(t, true)
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 36, imageHeight: 24, imageHash: "abc", rotation: 0}
    await admin.post("note/save", {postID, order: 2, data: [note]})
    const page = await open(t, admin, "/notes", "search/notes")
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/note/history"),
        page.locator(".commentrow-options-text").filter({hasText: "History"}).click()
    ])
    assert.equal(response.status(), 200)
    const params = new URL(response.url()).searchParams
    assert.equal(params.get("postID"), postID)
    assert.equal(params.get("order"), "2")
})