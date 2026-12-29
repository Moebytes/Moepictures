/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {publish} from "./Media.ts"
import {png} from "../Uploads.ts"
import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post, rows, sql} from "../Helpers.ts"

const ids = (posts: {postID: string}[]) => posts.map((p) => p.postID)

test("GET /api/search/artists: finds matching categories", async () => {
    const guest = await client()
    const postID = await post(["alice", "flora", "garden"])
    for (const [tag, type, category] of [["alice", "artist", "artists"], ["flora", "character", "characters"], ["garden", "series", "series"]]) {
        await sql.tag.updateTag(tag, "type", type)
        const [result] = await guest.get("search/" + category + "?query=" + tag.slice(0, 3))
        assert.equal(result.type, type)
        assert.equal(result.posts[0].postID, postID)
    }
    assert.equal((await guest.get("user/uploads?username=alice&rating=all"))[0].postID, postID)
})

test("GET /api/search/posts: combines aliases, exclusions and paging", async () => {
    const alice = await client("alice")
    const first = await post(["spring", "blue"])
    const second = await post(["spring", "pink"])
    await post(["winter"])
    await rows("INSERT INTO aliases (tag, alias) VALUES ('spring', 'bloom')")
    const search = async (query: string) => ids(await alice.get("search/posts?sort=date&query=" + query))
    assert.deepEqual(await search("spring"), [second, first])
    assert.deepEqual(await search("spring blue"), [first])
    assert.deepEqual(await search("bloom -blue"), [second])
    assert.deepEqual(await search("spring&limit=1&offset=1"), [first])
    assert.deepEqual(await search("id:" + second), [second])
    await alice.post("user/blacklist", {blacklist: "pink"})
    assert.deepEqual(await search("spring"), [first])
})

test("GET /api/search/posts: rejects unavailable filters", async () => {
    const guest = await client()
    for (const key of ["type", "rating", "style", "sort"]) {
        assert.equal(await guest.get("search/posts?" + key + "=invalid", 400), "Invalid " + key)
    }
    await guest.get("search/posts?sort=hidden", 403)
    await guest.get("search/posts?sort=favorites", 403)
    await guest.get("search/posts?sort=bookmarks", 402)
    await guest.get("search/posts?rating=lewd", 403)
})

test("POST /api/search/similar: matches the original bytes", async (t) => {
    const {admin, postID} = await publish(t)
    assert.equal((await admin.post("search/similar", {bytes: [...png]}))[0].postID, postID)
})

test("GET /api/search/tags: matches a partial name", async () => {
    const guest = await client()
    await post(["rose", "garden"])
    assert.deepEqual((await guest.get("search/tags?query=ros")).map((t) => t.tag), ["rose"])
})

test("GET /api/search/characters: includes matching posts", async () => {
    const guest = await client()
    const id = await post(["flora"])
    await sql.tag.updateTag("flora", "type", "character")
    assert.equal((await guest.get("search/characters?query=flo"))[0].posts[0].postID, id)
})

test("GET /api/search/series: includes related posts", async () => {
    const guest = await client()
    const id = await post(["garden"])
    await sql.tag.updateTag("garden", "type", "series")
    assert.equal((await guest.get("search/series?query=gar"))[0].posts[0].postID, id)
})

test("GET /api/search/comments: finds matching text", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "Roses"})
    assert.equal((await alice.get("search/comments?query=Roses"))[0].comment, "Roses")
})

test("GET /api/search/notes: matches translated text", async () => {
    const admin = await client("diana")
    const postID = await post()
    const data = [{transcript: "Salut", translation: "Greetings", x: 2, y: 2, width: 20, height: 10, imageWidth: 64, imageHeight: 64, imageHash: "abc"}]
    await admin.post("note/save", {postID, order: 1, data})
    assert.equal((await admin.get("search/notes?query=Greetings")).length, 1)
})

test("GET /api/search/groups: finds a group by name", async () => {
    const admin = await client("diana")
    await admin.post("group", {name: "Flowers", postIDs: [await post()]})
    assert.equal((await admin.get("search/groups?query=flowers"))[0].slug, "flowers")
})

test("GET /api/search/threads: filters by topic", async () => {
    const alice = await client("alice")
    await alice.post("thread/create", {title: "Painting", content: "Try ink", r18: false})
    assert.equal((await alice.get("search/threads?query=Painting"))[0].title, "Painting")
})

test("GET /api/search/messages: limits results to participants", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    await alice.post("message/create", {title: "Painting", content: "Try ink", recipients: ["bob"]})
    assert.equal((await bob.get("search/messages?query=Painting"))[0].title, "Painting")
})

test("GET /api/search/reports: restricts moderator reports", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await alice.get("search/reports", 403)
    assert.deepEqual(await admin.get("search/reports"), [])
})

test("GET /api/search/posts: filters by media type", async () => {
    const guest = await client()
    const types = ["image", "comic", "video", "animation", "audio", "live2d", "model"]
    const posts = new Map<string, string>()
    for (const type of types) posts.set(type, await post(["rose"], {type}))
    for (const [type, id] of posts) {
        assert.deepEqual(ids(await guest.get("search/posts?type=" + type)), [id], type)
    }
})

test("GET /api/search/posts: filters by style", async () => {
    const guest = await client()
    const styles = ["2d", "3d", "pixel", "chibi", "daki", "sketch", "lineart", "promo"]
    for (const style of styles) {
        const id = await post()
        await sql.post.updatePost(id, "style", style)
        assert.deepEqual(ids(await guest.get("search/posts?style=" + style)), [id], style)
    }
})

test("GET /api/search/posts: shows children on request", async () => {
    const guest = await client()
    const parent = await post()
    const child = await post()
    await sql.post.insertChild(child, parent)
    await sql.post.updatePost(child, "parentID", parent)
    const path = "search/posts?sort=date"
    assert.deepEqual(ids(await guest.get(path)), [parent])
    assert.deepEqual(ids(await guest.get(path + "&showChildren=true")), [child, parent])
})

test("GET /api/search/posts: filters by favorite tags", async () => {
    const alice = await client("alice")
    const id = await post(["rose"])
    await post(["lily"])
    await alice.post("tagfavorite/toggle", {tag: "rose"})
    assert.deepEqual(ids(await alice.get("search/posts?favoriteMode=true")), [id])
})

test("GET /api/search/posts: sorts by tag count", async () => {
    const guest = await client()
    const first = await post(["rose"])
    const second = await post(["rose", "red"])
    const result = await guest.get("search/posts?sort=tagcount&withTags=true")
    assert.deepEqual(ids(result), [second, first])
    assert.deepEqual(result[0].tags.sort(), ["red", "rose"])
    assert.deepEqual(ids(await guest.get("search/posts?sort=reverse%20tagcount")), [first, second])
})

test("GET /api/search/posts: filters by rating", async () => {
    const alice = await client("alice")
    const cute = await post()
    const sexy = await post(["rose"], {rating: "sexy"})
    assert.deepEqual(ids(await alice.get("search/posts?rating=cute")), [cute])
    assert.deepEqual(ids(await alice.get("search/posts?rating=sexy")), [sexy])
})

test("GET /api/search/tags: sorts and pages by name", async () => {
    const guest = await client()
    await post(["rose", "iris", "lily"])
    const path = "search/tags?type=tag&limit=2&sort="
    assert.deepEqual((await guest.get(path + "alphabetic")).map((tag) => tag.tag), ["iris", "lily"])
    assert.deepEqual((await guest.get(path + "reverse%20alphabetic&offset=1")).map((tag) => tag.tag), ["lily", "iris"])
})

test("POST /api/search/similar: matches an exact file hash", async () => {
    const guest = await client()
    const id = await post()
    await rows("UPDATE images SET hash = md5($1::bytea) WHERE \"postID\" = $2", png, id)
    assert.deepEqual(ids(await guest.post("search/similar", {bytes: [...png], useMD5: true})), [id])
    assert.deepEqual(await guest.post("search/similar", {bytes: [1, 2, 3], useMD5: true}), [])
})

test("GET /api/search/posts: reverses date and image sorts", async () => {
    const premium = await client("claire")
    const first = await post()
    const second = await post()
    await rows("UPDATE images SET width = 128, size = 200 WHERE \"postID\" = $1", second)
    await rows(`UPDATE posts SET posted = '2025-01-01', bookmarks = 2 WHERE "postID" = $1`, first)
    await rows(`UPDATE posts SET posted = '2025-02-01', bookmarks = 4 WHERE "postID" = $1`, second)
    for (const sort of ["date", "posted", "bookmarks", "filesize", "aspectRatio"]) {
        assert.deepEqual(ids(await premium.get("search/posts?sort=" + sort)), [second, first], sort)
        assert.deepEqual(ids(await premium.get("search/posts?sort=reverse%20" + sort)), [first, second], sort)
    }
})

test("GET /api/search/posts: sorts moderator flags", async () => {
    const admin = await client("diana")
    const first = await post()
    const second = await post(["rose"], {private: true, hidden: true})
    await sql.post.updatePost(second, "locked", true)
    for (const sort of ["private", "hidden", "locked"]) {
        assert.deepEqual(ids(await admin.get("search/posts?sort=" + sort)), [second, first], sort)
        assert.deepEqual(ids(await admin.get("search/posts?sort=reverse%20" + sort)), [first, second], sort)
    }
})

test("GET /api/search/posts: isolates personal favorites", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const first = await post()
    const second = await post()
    await alice.post("favorite/update", {postID: first, favorited: true})
    await alice.post("favorite/update", {postID: second, favorited: true})
    assert.deepEqual(ids(await alice.get("search/posts?sort=favorites")), [second, first])
    assert.deepEqual(ids(await alice.get("search/posts?sort=reverse%20favorites")), [first, second])
    assert.deepEqual(await bob.get("search/posts?sort=favorites"), [])
    assert.deepEqual(ids(await bob.get("search/posts?query=favorites:alice&sort=date")), [second, first])
})

test("GET /api/search/posts: includes and excludes formats", async () => {
    const guest = await client()
    const pngID = await post()
    const jpgID = await post()
    await rows(`UPDATE images SET filename = 'flower.jpg' WHERE "postID" = $1`, jpgID)
    assert.deepEqual(ids(await guest.get("search/posts?query=format:png")), [pngID])
    assert.deepEqual(ids(await guest.get("search/posts?query=-format:png")), [jpgID])
})

test("GET /api/search/posts: restricts to one uploader", async () => {
    const guest = await client()
    const alice = await post()
    const bob = await post()
    await rows("UPDATE posts SET uploader = $1 WHERE \"postID\" = $2", "bob", bob)
    assert.deepEqual(ids(await guest.get("search/posts?query=user:alice")), [alice])
    assert.deepEqual(ids(await guest.get("search/posts?query=user:bob")), [bob])
})

test("GET /api/search/comments: pages in both directions", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "First flower"})
    await alice.post("comment/create", {postID, comment: "Second flower"})
    const path = "search/comments?query=flower&limit=1&sort="
    assert.equal((await alice.get(path + "date"))[0].comment, "Second flower")
    assert.equal((await alice.get(path + "reverse%20date"))[0].comment, "First flower")
    assert.equal((await alice.get(path + "date&offset=1"))[0].comment, "First flower")
})

test("GET /api/search/tags: filters by category", async () => {
    const guest = await client()
    const types = ["artist", "character", "series", "meta", "appearance", "outfit", "accessory", "action", "scenery", "tag"]
    for (const type of types) await sql.tag.insertTag("sample-" + type, type)
    for (const type of types) {
        const results = await guest.get("search/tags?query=sample&type=" + type)
        assert.deepEqual(results.map((item) => item.tag), ["sample-" + type], type)
    }
})