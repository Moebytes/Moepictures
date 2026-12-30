/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post, rows} from "../Helpers.ts"

const ids = (posts: {postID: string}[]) => posts.map((p) => p.postID)

test("POST /api/favgroup/update: enforces private membership", async () => {
    const owner = await client("claire")
    const alice = await client("alice")
    const postID = await post()
    const data = {postIDs: [postID], name: "Plants", isPrivate: true}
    await alice.post("favgroup/update", data, 402)
    await owner.post("favgroup/update", data)
    assert.equal((await owner.get("favgroups?postID=" + postID))[0].name, "Plants")
    await alice.get("favgroup?username=claire&name=plants", 403)
    await owner.put("favgroup/edit", {key: "Plants", name: "Flowers", isPrivate: false})
    const group = await alice.get("favgroup?username=claire&name=flowers")
    assert.deepEqual(group.posts.map((p) => p.postID), [postID])
    await owner.delete("favgroup/delete?name=flowers")
    assert.deepEqual(await owner.get("favgroups?postID=" + postID), [])
})

test("PUT /api/favgroup/reorder: preserves membership", async () => {
    const owner = await client("claire")
    const first = await post()
    const second = await post()
    const name = "Plants"
    const members = async () => (await owner.get("favgroup?username=claire&name=plants")).posts.map((p) => p.postID)
    await owner.post("favgroup/update", {postIDs: [first], name, isPrivate: false})
    await owner.put("favgroup/remap", {name, postIDs: [first, second]})
    assert.deepEqual((await members()).sort(), [first, second])
    await owner.put("favgroup/reorder", {name, posts: [{postID: second, order: 1}, {postID: first, order: 2}]})
    assert.deepEqual(await members(), [second, first])
    await owner.delete("favgroup/post/delete?name=plants&postID=" + second)
    assert.deepEqual(await members(), [first])
    await owner.delete("favgroup/post/delete?name=plants&postID=" + first)
    assert.deepEqual(await rows("SELECT * FROM favgroups"), [])
})

test("POST /api/favorite/update: ignores duplicate saves", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const postID = await post()
    for (let i = 0; i < 2; i++) await alice.post("favorite/update", {postID, favorited: true})
    assert.equal((await alice.get("favorite?postID=" + postID)).username, "alice")
    assert.equal(await bob.get("favorite?postID=" + postID), "")
    assert.deepEqual(ids(await bob.get("user/favorites?username=alice&rating=all")), [postID])
    await alice.post("user/favoritesprivacy")
    assert.deepEqual(await bob.get("user/favorites?username=alice&rating=all"), [])
    await bob.get("search/posts?query=favorites:alice", 403)
    await alice.post("favorite/toggle", {postID})
    assert.deepEqual(await rows("SELECT * FROM favorites"), [])
})

test("POST /api/tagfavorite/toggle: respects list privacy", async () => {
    await post()
    const alice = await client("alice")
    const guest = await client()
    await alice.post("tagfavorite/toggle", {tag: "flower"})
    assert.equal((await alice.get("tagfavorite?tag=flower")).tag, "flower")
    assert.equal((await guest.get("tagfavorites?username=alice"))[0].tag, "flower")
    await alice.post("user/tagfavoritesprivacy")
    assert.deepEqual(await guest.get("tagfavorites?username=alice"), [])
    assert.equal((await alice.get("tagfavorites")).length, 1)
    await alice.delete("tagfavorites/delete")
    assert.deepEqual(await alice.get("tagfavorites"), [])
})

const collection = async () => {
    const owner = await client("claire")
    const postID = await post()
    const name = "Flowers"
    await owner.post("favgroup/update", {name, postIDs: [postID], isPrivate: false})
    const read = () => owner.get("favgroup?username=claire&name=flowers")
    return {owner, postID, name, read}
}

test("PUT /api/favgroup/edit: rolls back privacy and name changes when the slug is taken", async () => {
    const {owner, postID, name, read} = await collection()
    await owner.post("favgroup/update", {name: "Plants", postIDs: [postID], isPrivate: false})
    await owner.put("favgroup/edit", {key: name, name: "Plants", isPrivate: true}, 400)
    const group = await read()
    assert.equal(group.name, name)
    assert.equal(group.private, false)
})

test("POST /api/favorite/toggle: adds and removes a favorite", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("favorite/toggle", {postID})
    assert.equal((await alice.get("favorite?postID=" + postID)).postID, postID)
    await alice.post("favorite/toggle", {postID})
    assert.equal(await alice.get("favorite?postID=" + postID), "")
})

test("GET /api/favorite: separates users", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const postID = await post()
    await alice.post("favorite/update", {postID, favorited: true})
    assert.equal(await bob.get("favorite?postID=" + postID), "")
    assert.equal((await alice.get("favorite?postID=" + postID)).username, "alice")
})

test("POST /api/favorite/update: clears an explicit favorite", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("favorite/update", {postID, favorited: true})
    await alice.post("favorite/update", {postID, favorited: false})
    assert.equal(await alice.get("favorite?postID=" + postID), "")
})

test("GET /api/favgroups: lists groups containing the post", async () => {
    const {owner, name, postID} = await collection()
    assert.equal((await owner.get("favgroups?postID=" + postID))[0].name, name)
})

test("GET /api/favgroup: resolves a public collection", async () => {
    const {postID} = await collection()
    const alice = await client("alice")
    const list = await alice.get("favgroup?username=claire&name=flowers")
    assert.equal(list.posts[0].postID, postID)
})

test("DELETE /api/favgroup/post/delete: removes an empty collection", async () => {
    const {owner, postID} = await collection()
    await owner.delete("favgroup/post/delete?name=flowers&postID=" + postID)
    assert.deepEqual(await owner.get("favgroups?postID=" + postID), [])
})

test("PUT /api/favgroup/edit: makes a group private", async () => {
    const {owner, name} = await collection()
    const alice = await client("alice")
    await owner.put("favgroup/edit", {key: name, name: "Hidden", isPrivate: true})
    await alice.get("favgroup?username=claire&name=hidden", 403)
    assert.equal((await owner.get("favgroup?username=claire&name=hidden")).name, "Hidden")
})

test("DELETE /api/favgroup/delete: clears membership", async () => {
    const {owner, postID} = await collection()
    await owner.delete("favgroup/delete?name=flowers")
    assert.deepEqual(await owner.get("favgroups?postID=" + postID), [])
})

test("PUT /api/favgroup/remap: replaces members", async () => {
    const {owner, name, read} = await collection()
    const replacement = await post()
    await owner.put("favgroup/remap", {name, postIDs: [replacement]})
    assert.deepEqual((await read()).posts.map((p) => p.postID), [replacement])
})

test("GET /api/tagfavorite: returns a saved tag", async () => {
    const alice = await client("alice")
    await post()
    await alice.post("tagfavorite/toggle", {tag: "flower"})
    assert.equal((await alice.get("tagfavorite?tag=flower")).tag, "flower")
})

test("GET /api/tagfavorites: lists the caller's tags", async () => {
    const alice = await client("alice")
    await post()
    await alice.post("tagfavorite/toggle", {tag: "flower"})
    assert.equal((await alice.get("tagfavorites"))[0].tag, "flower")
})

test("DELETE /api/tagfavorites/delete: clears the list", async () => {
    const alice = await client("alice")
    await post()
    await alice.post("tagfavorite/toggle", {tag: "flower"})
    await alice.delete("tagfavorites/delete")
    assert.deepEqual(await alice.get("tagfavorites"), [])
})