/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, rows, one} from "../Helpers.ts"

const topic = {title: "Spring drawing", content: "How do you paint a rose?", r18: false}

test("GET /api/notifications: delivers new messages", async (t) => {
    const alice = await client("alice")
    const bob = await client("bob")
    for (const recipients of [[], ["alice"], ["bob", "missing"]]) {
        await alice.post("message/create", {...topic, recipients}, 400)
    }
    assert.deepEqual(await rows("SELECT * FROM messages"), [])
    const reader = await bob.get("notifications")
    t.after(() => reader.cancel())
    const event = async () => {
        let buffer = ""
        while (!buffer.includes("\n\n")) {
            const {done, value} = await reader.read()
            assert.equal(done, false)
            buffer += value
        }
        return buffer
    }
    assert.match(await event(), /event: connected/)
    await alice.post("message/create", {...topic, recipients: ["bob"]})
    assert.match(await event(), /event: message\ndata: new message!/)
    assert.equal((await bob.get("search/messages?query=Spring"))[0].title, topic.title)
})

test("POST /api/message/softdelete: waits for both participants", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const outsider = await client("claire")
    const messageID = await alice.post("message/create", {...topic, recipients: ["bob"]})
    const url = "message?messageID=" + messageID
    const replies = "message/replies?messageID=" + messageID
    await outsider.get(url, 403)
    await outsider.get(replies, 403)
    await outsider.post("message/reply", {messageID, content: "Hello"}, 403)
    await bob.put("message/edit", {...topic, messageID}, 403)
    await alice.put("message/edit", {...topic, messageID, title: "Roses"})
    assert.equal((await bob.get(url)).title, "Roses")
    await bob.post("message/read", {messageID, forceRead: true})
    assert.equal((await one("SELECT read FROM \"message recipients\"")).read, true)
    await bob.post("message/reply", {messageID, content: "Try watercolor.", r18: false})
    const [reply] = await alice.get(replies)
    assert.equal(reply.creator, "bob")
    await alice.put("message/reply/edit", {...reply, content: "New answer"}, 403)
    await bob.put("message/reply/edit", {...reply, content: "Try ink."})
    assert.equal((await alice.get(replies))[0].content, "Try ink.")
    await bob.delete(`message/reply/delete?messageID=${messageID}&replyID=${reply.replyID}`)
    assert.deepEqual(await alice.get(replies), [])
    await alice.post("message/softdelete", {messageID})
    assert.equal((await bob.get(url)).messageID, messageID)
    await bob.post("message/softdelete", {messageID})
    assert.deepEqual(await rows("SELECT * FROM messages"), [])
})

test("POST /api/message/forward: revokes former recipients", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const claire = await client("claire")
    const messageID = await alice.post("message/create", {...topic, recipients: ["bob"]})
    const change = {messageID, recipients: ["claire"]}
    await bob.post("message/forward", change, 403)
    await alice.post("message/forward", change)
    await bob.get("message?messageID=" + messageID, 403)
    assert.equal((await claire.get("message?messageID=" + messageID)).title, topic.title)
    await claire.delete("message/deleteunread")
    assert.deepEqual(await claire.get("search/messages"), [])
    await alice.delete("message/delete?messageID=" + messageID)
    assert.deepEqual(await rows("SELECT * FROM \"message recipients\""), [])
})

const conversation = async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const messageID = await alice.post("message/create", {...topic, recipients: ["bob"]})
    const replies = () => alice.get("message/replies?messageID=" + messageID)
    const reply = async () => {
        await bob.post("message/reply", {messageID, content: "Hello", r18: false})
        return (await replies())[0]
    }
    return {alice, bob, messageID, replies, reply}
}

test("POST /api/message/create: delivers to two recipients", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const editor = await client("claire")
    const id = await alice.post("message/create", {...topic, recipients: ["bob", "claire"]})
    for (const api of [bob, editor]) assert.equal((await api.get("message?messageID=" + id)).title, topic.title)
})

test("PUT /api/message/edit: changes the subject", async () => {
    const {alice, messageID, bob} = await conversation()
    await alice.put("message/edit", {...topic, messageID, title: "Flowers"})
    assert.equal((await bob.get("message?messageID=" + messageID)).title, "Flowers")
})

test("GET /api/message: restricts reads to participants", async () => {
    const {messageID, bob} = await conversation()
    const editor = await client("claire")
    await editor.get("message?messageID=" + messageID, 403)
    assert.equal((await bob.get("message?messageID=" + messageID)).messageID, messageID)
})

test("DELETE /api/message/delete: removes recipients", async () => {
    const {alice, messageID} = await conversation()
    await alice.delete("message/delete?messageID=" + messageID)
    assert.deepEqual(await rows("SELECT * FROM \"message recipients\""), [])
})

test("POST /api/message/reply: credits the sender", async () => {
    const {reply} = await conversation()
    assert.equal((await reply()).creator, "bob")
})

test("GET /api/message/replies: returns the reply text", async () => {
    const {reply, replies} = await conversation()
    await reply()
    assert.equal((await replies())[0].content, "Hello")
})

test("PUT /api/message/reply/edit: updates the sender's reply", async () => {
    const {bob, reply, replies} = await conversation()
    await bob.put("message/reply/edit", {...await reply(), content: "Hi again"})
    assert.equal((await replies())[0].content, "Hi again")
})

test("DELETE /api/message/reply/delete: removes one reply", async () => {
    const {bob, reply, replies, messageID} = await conversation()
    const {replyID} = await reply()
    await bob.delete(`message/reply/delete?messageID=${messageID}&replyID=${replyID}`)
    assert.deepEqual(await replies(), [])
})

test("POST /api/message/read: marks a conversation read", async () => {
    const {bob, messageID} = await conversation()
    await bob.post("message/read", {messageID, forceRead: true})
    assert.equal(await bob.get("user/checkmail"), false)
})

test("POST /api/message/bulkread: marks read and unread", async () => {
    const {bob} = await conversation()
    for (const readStatus of [true, false]) {
        await bob.post("message/bulkread", {readStatus})
        assert.equal(await bob.get("user/checkmail"), !readStatus)
    }
})

test("DELETE /api/message/deleteunread: clears unread messages", async () => {
    const {bob} = await conversation()
    await bob.delete("message/deleteunread")
    assert.deepEqual(await bob.get("search/messages"), [])
})