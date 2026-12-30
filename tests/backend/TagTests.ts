/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {seedTagImage} from "./Media.ts"
import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post, rows, services, sql} from "../Helpers.ts"
import {png} from "../Uploads.ts"
import {checkDeletion} from "./History.ts"
import sharp from "sharp"

test("PUT /api/tag/edit: records aliases and two initial versions", async () => {
    const postID = await post(["peony", "garden"])
    const contributor = await client("claire")
    const alice = await client("alice")
    const edit = {tag: "peony", description: "A spring flower", aliases: ["paeonia"], reason: "Add synonym"}
    await alice.put("tag/edit", edit, 403)
    await contributor.put("tag/edit", {...edit, key: "garden"}, 400)
    assert.equal((await alice.get("tag?tag=peony")).description, null)
    await contributor.put("tag/edit", edit)
    assert.equal((await alice.get("tag?tag=paeonia")).description, edit.description)
    assert.equal((await alice.get("tag/aliases?aliases=paeonia"))[0].tag, "peony")
    assert.equal((await alice.get("search/posts?query=paeonia"))[0].postID, postID)
    const history = await alice.get("tag/history?tag=peony")
    assert.deepEqual(history.map((h) => h.description), [edit.description, null])
    assert.deepEqual(history.map((h) => h.imageChanged), [false, false])
    assert.equal(Number((await contributor.get("user/edit/counts")).tagEdits), 1)
    await sql.tag.bulkInsertImplications("peony", ["garden"])
    assert.deepEqual(await alice.get("tag/related?tag=garden"), ["peony"])
})

test("POST /api/tag/aliasto/undo: restores notes and prior mappings", async () => {
    const id = await post(["violet"])
    const admin = await client("diana")
    await post(["flower"])
    await sql.tag.bulkInsertAliases("violet", ["viola"])
    await sql.tag.bulkInsertImplications("violet", ["flower"])
    await admin.put("tag/insert", {tag: "purple", type: "tag", description: "Purple color"})
    const both = await post(["violet", "purple"])
    await rows(`INSERT INTO notes ("postID", "characterTag") VALUES ($1, 'violet'), ($1, 'purple')`, both)
    await admin.post("tag/aliasto", {tag: "violet", aliasTo: "purple", reason: "Duplicate"})
    assert.deepEqual((await admin.get("post?postID=" + id)).tags, ["purple"])
    assert.equal((await admin.get("tag?tag=violet")).tag, "purple")
    const characters = async () => (await rows("SELECT \"characterTag\" FROM notes ORDER BY \"noteID\"")).map((n) => n.characterTag)
    assert.deepEqual(await characters(), ["purple", "purple"])
    const [change] = await admin.get("alias/history")
    await admin.post("tag/aliasto/undo", {historyID: change.historyID})
    assert.deepEqual((await admin.get("post?postID=" + id)).tags, ["violet"])
    assert.deepEqual((await admin.get("post?postID=" + both)).tags.sort(), ["purple", "violet"])
    assert.deepEqual(await characters(), ["violet", "purple"])
    assert.equal((await admin.get("tag?tag=viola")).tag, "violet")
    assert.deepEqual(await admin.get("tag/related?tag=flower"), ["violet"])
    const [undo] = await admin.get("alias/history")
    assert.equal(undo.type, "undo alias")
    await admin.post("tag/aliasto", {tag: undo.source, aliasTo: undo.target})
    assert.deepEqual((await admin.get("post?postID=" + id)).tags, ["purple"])
    assert.deepEqual((await admin.get("alias/history")).map((h) => h.type), ["alias", "undo alias", "alias"])
})

test("PUT /api/tag/blocktags: hides and unblocks tags", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    const tag = "rose"
    await admin.put("tag/insert", {tag, type: "tag"})
    await admin.put("tag/update", {tag, column: "hidden", value: true})
    assert.deepEqual(await alice.get("tag/list?tags=rose"), [])
    assert.equal((await admin.get("tag/list?tags=rose"))[0].tag, tag)
    await alice.put("tag/blocktags", {tags: [tag]}, 403)
    await admin.put("tag/blocktags", {tags: [tag]})
    assert.deepEqual(await admin.get("tag/blockedtags"), [tag])
    await admin.put("tag/unblocktags", {tags: [tag]})
    assert.deepEqual(await admin.get("tag/blockedtags"), [])
    await admin.delete("tag/delete?tag=rose")
    assert.equal(await admin.get("tag?tag=rose"), "")
})

test("GET /api/tag/counts: matches compressed results", async () => {
    const guest = await client()
    const id = await post(["flower", "purple"])
    await post(["flower"])
    const counts = await guest.get("tag/counts?tags=flower")
    assert.equal(Number(counts[0].count), 2)
    assert.deepEqual(await guest.get("tag/counts?tags=flower&compress=true"), counts)
    assert.equal((await guest.get("tag?tag=purple")).tag, "purple")
    assert.deepEqual((await guest.get("post/tags?postID=" + id)).map((t) => t.tag).sort(), ["flower", "purple"])
    await rows("DELETE FROM \"tag map\" WHERE \"postID\" = $1", id)
    assert.equal(Number((await guest.get("tag/counts?tags=flower"))[0].count), 1)
    assert.deepEqual((await guest.get("search/tags?query=flow")).map((t) => t.tag), ["flower"])
})

test("POST /api/tag/takedown: hides only matching posts", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    const postID = await post(["garden"])
    const other = await post(["city"])
    await alice.post("tag/takedown", {tag: "garden"}, 403)
    for (const hidden of [true, false]) {
        await admin.post("tag/takedown", {tag: "garden"})
        assert.equal((await sql.tag.tag("garden"))!.banned, hidden)
        assert.equal((await sql.post.post(postID))!.hidden, hidden)
        assert.ok(!(await sql.post.post(other))!.hidden)
    }
})

test("PUT /api/tag/edit: restores names and aliases", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const postID = await post(["rose"])
    await editor.put("tag/edit", {tag: "rose", description: "A flower", aliases: ["rosa"]})
    await admin.put("tag/edit", {tag: "rose", key: "red-rose", description: "Red", aliases: ["red-flower"], pixivTags: ["red"]})
    const [current, prior] = await editor.get("tag/history?tag=red-rose")
    assert.equal(current.key, "red-rose")
    assert.equal(prior.key, "rose")
    const {tag, key, type, aliases, description, implications, pixivTags} = prior
    await admin.put("tag/edit", {tag, key, type, aliases, description, implications, pixivTags, image: ["delete"]})
    const live = await editor.get("tag?tag=rosa")
    assert.equal(live.tag, "rose")
    assert.equal(live.description, "A flower")
    assert.deepEqual(live.pixivTags ?? [], [])
    assert.equal(await editor.get("tag?tag=red-flower"), "")
    assert.deepEqual((await editor.get("post?postID=" + postID)).tags, ["rose"])
    const path = "tag/history?tag=rose"
    const history = await editor.get(path)
    assert.deepEqual(history.slice(0, 3).map((h) => h.key), ["rose", "red-rose", "rose"])
    assert.deepEqual(history[0].aliases, ["rosa"])
    await checkDeletion(admin, editor, path)
})

test("POST /api/tag/implication/undo: preserves existing tags", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const id = await post(["rose"])
    const alreadyTagged = await post(["rose", "flower"])
    await admin.put("tag/edit", {tag: "rose", implications: ["flower"]})
    const [change] = await admin.get("alias/history")
    assert.equal(change.type, "implication")
    assert.deepEqual((await admin.get("post?postID=" + id)).tags.sort(), ["flower", "rose"])
    await editor.post("tag/implication/undo", {historyID: change.historyID}, 403)
    await admin.post("tag/implication/undo", {historyID: change.historyID})
    assert.deepEqual((await admin.get("post?postID=" + id)).tags, ["rose"])
    assert.deepEqual((await admin.get("post?postID=" + alreadyTagged)).tags.sort(), ["flower", "rose"])
    assert.deepEqual(await admin.get("tag/related?tag=flower"), [])
    const [undo] = await admin.get("alias/history")
    assert.equal(undo.type, "undo implication")
    await admin.post("tag/implication/redo", {historyID: undo.historyID})
    assert.deepEqual(await admin.get("tag/related?tag=flower"), ["rose"])
    assert.deepEqual((await admin.get("post?postID=" + id)).tags.sort(), ["flower", "rose"])
    assert.equal((await admin.get("alias/history"))[0].type, "implication")
})

test("POST /api/tag/massimply: reverses only new mappings", async () => {
    const admin = await client("diana")
    const first = await post(["red-rose"])
    const second = await post(["red-rose", "plant"])
    await admin.post("tag/massimply", {wildcard: "red-*", implyTo: "plant"})
    const [change] = await admin.get("alias/history")
    assert.deepEqual(change.affectedPosts, [first])
    await admin.post("tag/implication/undo", {historyID: change.historyID})
    assert.deepEqual((await admin.get("post?postID=" + first)).tags, ["red-rose"])
    assert.deepEqual((await admin.get("post?postID=" + second)).tags.sort(), ["plant", "red-rose"])
    await admin.delete("alias/history/delete?type=implication&historyID=" + change.historyID)
    assert.deepEqual((await admin.get("alias/history")).map((h) => h.type), ["undo implication"])
})

test("PUT /api/tag/edit: archives both images on first edit", async () => {
    const admin = await client("diana")
    const hash = await seedTagImage()
    const path = "tag/history?tag=iris"
    assert.deepEqual(await admin.get(path), [])
    const replacement = await sharp(png).negate().jpeg().toBuffer()
    await admin.put("tag/edit", {tag: "iris", image: [...replacement], description: "Replacement"})
    const history = await admin.get(path)
    assert.deepEqual(history.map((h) => h.description), ["Replacement", "Original"])
    assert.deepEqual(history.map((h) => h.imageChanged), [true, false])
    assert.deepEqual(history.map((h) => h.user.username), ["diana", "alice"])
    assert.deepEqual(history.map((h) => h.imageHash), [services.util.md5(replacement), hash])
    const [current, old] = history
    assert.match(old.image!, /^history\/tag\/iris\/1\/iris\.png$/)
    assert.deepEqual((await admin.get("/" + current.image)).bytes, replacement)
    const archived = (await admin.get("/" + old.image)).bytes
    assert.deepEqual(archived, png)
    await admin.put("tag/edit", {tag: old.tag, image: [...archived], description: old.description})
    const live = await admin.get("tag?tag=iris")
    assert.equal(live.imageHash, hash)
    assert.deepEqual((await admin.get("/tag/" + live.image)).bytes, png)
    const reverted = await admin.get(path)
    assert.equal(reverted.length, 3)
    assert.equal(reverted[0].imageChanged, true)
    assert.deepEqual((await admin.get("/" + reverted[1].image)).bytes, replacement)
})

test("PUT /api/tag/edit: preserves files through rename and removal", async () => {
    const admin = await client("diana")
    await seedTagImage()
    await admin.put("tag/edit", {tag: "iris", description: "Revised"})
    const initial = await admin.get("tag/history?tag=iris")
    assert.deepEqual(initial.map((h) => h.image), ["iris.png", "iris.png"])
    const replacement = await sharp(png).negate().png().toBuffer()
    await admin.put("tag/edit", {tag: "iris", key: "blue-iris", image: [...replacement]})
    const path = "tag/history?tag=blue-iris"
    const history = await admin.get(path)
    assert.deepEqual(history.map((h) => h.imageChanged), [true, false, false])
    for (const [i, revision] of history.entries()) {
        assert.match(revision.image!, /^history\/tag\/blue-iris\//)
        assert.deepEqual((await admin.get("/" + revision.image)).bytes, i === 0 ? replacement : png)
    }
    await admin.delete("tag/history/delete?tag=blue-iris&historyID=" + history[1].historyID)
    assert.deepEqual((await admin.get("/" + history[2].image)).bytes, png)
    await admin.put("tag/edit", {tag: "blue-iris", image: ["delete"]})
    const [deleted, previous] = await admin.get(path)
    assert.equal(deleted.image, null)
    assert.equal(deleted.imageChanged, true)
    assert.deepEqual((await admin.get("/" + previous.image)).bytes, replacement)
})

test("GET /api/tag: resolves an alias", async () => {
    const guest = await client()
    await post()
    await sql.tag.bulkInsertAliases("flower", ["bloom"])
    assert.equal((await guest.get("tag?tag=bloom")).tag, "flower")
})

test("GET /api/tag/related: finds incoming implications", async () => {
    const guest = await client()
    await post(["iris", "flower"])
    await sql.tag.bulkInsertImplications("iris", ["flower"])
    assert.deepEqual(await guest.get("tag/related?tag=flower"), ["iris"])
})

test("GET /api/tag/list: filters by name", async () => {
    const guest = await client()
    await post(["iris", "flower"])
    assert.deepEqual((await guest.get("tag/list?tags=iris")).map((t) => t.tag), ["iris"])
})

test("GET /api/tag/aliases: resolves existing aliases", async () => {
    const guest = await client()
    await post()
    await sql.tag.bulkInsertAliases("flower", ["bloom"])
    assert.equal((await guest.get("tag/aliases?aliases=bloom"))[0].tag, "flower")
})

test("DELETE /api/tag/delete: removes an unused tag", async () => {
    const admin = await client("diana")
    await admin.put("tag/insert", {tag: "iris", type: "tag"})
    await admin.delete("tag/delete?tag=iris")
    assert.equal(await admin.get("tag?tag=iris"), "")
})

test("POST /api/tag/aliasto: moves existing posts", async () => {
    const admin = await client("diana")
    const id = await post(["iris"])
    await post()
    await admin.post("tag/aliasto", {tag: "iris", aliasTo: "flower"})
    assert.deepEqual((await admin.get("post?postID=" + id)).tags, ["flower"])
})

test("POST /api/tag/implication/redo: restores the implication", async () => {
    const admin = await client("diana")
    await post(["rose"])
    await post()
    await admin.put("tag/edit", {tag: "rose", implications: ["flower"]})
    const path = "alias/history"
    await admin.post("tag/implication/undo", {historyID: (await admin.get(path))[0].historyID})
    await admin.post("tag/implication/redo", {historyID: (await admin.get(path))[0].historyID})
    assert.deepEqual(await admin.get("tag/related?tag=flower"), ["rose"])
})

test("GET /api/tag/list/unverified: restricts the review queue", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await alice.get("tag/list/unverified", 403)
    assert.deepEqual(await admin.get("tag/list/unverified"), [])
})

test("GET /api/tag/history: returns the original and first edit", async () => {
    const admin = await client("diana")
    await post()
    await admin.put("tag/edit", {tag: "flower", description: "Plant"})
    assert.deepEqual((await admin.get("tag/history?tag=flower")).map((h) => h.description), ["Plant", null])
})

test("DELETE /api/tag/history/delete: rejects the latest revision", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    await post()
    await admin.put("tag/edit", {tag: "flower", description: "Plant"})
    await checkDeletion(admin, editor, "tag/history?tag=flower")
})

test("GET /api/alias/history: identifies the source and target", async () => {
    const admin = await client("diana")
    await post(["iris"])
    await post()
    await admin.post("tag/aliasto", {tag: "iris", aliasTo: "flower"})
    const [row] = await admin.get("alias/history")
    assert.deepEqual([row.source, row.target], ["iris", "flower"])
})

test("DELETE /api/alias/history/delete: removes a specific change", async () => {
    const admin = await client("diana")
    await post(["iris"])
    await post()
    await admin.put("tag/edit", {tag: "iris", implications: ["flower"]})
    const [change] = await admin.get("alias/history")
    await admin.delete("alias/history/delete?type=implication&historyID=" + change.historyID)
    assert.deepEqual(await admin.get("alias/history"), [])
})

test("PUT /api/tag/unblocktags: clears a blocked tag", async () => {
    const admin = await client("diana")
    const tags = ["rose"]
    await admin.put("tag/blocktags", {tags})
    await admin.put("tag/unblocktags", {tags})
    assert.deepEqual(await admin.get("tag/blockedtags"), [])
})

test("GET /api/tag/blockedtags: lists blocked tags", async () => {
    const admin = await client("diana")
    await admin.put("tag/blocktags", {tags: ["rose"]})
    assert.deepEqual(await admin.get("tag/blockedtags"), ["rose"])
})

test("PUT /api/tag/update: hides a tag from public lists", async () => {
    const admin = await client("diana")
    const guest = await client()
    await post()
    await admin.put("tag/update", {tag: "flower", column: "hidden", value: true})
    assert.deepEqual(await guest.get("tag/list?tags=flower"), [])
})

test("PUT /api/tag/insert: creates an artist", async () => {
    const admin = await client("diana")
    await admin.put("tag/insert", {tag: "iris", type: "artist", description: "Artist"})
    assert.equal((await admin.get("tag?tag=iris")).type, "artist")
})

test("POST /api/tag/delete/request: queues a request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower"}
    await alice.post("tag/delete/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("tag/delete/request/list")).length, 1)
})

test("GET /api/tag/delete/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower"}
    await alice.post("tag/delete/request", {...data, reason: "Needs review"})
    await alice.get("tag/delete/request/list", 403)
    assert.equal((await admin.get("tag/delete/request/list")).length, 1)
})

test("POST /api/tag/delete/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower"}
    await alice.post("tag/delete/request", {...data, reason: "Needs review"})
    const [request] = await admin.get("tag/delete/request/list")
    const resolution = {...data, username: "alice", requestID: request.requestID, accepted: false}
    await alice.post("tag/delete/request/fulfill", resolution, 403)
    await admin.post("tag/delete/request/fulfill", resolution)
    assert.deepEqual(await admin.get("tag/delete/request/list"), [])
})

test("POST /api/tag/edit/request: queues a request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower", description: "Edited", r18: false}
    await alice.post("tag/edit/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("tag/edit/request/list")).length, 1)
})

test("GET /api/tag/edit/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower", description: "Edited", r18: false}
    await alice.post("tag/edit/request", {...data, reason: "Needs review"})
    await alice.get("tag/edit/request/list", 403)
    assert.equal((await admin.get("tag/edit/request/list")).length, 1)
})

test("POST /api/tag/edit/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower", description: "Edited", r18: false}
    await alice.post("tag/edit/request", {...data, reason: "Needs review"})
    const [request] = await admin.get("tag/edit/request/list")
    const resolution = {...data, username: "alice", requestID: request.requestID, accepted: false}
    await alice.post("tag/edit/request/fulfill", resolution, 403)
    await admin.post("tag/edit/request/fulfill", resolution)
    assert.deepEqual(await admin.get("tag/edit/request/list"), [])
})

test("POST /api/tag/aliasto/request: queues a request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower", aliasTo: "rose"}
    await alice.post("tag/aliasto/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("tag/aliasto/request/list")).length, 1)
})

test("GET /api/tag/aliasto/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower", aliasTo: "rose"}
    await alice.post("tag/aliasto/request", {...data, reason: "Needs review"})
    await alice.get("tag/aliasto/request/list", 403)
    assert.equal((await admin.get("tag/aliasto/request/list")).length, 1)
})

test("POST /api/tag/aliasto/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await post(["flower", "rose"])
    const data = {tag: "flower", aliasTo: "rose"}
    await alice.post("tag/aliasto/request", {...data, reason: "Needs review"})
    const [request] = await admin.get("tag/aliasto/request/list")
    const resolution = {...data, username: "alice", requestID: request.requestID, accepted: false}
    await alice.post("tag/aliasto/request/fulfill", resolution, 403)
    await admin.post("tag/aliasto/request/fulfill", resolution)
    assert.deepEqual(await admin.get("tag/aliasto/request/list"), [])
})

test("GET /api/tag/history: selects a prior revision", async () => {
    const editor = await client("claire")
    await post(["rose"])
    const path = "tag/history?tag=rose"
    await editor.put("tag/edit", {tag: "rose", description: "First description"})
    const [, original] = await editor.get(path)
    const selected = await editor.get(path + "&historyID=" + original.historyID)
    assert.deepEqual(selected.map((h) => h.description), [null])
    assert.deepEqual((await editor.get("tag/history?username=claire")).map((h) => h.description), ["First description"])
})