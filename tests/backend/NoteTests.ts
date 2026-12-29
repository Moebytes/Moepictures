/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post, one, services} from "../Helpers.ts"
import {png} from "../Uploads.ts"
import {checkDeletion} from "./History.ts"

const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
    imageWidth: 64, imageHeight: 64, imageHash: "abc", rotation: 0}

test("PUT /api/note/save: isolates pages and respects locks", async () => {
    const postID = await post()
    const alice = await client("alice")
    const contributor = await client("claire")
    const admin = await client("diana")
    const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
        imageWidth: 64, imageHeight: 64, imageHash: "abc", rotation: 0}
    const save = {postID, order: 1, data: [note], reason: "Translation"}
    await alice.post("note/save", save, 403)
    await contributor.post("note/save", {...save, order: 0}, 400)
    await contributor.post("note/save", save)
    await contributor.post("note/save", {...save, order: 2})
    await contributor.put("note/save", {...save, data: [{...note, translation: "Greetings"}]})
    const notes = await alice.get("notes?postID=" + postID)
    assert.deepEqual(notes.sort((a,b) => a.order - b.order).map((n) => n.translation), ["Greetings", "Hello"])
    assert.equal((await alice.get("search/notes?query=Greetings")).length, 1)
    const history = await contributor.get("note/history?postID=" + postID + "&order=1")
    assert.equal(history.length, 2)
    assert.equal(history[0].notes[0].translation, "Greetings")
    await admin.post("post/lock", {postID})
    await contributor.put("note/save", {...save, data: []}, 403)
    await admin.put("note/save", {...save, data: [], silent: true})
    assert.deepEqual((await alice.get("notes?postID=" + postID)).map((n) => n.order), [2])
})

test("PUT /api/note/save: restores a deleted translation", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const postID = await post()
    const path = "note/history?postID=" + postID + "&order=1"
    await editor.post("note/save", {postID, order: 1, data: [note]})
    await editor.post("note/save", {postID, order: 2, data: [{...note, translation: "Hi"}]})
    await editor.put("note/save", {postID, order: 1, data: [], silent: true})
    const [deleted, prior] = await admin.get(path)
    assert.deepEqual(deleted.notes, [])
    assert.deepEqual((await admin.get("notes?postID=" + postID)).map((n) => n.order), [2])
    await admin.put("note/save", {postID, order: prior.order, data: prior.notes})
    const live = await editor.get("notes?postID=" + postID)
    assert.deepEqual(live.sort((a, b) => a.order - b.order).map((n) => n.translation), ["Hello", "Hi"])
    const history = await editor.get(path)
    assert.equal(history.length, 3)
    assert.deepEqual(history[0].notes, [note])
    const other = await admin.get("note/history?postID=" + postID + "&order=2")
    await admin.delete("note/history/delete?postID=" + postID + "&order=1&historyID=" + other[0].historyID, 400)
    await checkDeletion(admin, editor, path)
})

test("POST /api/note/approve: targets the original post", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const unrelatedID = await post()
    const originalID = await post()
    await services.files.uploadFile(`image/${originalID}-1-flower.png`, png, false)
    const data = [{transcript: "Bonjour", translation: "Hello", x: 2, y: 5, width: 22, height: 9,
        imageWidth: 48, imageHeight: 32, imageHash: "abc"}]
    await admin.post("note/save", {postID: originalID, order: 1, data: [{...data[0], translation: "Hi"}]})
    await alice.post("note/save/request", {postID: originalID, order: 1, data, reason: "Translation"})
    const {postID} = await one("SELECT \"postID\" FROM \"unverified posts\" WHERE \"originalID\" = $1", originalID)
    assert.notEqual(postID, originalID)
    const [pending] = await admin.get("notes/unverified?postID=" + postID)
    assert.equal(pending.translation, "Hello")
    const approval = {postID, originalID, username: "alice", order: 1, data}
    await alice.post("note/approve", approval, 403)
    await admin.post("note/approve", {...approval, originalID: unrelatedID}, 400)
    await admin.post("note/approve", approval)
    assert.deepEqual(await admin.get("note/list/unverified"), [])
    assert.deepEqual(await alice.get("notes?postID=" + unrelatedID), [])
    assert.equal((await alice.get("notes?postID=" + originalID))[0].translation, "Hello")
    const [approved, previous] = await admin.get("note/history?postID=" + originalID + "&order=1")
    assert.equal(approved.updater.username, "alice")
    assert.equal(approved.notes[0].translation, "Hello")
    await admin.put("note/save", {postID: originalID, order: 1, data: previous.notes})
    assert.equal((await alice.get("notes?postID=" + originalID))[0].translation, "Hi")
})

test("POST /api/note/reject: preserves the published translation", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    const originalID = await post()
    await services.files.uploadFile(`image/${originalID}-1-flower.png`, png, false)
    const note = {transcript: "Bonjour", translation: "Hello", x: 2, y: 5, width: 22, height: 9,
        imageWidth: 48, imageHeight: 32, imageHash: "abc"}
    const url = "notes?postID=" + originalID
    await admin.post("note/save", {postID: originalID, order: 1, data: [note]})
    const [{noteID}] = await alice.get(url)
    const update = {noteID, column: "translation", value: "Hi"}
    await alice.put("note/update", update, 403)
    await admin.put("note/update", update)
    await alice.post("note/save/request", {postID: originalID, order: 1, data: [note], reason: "Translation"})
    const {postID} = await one("SELECT \"postID\" FROM \"unverified posts\"")
    const proposal = {postID, originalID, order: 1, username: "alice", data: [{...note, translation: "Greetings"}]}
    await admin.put("note/save/unverified", proposal)
    assert.equal((await admin.get("notes/unverified?postID=" + postID))[0].translation, "Greetings")
    await alice.post("note/reject", proposal, 403)
    await admin.post("note/reject", proposal)
    assert.deepEqual(await admin.get("note/list/unverified"), [])
    assert.equal((await alice.get(url))[0].translation, "Hi")
})

const proposal = async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const originalID = await post()
    await services.files.uploadFile(`image/${originalID}-1-flower.png`, png, false)
    await alice.post("note/save/request", {postID: originalID, order: 1, data: [note], reason: "Translate"})
    const {postID} = await one("SELECT \"postID\" FROM \"unverified posts\"")
    return {admin, alice, postID, originalID}
}

test("POST /api/note/save: stores position and translation", async () => {
    const editor = await client("claire")
    const postID = await post()
    await editor.post("note/save", {postID, order: 1, data: [note]})
    const [saved] = await editor.get("notes?postID=" + postID)
    assert.equal(saved.translation, note.translation)
    assert.equal(Number(saved.x), note.x)
})

test("GET /api/notes: excludes other posts", async () => {
    const editor = await client("claire")
    const postID = await post()
    await editor.post("note/save", {postID, order: 1, data: [note]})
    assert.deepEqual(await editor.get("notes?postID=" + await post()), [])
    assert.equal((await editor.get("notes?postID=" + postID))[0].transcript, note.transcript)
})

test("POST /api/note/save/request: keeps proposals unpublished", async () => {
    const {alice, originalID} = await proposal()
    assert.deepEqual(await alice.get("notes?postID=" + originalID), [])
})

test("GET /api/notes/unverified: returns pending text", async () => {
    const {admin, postID} = await proposal()
    assert.equal((await admin.get("notes/unverified?postID=" + postID))[0].translation, note.translation)
})

test("PUT /api/note/save/unverified: edits a pending translation", async () => {
    const {admin, postID} = await proposal()
    await admin.put("note/save/unverified", {postID, order: 1, data: [{...note, translation: "Hi"}]})
    assert.equal((await admin.get("notes/unverified?postID=" + postID))[0].translation, "Hi")
})

test("GET /api/note/list/unverified: lists pending requests for moderators", async () => {
    const {admin, alice} = await proposal()
    await alice.get("note/list/unverified", 403)
    assert.equal((await admin.get("note/list/unverified")).length, 1)
})

test("GET /api/note/history: scopes revisions by page", async () => {
    const admin = await client("diana")
    const postID = await post()
    await admin.post("note/save", {postID, order: 1, data: [note]})
    assert.deepEqual(await admin.get("note/history?postID=" + postID + "&order=2"), [])
    assert.equal((await admin.get("note/history?postID=" + postID + "&order=1"))[0].notes[0].translation, "Hello")
})

test("DELETE /api/note/history/delete: removes an older version", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const postID = await post()
    await admin.post("note/save", {postID, order: 1, data: [note]})
    await admin.put("note/save", {postID, order: 1, data: []})
    await checkDeletion(admin, editor, "note/history?postID=" + postID + "&order=1")
})

test("PUT /api/note/update: changes one field", async () => {
    const admin = await client("diana")
    const postID = await post()
    await admin.post("note/save", {postID, order: 1, data: [note]})
    const [{noteID}] = await admin.get("notes?postID=" + postID)
    await admin.put("note/update", {noteID, column: "translation", value: "Hey"})
    assert.equal((await admin.get("notes?postID=" + postID))[0].translation, "Hey")
})

test("GET /api/note/history: selects an earlier translation", async () => {
    const admin = await client("diana")
    const postID = await post()
    const path = "note/history?postID=" + postID + "&order=1"
    await admin.post("note/save", {postID, order: 1, data: [note]})
    await admin.put("note/save", {postID, order: 1, data: [{...note, translation: "Good morning"}]})
    const [, original] = await admin.get(path)
    const result = await admin.get(path + "&historyID=" + original.historyID)
    assert.deepEqual(result.map((h) => h.notes[0].translation), ["Hello"])
})