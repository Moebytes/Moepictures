/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test, type Context} from "../Test.ts"
import {client, rows, one, services} from "../Helpers.ts"
import {png, upload} from "../Uploads.ts"
import sharp from "sharp"
import {queue, publish, checkPages, second, seedTagImage} from "./Media.ts"

test("POST /api/post/upload: joins out-of-order chunks", async (t) => {
    const admin = await client("diana")
    const guest = await client()
    const classify = t.mock.method(services.util, "isAnime", async () => true)
    const body = await upload(admin)
    await admin.post("post/upload", body)
    assert.equal(classify.mock.callCount(), 1)
    assert.match(await admin.post("post/upload", body, 400), /Missing image chunk/)
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const result = await guest.get("post?postID=" + postID)
    assert.equal(result.title, "Garden")
    assert.ok(result.tags.includes("garden"))
    const [image] = result.images
    assert.equal(image.width, 48)
    assert.equal(image.height, 32)
    assert.equal(image.size, png.length)
    assert.equal((await guest.post("search/similar", {bytes: [...png]}))[0].postID, postID)
    const path = `/image/${postID}-1-${image.filename}`
    const url = path + "?hash=" + image.pixelHash
    await guest.get(path + "?hash=wrong", 404)
    assert.deepEqual((await guest.get(url)).bytes, png)
    const partial = await guest.request("GET", url, undefined, 206, {range: "bytes=3-15"})
    assert.equal(partial.headers.get("content-range"), `bytes 3-15/${png.length}`)
    assert.deepEqual(partial.bytes, png.subarray(3, 16))
    const storage = new URL(await admin.post("/storage", {link: "http://localhost" + url}))
    await guest.get(storage.pathname, 403)
    assert.deepEqual((await guest.get(storage.pathname + storage.search)).bytes, png)
    await admin.post("post/takedown", {postID})
    await guest.get(url, 404)
})

test("POST /api/post/upload: rejects missing or foreign chunks", async (t) => {
    const alice = await client("alice")
    const admin = await client("diana")
    await admin.post("post/image-chunk", new FormData(), 400)
    const body = await upload(alice)
    await alice.post("post/upload", body, 403)
    assert.match(await admin.post("post/upload", body, 400), /Missing image chunk/)
    const classify = t.mock.method(services.util, "isAnime", async () => false)
    assert.equal(await alice.post("post/upload/unverified", body, 400), "Invalid images")
    assert.equal(classify.mock.callCount(), 1)
    const malformed = await upload(admin, Buffer.from("invalid image"))
    assert.equal(await admin.post("post/upload", malformed, 400), "Invalid images")
    assert.deepEqual(await rows("SELECT * FROM posts"), [])
    assert.deepEqual(await rows("SELECT * FROM \"unverified posts\""), [])
})

test("POST /api/post/approve: publishes an appealed upload", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const alice = await client("alice")
    const guest = await client()
    const admin = await client("diana")
    await alice.post("post/upload/unverified", await upload(alice))
    const [pending] = await alice.get("post/pending")
    const {postID} = pending
    const url = "post/unverified?postID=" + postID
    await guest.get(url, 403)
    await alice.get("post/list/unverified", 403)
    assert.equal((await admin.get("post/list/unverified"))[0].postID, postID)
    const [image] = (await alice.get(url)).images
    const file = `/unverified/image/${postID}-1-${image.filename}`
    await guest.get(file, 404)
    assert.deepEqual((await alice.get(file)).bytes, png)
    await alice.post("post/approve", {postID}, 403)
    await admin.post("post/reject", {postID})
    assert.equal((await alice.get("post/rejected"))[0].postID, postID)
    await alice.post("post/appeal", {postID, reason: "Please review again"})
    assert.equal((await admin.get(url)).appealed, true)
    await admin.post("post/approve", {postID})
    assert.deepEqual(await alice.get("post/pending"), [])
    const published = await one("SELECT \"postID\", uploader, approver FROM posts")
    assert.equal(published.uploader, "alice")
    assert.equal(published.approver, "diana")
    assert.equal((await guest.get("tag?tag=alice")).type, "artist")
    assert.equal((await guest.get("tag?tag=garden")).description, "A garden")
    const [saved] = (await guest.get("post?postID=" + published.postID)).images
    assert.deepEqual((await guest.get(`/image/${published.postID}-1-${saved.filename}?hash=${saved.pixelHash}`)).bytes, png)
})

test("PUT /api/post/edit: restores archived bytes", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const editor = await client("claire")
    await admin.post("post/upload", await upload(admin))
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const replacement = await sharp(png).resize(36, 24).negate().png().toBuffer()
    await editor.put("post/edit", {...await upload(editor, replacement), postID}, 403)
    await admin.put("post/edit", {...await upload(admin, replacement), postID, source: {title: "Updated"}})
    const path = "post/history?postID=" + postID
    const firstEdit = await admin.get(path)
    assert.equal(firstEdit.length, 2)
    const [updated, original] = firstEdit
    assert.equal(original.imageChanged, false)
    assert.equal(original.title, "Garden")
    assert.equal(updated.title, "Updated")
    assert.notEqual(original.images[0], updated.images[0])
    assert.equal(updated.imageChanged, true)
    assert.match(original.images[0], /^history\/post\//)
    const archived = await admin.get("/" + original.images[0])
    assert.deepEqual(archived.bytes, png)
    assert.deepEqual((await admin.get("/" + updated.images[0])).bytes, replacement)
    const source = {title: original.title, artist: original.artist}
    await admin.put("post/edit", {...await upload(admin, archived.bytes), postID, source, noImageUpdate: true})
    const live = await editor.get("post?postID=" + postID)
    assert.equal(live.title, "Garden")
    const [image] = live.images
    assert.deepEqual((await editor.get(`/image/${postID}-1-${image.filename}?hash=${image.pixelHash}`)).bytes, png)
    const history = await editor.get(path)
    assert.equal(history.length, 3)
    assert.equal(history[0].imageChanged, true)
    assert.deepEqual((await editor.get("/" + history[1].images[0])).bytes, replacement)
    assert.deepEqual((await editor.get("/" + history[2].images[0])).bytes, png)
})

test("PUT /api/post/edit: preserves earlier upscales", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const large = await sharp(png).resize(96, 64).png().toBuffer()
    const body = await upload(admin)
    body.upscaledChunks = (await upload(admin, large)).imageChunks
    await admin.post("post/upload", body)
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const path = "post/history?postID=" + postID
    assert.deepEqual(await admin.get(path), [])
    await admin.put("post/quickedit", {postID, source: {title: "Spring"}})
    const initial = await admin.get(path)
    assert.deepEqual(initial.map((h) => h.title), ["Spring", "Garden"])
    assert.deepEqual(initial.map((h) => h.imageChanged), [false, false])
    const replacement = await sharp(png).negate().png().toBuffer()
    const edit = await upload(admin, replacement)
    const newLarge = await sharp(large).negate().png().toBuffer()
    edit.upscaledChunks = (await upload(admin, newLarge)).imageChunks
    await admin.put("post/edit", {...edit, postID})
    const history = await admin.get(path)
    assert.deepEqual(history.map((h) => h.imageChanged), [true, false, false])
    for (const [i, revision] of history.entries()) {
        assert.match(revision.images[0], /^history\/post\//)
        assert.match(revision.upscaledImages[0], /^history\/post\//)
        assert.deepEqual((await admin.get("/" + revision.images[0])).bytes, i === 0 ? replacement : png)
        assert.deepEqual((await admin.get("/" + revision.upscaledImages[0] + "?upscaled=true")).bytes, i === 0 ? newLarge : large)
    }
    await admin.delete(`post/history/delete?postID=${postID}&historyID=${history[1].historyID}`)
    assert.deepEqual((await admin.get("/" + history[2].images[0])).bytes, png)
})

test("POST /api/post/upload: archives replaced tag images", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    await seedTagImage()
    const replacement = await sharp(png).composite([{input: await sharp(png).resize(20, 16).negate().png().toBuffer(),
        top: 0, left: 0}]).png().toBuffer()
    const body = await upload(admin)
    body.tags = ["iris"]
    body.newTags = [{tag: "iris", image: "iris.png", ext: "png", bytes: [...replacement]}]
    await admin.post("post/upload", body)
    const history = await admin.get("tag/history?tag=iris")
    assert.deepEqual(history.map((h) => h.imageChanged), [true, false])
    assert.deepEqual((await admin.get("/" + history[1].image)).bytes, png)
    assert.deepEqual((await admin.get("/" + history[0].image)).bytes, replacement)
    assert.deepEqual((await admin.get("/tag/iris.png")).bytes, replacement)
    await admin.post("post/upload", {...await upload(admin), tags: ["iris"], newTags: []})
    assert.equal((await admin.get("tag?tag=iris")).image, "iris.png")
    assert.equal((await admin.get("tag/history?tag=iris")).length, 2)
})

test("PUT /api/post/edit: preserves identical images", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const contributor = await client("claire")
    await admin.post("post/upload", await upload(admin))
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const original = await admin.get("post?postID=" + postID)
    await contributor.put("post/edit", {...await upload(contributor), postID, source: {title: "Spring"}})
    const history = await admin.get("post/history?postID=" + postID)
    assert.deepEqual(history.map((h) => h.title), ["Spring", "Garden"])
    assert.deepEqual(history.map((h) => h.imageChanged), [false, false])
    assert.deepEqual(history.map((h) => h.hasOriginal), [true, true])
    const edited = await admin.get("post?postID=" + postID)
    assert.equal(edited.images[0].imageID, original.images[0].imageID)
})

test("POST /api/post/approve: archives files before cleanup", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const alice = await client("alice")
    await admin.post("post/upload", await upload(admin))
    const {postID} = await one("SELECT \"postID\" FROM posts")
    const replacement = await sharp(png).negate().png().toBuffer()
    await alice.put("post/edit/unverified", {...await upload(alice, replacement), postID, reason: "New version"})
    const review = await one("SELECT \"postID\" FROM \"unverified posts\" WHERE \"originalID\" = $1", postID)
    await admin.post("post/approve", review)
    const history = await admin.get("post/history?postID=" + postID)
    assert.deepEqual(history.map((h) => h.user.username), ["alice", "diana"])
    assert.deepEqual(history.map((h) => h.imageChanged), [true, false])
    assert.deepEqual((await admin.get("/" + history[1].images[0])).bytes, png)
    assert.deepEqual((await admin.get("/" + history[0].images[0])).bytes, replacement)
    assert.deepEqual(await rows("SELECT * FROM \"unverified posts\""), [])
})

test("POST /api/post/split: moves the second page", async (t) => {
    const {admin, postID} = await publish(t, true)
    await admin.post("post/split", {postID, order: 2})
    const child = await one("SELECT \"postID\" FROM posts WHERE \"parentID\" = $1", postID)
    await checkPages(admin, postID, [png])
    await checkPages(admin, child.postID, [second])
})

test("POST /api/post/flip: reverses parent and child", async (t) => {
    const {admin, postID} = await publish(t, true)
    await admin.post("post/split", {postID, order: 2})
    const child = await one("SELECT \"postID\" FROM posts WHERE \"parentID\" = $1", postID)
    await checkPages(admin, postID, [png])
    await checkPages(admin, child.postID, [second])
    for (const [parentID, id] of [[child.postID, postID], [postID, child.postID]]) {
        await admin.post("post/flip", {postID: parentID})
        assert.equal((await admin.get("post?postID=" + parentID)).parentID, null)
        assert.equal((await admin.get("post?postID=" + id)).parentID, parentID)
        assert.equal((await admin.get("post/children?postID=" + parentID))[0].postID, id)
    }
})

test("POST /api/post/join: restores split pages in order", async (t) => {
    const {admin, postID} = await publish(t, true)
    await admin.post("post/split", {postID, order: 2})
    const child = await one("SELECT \"postID\" FROM posts WHERE \"parentID\" = $1", postID)
    await checkPages(admin, postID, [png])
    await checkPages(admin, child.postID, [second])
    await admin.post("post/join", {postID, nested: false})
    assert.deepEqual(await rows("SELECT \"postID\" FROM posts"), [{postID}])
    await checkPages(admin, postID, [png, second])
})

const splitGroups = async (t: Context) => {
    const {admin, postID} = await publish(t, true)
    const lookup = t.mock.method(services.sources, "sourceLookup", async () => ({
        rating: "cute", source: {source: "https://example.org/art/123", title: "Flowers"}
    }))
    t.mock.method(services.tags, "tagLookup", async () => ({
        type: "image", rating: "cute", style: "2d", artists: [{tag: "alice"}], characters: [], series: [],
        tags: ["garden"], meta: [], newTags: []
    }))
    await admin.post("post/split-groups", {postID, order: null})
    assert.deepEqual(Buffer.from(lookup.mock.calls[0].arguments[0]!.bytes), second)
    const {slug} = await one("SELECT slug FROM groups")
    const {posts} = await admin.get("group?name=" + slug)
    assert.equal(posts.length, 2)
    assert.equal(posts[0].postID, postID)
    assert.equal((await admin.get("post?postID=" + posts[1].postID)).title, "Flowers")
    await checkPages(admin, postID, [png])
    await checkPages(admin, posts[1].postID, [second])
    return {admin, postID}
}

test("POST /api/post/join-groups: removes the empty group", async (t) => {
    const {admin, postID} = await splitGroups(t)
    await admin.post("post/join-groups", {postID, allGroups: true})
    await checkPages(admin, postID, [png, second])
    assert.deepEqual(await rows("SELECT \"postID\" FROM posts"), [{postID}])
    assert.deepEqual(await rows("SELECT * FROM groups"), [])
})

test("POST /api/post/image-chunk: accepts multipart data", async () => {
    const admin = await client("diana")
    await admin.post("post/image-chunk", new FormData(), 400)
    const {imageChunks} = await upload(admin)
    assert.deepEqual(imageChunks.map((chunk) => chunk.index), [2, 1])
})

test("POST /api/post/upload/unverified: queues a submission", async (t) => {
    const {alice, postID} = await queue(t)
    assert.equal((await alice.get("post/pending"))[0].postID, postID)
    assert.deepEqual(await rows("SELECT * FROM posts"), [])
})

test("PUT /api/post/edit/unverified: preserves the published image", async (t) => {
    const {admin, postID} = await publish(t)
    const alice = await client("alice")
    await alice.put("post/edit/unverified", {...await upload(alice, second), postID, reason: "Correction"})
    await checkPages(admin, postID, [png])
    assert.equal((await one("SELECT \"originalID\" FROM \"unverified posts\"")).originalID, postID)
})

test("POST /api/post/reject: moves an upload to rejected", async (t) => {
    const {alice, postID} = await queue(t)
    const admin = await client("diana")
    await admin.post("post/reject", {postID})
    assert.equal((await alice.get("post/rejected"))[0].postID, postID)
})

test("POST /api/post/split-groups: separates pages into a group", async (t) => {
    await splitGroups(t)
})