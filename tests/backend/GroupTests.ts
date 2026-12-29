/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post, rows} from "../Helpers.ts"
import {checkDeletion} from "./History.ts"

test("PUT /api/group/reorder: rejects duplicate positions", async () => {
    const contributor = await client("claire")
    const admin = await client("diana")
    const first = await post()
    const second = await post()
    await contributor.post("group", {postIDs: [first, second], name: "Garden"})
    const group = await contributor.get("group?name=garden")
    assert.equal(group.posts.length, 2)
    const slug = group.slug
    const posts = [{postID: second, order: 1}, {postID: first, order: 2}]
    await contributor.put("group/reorder", {slug, posts: [posts[0], posts[0]]}, 400)
    await contributor.put("group/reorder", {slug, posts: [posts[1]]}, 400)
    await contributor.put("group/reorder", {slug, posts})
    await contributor.put("group/edit", {slug, name: "Spring", description: "Garden plants", reason: "Rename"})
    const edited = await admin.get("group?name=spring")
    assert.equal(edited.groupID, group.groupID)
    assert.deepEqual(edited.posts.map((p) => p.postID), [second, first])
    assert.ok((await admin.get("group/history?slug=spring")).some((h) => h.slug === slug))
    await contributor.delete("group/delete?slug=spring", 403)
    await admin.delete("group/delete?slug=spring")
    assert.deepEqual(await rows("SELECT * FROM \"group map\""), [])
})

test("POST /api/group/edit/request/fulfill: keeps dismissed changes out", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post()
    const slug = "plants"
    await admin.post("group", {postIDs: [postID], name: "Plants"})
    for (const action of ["edit", "delete", "post/delete"]) {
        const path = "group/" + action + "/request"
        const list = action === "edit" ? "group/edit/request/list" : "group/delete/request/list"
        await alice.post(path, {slug, reason: "Review", name: "Trees", description: "Trees", removalItems: [{slug, postID}]})
        assert.equal((await admin.get(list)).length, 1)
        await admin.post(path + "/fulfill", {username: "alice", slug, postID, accepted: false})
        assert.deepEqual(await admin.get(list), [])
    }
    assert.equal((await alice.get("group?name=plants")).posts[0].postID, postID)
    await admin.delete("group/post/delete?name=plants&postID=" + postID)
    assert.deepEqual(await rows("SELECT * FROM groups"), [])
})

test("PUT /api/group/edit: restores the slug and order", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const ids = [await post(), await post()]
    await editor.post("group", {postIDs: ids, name: "Garden"})
    await editor.put("group/edit", {slug: "garden", name: "Garden", description: "Original"})
    await editor.put("group/reorder", {slug: "garden", posts: [{postID: ids[1], order: 1}, {postID: ids[0], order: 2}]})
    await editor.put("group/edit", {slug: "garden", name: "Summer", description: "Updated"})
    const [current, , prior] = await admin.get("group/history?slug=summer")
    assert.equal(prior.description, "Original")
    assert.deepEqual(current.posts.map((p) => p.postID), ids.toReversed())
    await admin.put("group/reorder", {slug: current.slug, posts: prior.posts})
    await admin.put("group/edit", {slug: current.slug, name: prior.name, description: prior.description})
    const group = await editor.get("group?name=garden")
    assert.equal(group.groupID, current.groupID)
    assert.equal(group.description, "Original")
    assert.deepEqual(group.posts.map((p) => p.postID), ids)
    const path = "group/history?slug=garden"
    const [latest, reorder, previous] = await editor.get(path)
    assert.deepEqual(latest.posts, prior.posts)
    assert.equal(reorder.orderChanged, true)
    assert.equal(previous.historyID, current.historyID)
    await editor.post("group", {postIDs: ids, name: "Other"})
    await editor.put("group/edit", {slug: "other", name: "Other", description: "Independent"})
    const [other] = await editor.get("group/history?slug=other")
    await admin.delete("group/history/delete?slug=garden&historyID=" + other.historyID, 400)
    await checkDeletion(admin, editor, path)
})

test("PUT /api/group/remap: restores previous members", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const first = await post()
    const second = await post()
    const third = await post()
    const slug = "garden"
    await editor.post("group", {postIDs: [first, second], name: "Garden"})
    const update = {slug, column: "description", value: "Curated"}
    await editor.put("group/update", update, 403)
    await admin.put("group/update", update)
    await editor.put("group/remap", {slug, postIDs: [second, third]})
    const [current, prior] = await admin.get("group/history?slug=garden")
    assert.deepEqual(current.addedPosts, [third])
    assert.deepEqual(current.removedPosts, [first])
    assert.equal(current.description, "Curated")
    assert.equal(prior.description, null)
    await editor.put("group/remap", {slug, postIDs: prior.posts.map((p) => p.postID)})
    const restored = await editor.get("group?name=garden")
    assert.deepEqual(restored.posts.map((p) => p.postID), [first, second])
})

const groupFixture = async () => {
    const admin = await client("diana")
    const postID = await post()
    const slug = "garden"
    await admin.post("group", {name: "Garden", postIDs: [postID]})
    return {admin, postID, slug}
}

test("POST /api/group: creates a collection", async () => {
    const {admin, postID} = await groupFixture()
    assert.equal((await admin.get("group?name=garden")).posts[0].postID, postID)
})

test("GET /api/group: reads the title by slug", async () => {
    const {admin} = await groupFixture()
    assert.equal((await admin.get("group?name=garden")).name, "Garden")
})

test("DELETE /api/group/delete: restricts removal to admins", async () => {
    const {admin} = await groupFixture()
    const alice = await client("alice")
    await alice.delete("group/delete?slug=garden", 403)
    await admin.delete("group/delete?slug=garden")
    assert.deepEqual(await rows("SELECT * FROM groups"), [])
})

test("GET /api/groups: lists groups by post", async () => {
    const {admin, postID} = await groupFixture()
    assert.equal((await admin.get("groups?postID=" + postID))[0].slug, "garden")
})

test("GET /api/groups/list: selects matching slugs", async () => {
    const {admin} = await groupFixture()
    assert.equal((await admin.get("groups/list?slugs=garden"))[0].name, "Garden")
})

test("DELETE /api/group/post/delete: removes the last member", async () => {
    const {admin, postID} = await groupFixture()
    await admin.delete("group/post/delete?name=garden&postID=" + postID)
    assert.deepEqual(await rows("SELECT * FROM groups"), [])
})

test("GET /api/group/history: retains the earlier title", async () => {
    const {admin, slug} = await groupFixture()
    await admin.put("group/edit", {slug, name: "Spring"})
    const [current, prior] = await admin.get("group/history?slug=spring")
    assert.equal(current.name, "Spring")
    assert.equal(prior.name, "Garden")
})

test("DELETE /api/group/history/delete: protects the latest version", async () => {
    const {admin, slug} = await groupFixture()
    const editor = await client("claire")
    await admin.put("group/edit", {slug, name: "Spring"})
    await checkDeletion(admin, editor, "group/history?slug=spring")
})

test("PUT /api/group/update: sets the description", async () => {
    const {admin, slug} = await groupFixture()
    await admin.put("group/update", {slug, column: "description", value: "Plants"})
    assert.equal((await admin.get("group?name=garden")).description, "Plants")
})

test("POST /api/group/request: queues a request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post(["flower", "rose"])
    const data = {name: "Plants", postIDs: [postID]}
    await alice.post("group/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("group/request/list")).length, 1)
})

test("GET /api/group/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post(["flower", "rose"])
    const data = {name: "Plants", postIDs: [postID]}
    await alice.post("group/request", {...data, reason: "Needs review"})
    await alice.get("group/request/list", 403)
    assert.equal((await admin.get("group/request/list")).length, 1)
})

test("POST /api/group/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post(["flower", "rose"])
    const data = {name: "Plants", postIDs: [postID]}
    await alice.post("group/request", {...data, reason: "Needs review"})
    const [request] = await admin.get("group/request/list")
    const resolution = {...data, username: "alice", requestID: request.requestID, accepted: false}
    await alice.post("group/request/fulfill", resolution, 403)
    await admin.post("group/request/fulfill", resolution)
    assert.deepEqual(await admin.get("group/request/list"), [])
})

test("POST /api/group/delete/request: queues a request", async () => {
    const alice = await client("alice")
    const {admin, slug} = await groupFixture()
    const data = {slug, name: "Garden"}
    await alice.post("group/delete/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("group/delete/request/list")).length, 1)
})

test("GET /api/group/delete/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const {admin, slug} = await groupFixture()
    const data = {slug, name: "Garden"}
    await alice.post("group/delete/request", {...data, reason: "Needs review"})
    await alice.get("group/delete/request/list", 403)
    assert.equal((await admin.get("group/delete/request/list")).length, 1)
})

test("POST /api/group/delete/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const {admin, postID, slug} = await groupFixture()
    const data = {slug, name: "Garden"}
    await alice.post("group/delete/request", {...data, reason: "Needs review"})
    const resolution = {username: "alice", slug, postID, accepted: false}
    await alice.post("group/delete/request/fulfill", resolution, 403)
    await admin.post("group/delete/request/fulfill", resolution)
    assert.deepEqual(await admin.get("group/delete/request/list"), [])
})

test("POST /api/group/post/delete/request: queues a request", async () => {
    const alice = await client("alice")
    const {admin, postID, slug} = await groupFixture()
    const data = {slug, removalItems: [{slug, postID}]}
    await alice.post("group/post/delete/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("group/delete/request/list")).length, 1)
})

test("POST /api/group/post/delete/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const {admin, postID, slug} = await groupFixture()
    const data = {slug, removalItems: [{slug, postID}]}
    await alice.post("group/post/delete/request", {...data, reason: "Needs review"})
    const resolution = {username: "alice", slug, postID, accepted: false}
    await alice.post("group/post/delete/request/fulfill", resolution, 403)
    await admin.post("group/post/delete/request/fulfill", resolution)
    assert.deepEqual(await admin.get("group/delete/request/list"), [])
})

test("POST /api/group/edit/request: queues a request", async () => {
    const alice = await client("alice")
    const {admin, slug} = await groupFixture()
    const data = {slug, name: "Flowers", description: "Plants"}
    await alice.post("group/edit/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("group/edit/request/list")).length, 1)
})

test("GET /api/group/edit/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const {admin, slug} = await groupFixture()
    const data = {slug, name: "Flowers", description: "Plants"}
    await alice.post("group/edit/request", {...data, reason: "Needs review"})
    await alice.get("group/edit/request/list", 403)
    assert.equal((await admin.get("group/edit/request/list")).length, 1)
})

test("GET /api/group/history: selects a revision by ID", async () => {
    const {admin, slug} = await groupFixture()
    await admin.put("group/edit", {slug, name: "Spring"})
    const path = "group/history?slug=spring"
    const [, original] = await admin.get(path)
    const result = await admin.get(path + "&historyID=" + original.historyID)
    assert.deepEqual(result.map((h) => h.name), ["Garden"])
})