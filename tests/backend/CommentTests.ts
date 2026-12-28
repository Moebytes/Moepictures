/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post} from "../Helpers.ts"

const createComment = async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "Garden"})
    const [{commentID}] = await alice.get("post/comments?postID=" + postID)
    return {alice, postID, commentID}
}

test("GET /api/comment: returns the author and text", async () => {
    const {alice, commentID} = await createComment()
    const value = await alice.get("comment?commentID=" + commentID)
    assert.equal(value.comment, "Garden")
    assert.equal(value.username, "alice")
})

test("POST /api/comment/create: publishes on the selected post", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "Bright flowers"})
    const [item] = await alice.get("post/comments?postID=" + postID)
    assert.equal(item.comment, "Bright flowers")
    assert.equal(item.postID, postID)
})

test("POST /api/comment/create: rejects oversized text", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "x".repeat(1001)}, 400)
    assert.deepEqual(await alice.get("post/comments?postID=" + postID), [])
})

test("PUT /api/comment/edit: restricts edits to the author", async () => {
    const {alice, commentID} = await createComment()
    const bob = await client("bob")
    const edit = {commentID, comment: "Updated"}
    await bob.put("comment/edit", edit, 400)
    assert.equal((await bob.get("comment?commentID=" + commentID)).comment, "Garden")
    await alice.put("comment/edit", edit)
    assert.equal((await bob.get("comment?commentID=" + commentID)).comment, edit.comment)
    assert.equal((await bob.get("search/comments?query=Updated"))[0].commentID, commentID)
})

test("DELETE /api/comment/delete: removes the author's comment", async () => {
    const {alice, postID, commentID} = await createComment()
    const bob = await client("bob")
    await bob.delete("comment/delete?commentID=" + commentID, 403)
    await alice.delete("comment/delete?commentID=" + commentID)
    assert.deepEqual(await alice.get("post/comments?postID=" + postID), [])
})

test("POST /api/comment/report: records the reporter", async () => {
    const {commentID} = await createComment()
    const bob = await client("bob")
    const admin = await client("diana")
    await bob.post("comment/report", {commentID, reason: "Spam"})
    await bob.get("search/reports", 403)
    assert.equal((await admin.get("search/reports"))[0].reporter, "bob")
})

test("POST /api/comment/report/fulfill: dismisses without deleting", async () => {
    const {alice, postID, commentID} = await createComment()
    const bob = await client("bob")
    const admin = await client("diana")
    await bob.post("comment/report", {commentID, reason: "Spam"})
    const [report] = await admin.get("search/reports")
    await admin.post("comment/report/fulfill", {...report, username: "alice", id: postID, accepted: false})
    assert.deepEqual(await admin.get("search/reports"), [])
    assert.equal((await alice.get("comment?commentID=" + commentID)).comment, "Garden")
})

test("POST /api/comment/report/fulfill: notifies both users", async () => {
    const {alice, postID, commentID} = await createComment()
    const bob = await client("bob")
    const admin = await client("diana")
    await bob.post("comment/report", {commentID, reason: "Spam"})
    const [report] = await admin.get("search/reports")
    await admin.delete("comment/delete?commentID=" + commentID)
    await admin.post("comment/report/fulfill", {...report, username: "alice", id: postID, accepted: true})
    assert.deepEqual(await admin.get("search/reports"), [])
    assert.equal(await bob.get("user/checkmail"), true)
    assert.equal(await alice.get("user/checkmail"), true)
})