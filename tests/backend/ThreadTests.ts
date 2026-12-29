/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, sql} from "../Helpers.ts"

const topic = {title: "Spring drawing", content: "How do you paint a rose?", r18: false}

test("POST /api/thread/reply: updates counts and respects locks", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const admin = await client("diana")
    const threadID = await alice.post("thread/create", topic)
    assert.equal((await alice.session()).postCount, 1)
    const edit = {...topic, threadID, title: "Spring painting"}
    await bob.put("thread/edit", edit, 403)
    await alice.put("thread/edit", edit)
    assert.equal((await bob.get("search/threads?query=painting"))[0].title, edit.title)
    await bob.post("thread/read", {threadID, forceRead: true})
    assert.equal((await sql.thread.getRead(threadID, "bob"))!.read, true)
    const reply = {threadID, content: "Start with a sketch.", r18: false}
    await bob.post("thread/reply", reply)
    assert.equal((await bob.session()).postCount, 1)
    const [{replyID}] = await alice.get("thread/replies?threadID=" + threadID)
    await alice.put("reply/edit", {...reply, replyID}, 403)
    await bob.put("reply/edit", {...reply, replyID, content: "Start with a pencil."})
    assert.equal((await alice.get("reply?replyID=" + replyID)).content, "Start with a pencil.")
    await bob.post("thread/sticky", {threadID}, 403)
    await admin.post("thread/sticky", {threadID})
    await admin.post("thread/lock", {threadID})
    assert.equal((await bob.get("thread?threadID=" + threadID)).sticky, true)
    assert.equal(await bob.post("thread/reply", reply, 400), "Thread is locked")
    await bob.delete(`reply/delete?threadID=${threadID}&replyID=${replyID}`)
    assert.equal((await bob.session()).postCount, 0)
    assert.equal((await alice.get("thread?threadID=" + threadID)).updater, "alice")
    await bob.delete("thread/delete?threadID=" + threadID, 403)
    await alice.delete("thread/delete?threadID=" + threadID)
    assert.equal((await alice.session()).postCount, 0)
})

test("POST /api/thread/report: separates thread and reply reports", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const admin = await client("diana")
    const threadID = await alice.post("thread/create", topic)
    await alice.post("thread/reply", {threadID, content: "What about the leaves?", r18: false})
    const [{replyID}] = await bob.get("thread/replies?threadID=" + threadID)
    await bob.post("thread/report", {threadID, reason: "Duplicate"})
    await bob.post("reply/report", {replyID, reason: "Duplicate"})
    const reports = await admin.get("search/reports")
    assert.deepEqual(reports.map((r) => r.type).sort(), ["reply", "thread"])
    for (const report of reports) {
        const path = report.type + "/report/fulfill"
        await bob.post(path, report, 403)
        await admin.post(path, {...report, accepted: false})
    }
    assert.deepEqual(await admin.get("search/reports"), [])
})

const discussion = async () => {
    const alice = await client("alice")
    const threadID = await alice.post("thread/create", topic)
    const replies = () => alice.get("thread/replies?threadID=" + threadID)
    const reply = async () => {
        await alice.post("thread/reply", {threadID, content: "Try ink", r18: false})
        return (await replies())[0]
    }
    return {alice, threadID, reply, replies}
}

test("POST /api/thread/create: counts the author's topic", async () => {
    const alice = await client("alice")
    const id = await alice.post("thread/create", topic)
    assert.equal((await alice.get("thread?threadID=" + id)).title, topic.title)
    assert.equal((await alice.session()).postCount, 1)
})

test("GET /api/thread: returns topic content", async () => {
    const {alice, threadID} = await discussion()
    assert.equal((await alice.get("thread?threadID=" + threadID)).content, topic.content)
})

test("PUT /api/thread/edit: updates the title", async () => {
    const {alice, threadID} = await discussion()
    await alice.put("thread/edit", {...topic, threadID, title: "Art"})
    assert.equal((await alice.get("thread?threadID=" + threadID)).title, "Art")
})

test("DELETE /api/thread/delete: decrements post count", async () => {
    const {alice, threadID} = await discussion()
    await alice.delete("thread/delete?threadID=" + threadID)
    assert.equal((await alice.session()).postCount, 0)
})

test("POST /api/thread/sticky: pins and unpins", async () => {
    const {alice, threadID} = await discussion()
    const admin = await client("diana")
    for (const sticky of [true, false]) {
        await admin.post("thread/sticky", {threadID})
        assert.equal((await alice.get("thread?threadID=" + threadID)).sticky, sticky)
    }
})

test("POST /api/thread/lock: prevents replies", async () => {
    const {alice, threadID} = await discussion()
    const admin = await client("diana")
    await admin.post("thread/lock", {threadID})
    assert.equal(await alice.post("thread/reply", {...topic, threadID}, 400), "Thread is locked")
})

test("GET /api/thread/replies: lists topic replies", async () => {
    const {replies, reply} = await discussion()
    await reply()
    assert.equal((await replies())[0].content, "Try ink")
})

test("GET /api/reply: finds one reply", async () => {
    const {alice, reply} = await discussion()
    const {replyID} = await reply()
    assert.equal((await alice.get("reply?replyID=" + replyID)).content, "Try ink")
})

test("PUT /api/reply/edit: changes reply text", async () => {
    const {alice, reply, replies} = await discussion()
    await alice.put("reply/edit", {...await reply(), content: "New answer"})
    assert.equal((await replies())[0].content, "New answer")
})

test("DELETE /api/reply/delete: removes a reply", async () => {
    const {alice, threadID, reply, replies} = await discussion()
    const {replyID} = await reply()
    await alice.delete(`reply/delete?threadID=${threadID}&replyID=${replyID}`)
    assert.deepEqual(await replies(), [])
})

test("POST /api/thread/read: records a read marker", async () => {
    const {threadID} = await discussion()
    const bob = await client("bob")
    await bob.post("thread/read", {threadID, forceRead: true})
    assert.equal((await sql.thread.getRead(threadID, "bob"))!.read, true)
})

test("POST /api/reply/report: queues a reply report", async () => {
    const {reply} = await discussion()
    const bob = await client("bob")
    const admin = await client("diana")
    const {replyID} = await reply()
    await bob.post("reply/report", {replyID, reason: "Spam"})
    assert.equal((await admin.get("search/reports"))[0].type, "reply")
})

test("POST /api/reply/report/fulfill: dismisses a reply report", async () => {
    const {reply} = await discussion()
    const bob = await client("bob")
    const admin = await client("diana")
    const {replyID} = await reply()
    await bob.post("reply/report", {replyID, reason: "Spam"})
    const [report] = await admin.get("search/reports")
    await admin.post("reply/report/fulfill", {...report, accepted: false})
    assert.deepEqual(await admin.get("search/reports"), [])
})

test("POST /api/thread/report/fulfill: dismisses a topic report", async () => {
    const {threadID} = await discussion()
    const bob = await client("bob")
    const admin = await client("diana")
    await bob.post("thread/report", {threadID, reason: "Spam"})
    const [report] = await admin.get("search/reports")
    await admin.post("thread/report/fulfill", {...report, accepted: false})
    assert.deepEqual(await admin.get("search/reports"), [])
})