/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test, type Context} from "../Test.ts"
import {type Client, client, post, rows, one, services, sql} from "../Helpers.ts"
import {png, upload} from "../Uploads.ts"
import {checkDeletion} from "./History.ts"
import {readFile, writeFile} from "fs/promises"
import sharp from "sharp"
import {createRequire} from "module"
import {queue, publish, checkPages, second} from "./Media.ts"

const ids = (posts: {postID: string}[]) => posts.map((p) => p.postID)

test("GET /api/post/children: returns linked posts", async () => {
    const alice = await client("alice")
    const parent = await post()
    const child = await post()
    await sql.post.insertChild(child, parent)
    await sql.post.updatePost(child, "parentID", parent)
    assert.equal((await alice.get("post/children?postID=" + parent))[0].post.postID, child)
    assert.equal((await alice.get("post/parent?postID=" + child)).post.postID, parent)
    await sql.report.insertRedirect(parent, "old-title")
    assert.equal((await alice.get("post/redirects?postID=" + parent)).length, 1)
    await alice.post("group", {name: "Family", postIDs: [parent, child]})
    for (const path of ["groups?postID=" + child, "groups/list?slugs=family", "search/groups?query=family"]) {
        assert.equal((await alice.get(path))[0].slug, "family", path)
    }
})

test("GET /api/posts: filters restricted posts", async () => {
    const guest = await client()
    const visible = await post()
    const hidden = await post(["flower"], {hidden: true})
    const restricted = await post(["flower"], {rating: "lewd"})
    const privateID = await post(["flower"], {private: true})
    await guest.get("post?postID=" + hidden, 404)
    await guest.get("post?postID=" + restricted, 404)
    await guest.get("post?postID=" + privateID, 403)
    await guest.get("post?postID=999", 404)
    const query = [visible, hidden, restricted, privateID].map((id) => "postIDs=" + id).join("&")
    assert.deepEqual(ids(await guest.get("posts?" + query)), [visible])
    assert.deepEqual(ids(await guest.get("search/posts?sort=date&query=flower")), [visible])
    const admin = await client("diana")
    assert.equal((await admin.get("post?postID=" + hidden)).hidden, true)
    assert.equal((await admin.get("post?postID=" + privateID)).private, true)
})

test("DELETE /api/post/delete: hides posts until restored", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post()
    const url = "post?postID=" + postID
    assert.equal((await alice.get(url)).locked, false)
    await alice.delete("post/delete?postID=" + postID, 403)
    await admin.delete("post/delete?postID=" + postID)
    assert.deepEqual(await alice.get("search/posts?query=id:" + postID), [])
    assert.ok((await sql.post.post(postID))!.deletionDate)
    await admin.put("post/undelete", {postID})
    assert.equal((await alice.get(url)).deleted, false)
    assert.deepEqual(ids(await alice.get("search/posts?query=id:" + postID)), [postID])
})

test("POST /api/post/view: deduplicates repeat views", async () => {
    const premium = await client("claire")
    const alice = await client("alice")
    const postID = await post()
    await alice.post("post/view", {postID}, 402)
    await premium.post("post/view", {postID})
    await premium.post("post/view", {postID})
    assert.deepEqual((await premium.get("user/history?sort=date")).map((h) => h.postID), [postID])
})

test("PUT /api/post/quickedit: records both initial versions", async () => {
    const alice = await client("alice")
    const contributor = await client("claire")
    const postID = await post()
    const edit = {postID, source: {title: "Summer", artist: "Alice"}, reason: "Title correction"}
    await alice.put("post/quickedit", edit, 403)
    await contributor.put("post/quickedit", {...edit, type: "image", rating: "cute", style: "2d", tags: ["bad_tag"]}, 400)
    assert.equal((await alice.get("post?postID=" + postID)).title, "Spring")
    await contributor.put("post/quickedit", edit)
    assert.equal((await alice.get("post?postID=" + postID)).title, "Summer")
    const history = await contributor.get("post/history?postID=" + postID)
    assert.deepEqual(history.map((h) => h.title), ["Summer", "Spring"])
    assert.deepEqual(history.map((h) => h.imageChanged), [false, false])
    assert.equal(history[1].user.username, "alice")
    assert.equal(history.find((h) => h.title === "Summer").user.username, "claire")
})

test("PUT /api/post/addtags: resolves aliases and implications", async () => {
    const admin = await client("diana")
    const guest = await client()
    const postID = await post()
    await sql.tag.insertTag("rose", "tag")
    await sql.tag.insertTag("plant", "tag")
    await sql.tag.bulkInsertAliases("rose", ["roses"])
    await sql.tag.bulkInsertImplications("rose", ["plant"])
    await admin.put("post/addtags", {postID, tags: ["roses"]})
    const updated = await guest.get("post?postID=" + postID)
    assert.deepEqual(updated.tags.sort(), ["flower", "plant", "rose"])
    await admin.put("post/removetags", {postID, tags: ["roses", "plant"]})
    assert.deepEqual((await guest.get("post?postID=" + postID)).tags, ["flower"])
})

test("DELETE /api/post/emptybin: keeps active posts", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    const postID = await post()
    const keep = await post()
    await admin.delete("post/delete?postID=" + postID)
    await alice.delete("post/emptybin", 403)
    assert.equal((await sql.post.post(postID))!.deleted, true)
    await admin.delete("post/emptybin")
    assert.deepEqual(await rows("SELECT \"postID\" FROM posts"), [{postID: keep}])
})

test("PUT /api/post/quickedit: restores tags and groups", async () => {
    const editor = await client("claire")
    const admin = await client("diana")
    const postID = await post()
    const path = "post/history?postID=" + postID
    const first = {postID, type: "image", rating: "cute", style: "2d", artists: ["iris"],
        characters: ["flora"], series: ["spring"], tags: ["rose", "garden"],
        tagGroups: [{name: "Plants", tags: ["rose", "garden"]}]}
    await editor.put("post/quickedit", first)
    await editor.put("post/quickedit", {...first, artists: ["other"], tags: ["lily"], tagGroups: []})
    const [current, prior] = await admin.get(path)
    assert.deepEqual(current.tags, ["lily"])
    assert.deepEqual(prior.artists, first.artists)
    assert.deepEqual(prior.tagGroups.map(({name, tags}) => ({name, tags: tags.toSorted()})),
        [{name: "Plants", tags: ["garden", "rose"]}])
    const {type, rating, style, artists, characters, series, tags, tagGroups} = prior
    await admin.put("post/quickedit", {postID, type, rating, style, artists, characters, series, tags, tagGroups})
    const restored = await editor.get("post?postID=" + postID)
    assert.deepEqual(restored.tags.sort(), ["flora", "garden", "iris", "rose", "spring"])
    assert.deepEqual(restored.tagGroups, [{postID, name: "Plants", tags: ["garden", "rose"]}])
    const history = await editor.get(path)
    assert.equal(history.length, 4)
    assert.equal(history[0].user.username, "diana")
    assert.deepEqual(history[0].removedTags.sort(), ["lily", "other"])
    assert.equal(history[1].historyID, current.historyID)
    await checkDeletion(admin, editor, path)
})

test("PUT /api/image/source: preserves links across revisions", async () => {
    const admin = await client("diana")
    const postID = await post()
    const [{imageID}] = (await admin.get("post?postID=" + postID)).images
    const path = "post/history?postID=" + postID
    const links = {imageID, altSource: "https://example.org/art", directLink: "https://example.org/art.png"}
    await admin.put("image/source", links)
    const history = await admin.get(path)
    assert.deepEqual(history.map((h) => h.user.username), ["diana", "alice"])
    assert.deepEqual(history.map((h) => h.imageSources), [{"1": links.altSource}, {}])
    assert.deepEqual(history.map((h) => h.imageLinks), [{"1": links.directLink}, {}])
    await admin.put("image/source", {...links, altSource: "https://example.org/new"})
    const edited = await admin.get(path)
    assert.equal(edited.length, 3)
    assert.deepEqual(edited[1].imageSources, history[0].imageSources)
    assert.deepEqual(edited[0].imageLinks, history[0].imageLinks)
})

test("POST /api/post/sourcefile: replaces the download", async () => {
    const postID = await post()
    const admin = await client("diana")
    const alice = await client("alice")
    const source = (name: string, text: string) => {
        const form = new FormData()
        form.set("postID", postID)
        form.set("file", new Blob([text]), name)
        return form
    }
    await alice.post("post/sourcefile", source("art.psd", "original"), 403)
    const original = await admin.post("post/sourcefile", source("art.psd", "original"))
    const link = (file: {filekey: string}) => `post/sourcefile?postID=${postID}&filekey=${file.filekey}`
    const download = await alice.get(link(original))
    assert.equal(download.bytes.toString(), "original")
    assert.equal(download.headers.get("cache-control"), "private, no-store")
    const updated = await admin.post("post/sourcefile", source("art.clip", "edited"))
    await alice.get(link(original), 404)
    assert.deepEqual((await alice.get("post?postID=" + postID)).attachments, [updated])
    await admin.delete(link(updated))
    await alice.get(link(updated), 404)
    assert.equal((await alice.get("post?postID=" + postID)).attachments, undefined)
    assert.equal((await one("SELECT attachments FROM posts")).attachments, null)
})

test("PUT /api/post/undelete/unverified: restores a rejected upload", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const alice = await client("alice")
    const bob = await client("bob")
    const admin = await client("diana")
    await alice.post("post/upload/unverified", await upload(alice))
    const [{postID}] = await alice.get("post/pending")
    await admin.post("post/reject", {postID})
    await alice.put("post/undelete/unverified", {postID}, 403)
    await admin.put("post/undelete/unverified", {postID})
    const [restored] = await alice.get("post/pending")
    assert.equal(restored.postID, postID)
    assert.equal(restored.deletionDate, null)
    assert.deepEqual(await alice.get("post/rejected"), [])
    const remove = "post/delete/unverified?postID=" + postID
    await bob.delete(remove, 403)
    await alice.delete(remove)
    assert.deepEqual(await alice.get("post/pending"), [])
    assert.deepEqual(await rows("SELECT * FROM \"unverified posts\""), [])
})

test("PUT /api/post/quickedit: isolates pending parent links", async (t) => {
    const {postID} = await queue(t)
    const admin = await client("diana")
    const published = await post()
    assert.equal(postID, published)
    const parentID = await post()
    await admin.put("post/quickedit", {postID, parentID, unverified: true, type: "image", rating: "cute", style: "2d"})
    assert.equal((await admin.get("post/parent/unverified?postID=" + postID)).parentID, parentID)
    assert.equal(await admin.get("post/parent?postID=" + published), "")
})

test("PUT /api/post/quickedit/unverified: defers history until approval", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const alice = await client("alice")
    await admin.post("post/upload", await upload(admin))
    const {postID} = await one("SELECT \"postID\" FROM posts")
    await alice.put("post/quickedit/unverified", {postID, type: "image", rating: "cute", style: "2d",
        source: {title: "Autumn"}, reason: "Correct title"})
    const pending = await one("SELECT * FROM \"unverified posts\"")
    assert.equal(pending.originalID, postID)
    assert.equal(pending.updater, "alice")
    assert.equal(pending.imageChanged, false)
    assert.equal(pending.title, "Autumn")
    assert.equal((await alice.get("post?postID=" + postID)).title, "Garden")
    assert.deepEqual(await admin.get("post/history?postID=" + postID), [])
    await admin.post("post/approve", {postID: pending.postID})
    const history = await admin.get("post/history?postID=" + postID)
    assert.deepEqual(history.map((entry) => entry.title), ["Autumn", "Garden"])
    assert.equal(history[0].imageChanged, false)
    assert.equal((await alice.get("post?postID=" + postID)).title, "Autumn")
})

test("GET /api/post/children/unverified: hides pending data", async () => {
    const admin = await client("diana")
    const guest = await client()
    await guest.get("notes/unverified?postID=100", 403)
    assert.deepEqual(await admin.get("post/children/unverified?postID=100"), [])
    assert.equal(await admin.get("post/parent/unverified?postID=100"), "")
})

test("POST /api/post/metadata: reads the selected page", async (t) => {
    const {admin, postID} = await publish(t, true)
    const meta = await admin.post("post/metadata", {postID, order: 2})
    assert.equal(meta.format, "png")
    assert.deepEqual([meta.width, meta.height, meta.size], [36, 24, second.length])
})

const customThumbnail = async (admin: Client, postID: string) => {
    const custom = await sharp(png).resize(10, 10).jpeg().toBuffer()
    const thumbnails = [{order: 2, thumbnailExt: "jpg", thumbnail: "data:image/jpeg;base64," + custom.toString("base64")}]
    await admin.put("post/thumbnail", {postID, thumbnails})
    const getThumb = async () => {
        const {images} = await admin.get("post?postID=" + postID)
        const path = "thumbnail/image/" + images[1].thumbnail
        const buffer = await services.files.getFile(path, false, false)
        const {format, width, height} = await sharp(buffer).metadata()
        return {path, format, width, height}
    }
    const thumb = await getThumb()
    assert.deepEqual([thumb.format, thumb.width, thumb.height], ["jpeg", 750, 750])
    return {thumb, getThumb}
}

test("POST /api/thumbnail/regenerate: replaces a custom thumbnail", async (t) => {
    const {admin, postID} = await publish(t, true)

    const {thumb, getThumb} = await customThumbnail(admin, postID)
    await admin.post("thumbnail/regenerate", {postID})
    const regenerated = await getThumb()
    assert.deepEqual([regenerated.format, regenerated.width, regenerated.height], ["webp", 750, 500])
    assert.equal((await services.files.getFile(thumb.path, false, false)).length, 0)
    await checkPages(admin, postID, [png, second])
})

const upscalePending = async (t: Context) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const waifu: typeof import("waifu2x").default = createRequire(import.meta.url)("waifu2x").default
    const resize = t.mock.method(waifu, "upscaleImage", async (file, output, options) => {
        assert.equal(options.upscaler, "real-cugan")
        const buffer = await readFile(file)
        assert.deepEqual(buffer, png)
        await writeFile(output, await sharp(buffer).resize(48 * options.scale).png().toBuffer())
    })
    const alice = await client("alice")
    const admin = await client("diana")
    await alice.post("post/upload/unverified", await upload(alice))
    const [{postID}] = await alice.get("post/pending")
    const pending = () => admin.get("post/unverified?postID=" + postID)
    const upscale = {postID, upscaler: "real-cugan", scaleFactor: 2, compressJPG: false}
    await alice.post("post/upscale", upscale, 403)
    await admin.post("post/upscale", upscale)
    assert.equal(resize.mock.callCount(), 1)
    const resized = await pending()
    assert.equal(resized.hasUpscaled, true)
    const original = resized.images[0].filename
    assert.deepEqual([resized.images[0].upscaledWidth, resized.images[0].upscaledHeight], [96, 64])
    const read = (name: string, upscaled: boolean) => services.files.getUnverifiedFile(`image/${postID}-1-${name}`, upscaled)
    const large = await read(resized.images[0].upscaledFilename || original, true)
    assert.equal((await sharp(large).metadata()).width, 96)
    return {admin, postID, pending, read, original}
}

test("POST /api/post/compress: separates originals and upscales", async (t) => {
    const {admin, postID, pending, read, original} = await upscalePending(t)
    const compress = {postID, quality: 90, format: "jpg", original: false, upscaled: true, maxUpscaledDimension: 72}
    await admin.post("post/compress", compress)
    const [image] = (await pending()).images
    assert.equal(image.filename, original)
    assert.match(image.upscaledFilename, /\.jpg$/)
    assert.deepEqual(await read(original, false), png)
    const jpg = await read(image.upscaledFilename, true)
    assert.deepEqual([image.upscaledWidth, image.upscaledHeight, Number(image.upscaledSize)], [72, 48, jpg.length])
    const meta = await sharp(jpg).metadata()
    assert.deepEqual([meta.format, meta.width, meta.height], ["jpeg", 72, 48])
    await admin.post("post/compress", {...compress, format: "webp", original: true, upscaled: false, maxDimension: 24})
    const [updated] = (await pending()).images
    assert.match(updated.filename, /\.webp$/)
    assert.deepEqual(await read(updated.upscaledFilename, true), jpg)
    const bytes = await read(updated.filename, false)
    assert.equal(updated.pixelHash, await services.util.pixelHash(bytes))
    assert.deepEqual([updated.width, updated.height, Number(updated.size)], [24, 16, bytes.length])
    const webp = await sharp(bytes).metadata()
    assert.deepEqual([webp.format, webp.width, webp.height], ["webp", 24, 16])
    await admin.post("post/approve", {postID})
    const published = await one("SELECT * FROM images")
    assert.deepEqual([published.width, published.height, published.upscaledWidth, published.upscaledHeight], [24, 16, 72, 48])
    await checkPages(admin, published.postID, [bytes])
    const key = `image/${published.postID}-1-${published.upscaledFilename}`
    assert.deepEqual(await services.files.getFile(key, true, false), jpg)
})

test("POST /api/post/delete/request: queues a request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post(["flower", "rose"])
    const data = {postID}
    await alice.post("post/delete/request", {...data, reason: "Needs review"})
    assert.equal((await admin.get("post/delete/request/list")).length, 1)
})

test("GET /api/post/delete/request/list: limits review to moderators", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post(["flower", "rose"])
    const data = {postID}
    await alice.post("post/delete/request", {...data, reason: "Needs review"})
    await alice.get("post/delete/request/list", 403)
    assert.equal((await admin.get("post/delete/request/list")).length, 1)
})

test("POST /api/post/delete/request/fulfill: dismisses a pending request", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const postID = await post(["flower", "rose"])
    const data = {postID}
    await alice.post("post/delete/request", {...data, reason: "Needs review"})
    const [request] = await admin.get("post/delete/request/list")
    const resolution = {...data, username: "alice", requestID: request.requestID, accepted: false}
    await alice.post("post/delete/request/fulfill", resolution, 403)
    await admin.post("post/delete/request/fulfill", resolution)
    assert.deepEqual(await admin.get("post/delete/request/list"), [])
})

test("GET /api/post: loads a public image", async () => {
    const guest = await client()
    const postID = await post()
    const item = await guest.get("post?postID=" + postID)
    assert.equal(item.postID, postID)
    assert.equal(item.images[0].filename, "flower.png")
})

test("GET /api/post: hides restricted posts", async () => {
    const guest = await client()
    const id = await post(["rose"], {hidden: true})
    await guest.get("post?postID=" + id, 404)
    await guest.get("post?postID=999", 404)
})

test("GET /api/post/tags: lists assigned tags", async () => {
    const guest = await client()
    const postID = await post()
    assert.equal((await guest.get("post/tags?postID=" + postID))[0].tag, "flower")
})

test("GET /api/post/comments: returns the discussion", async () => {
    const postID = await post()
    const alice = await client("alice")
    await alice.post("comment/create", {postID, comment: "Spring flowers"})
    assert.equal((await alice.get("post/comments?postID=" + postID))[0].comment, "Spring flowers")
})

test("GET /api/post/deleted: lists deleted posts", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    const postID = await post()
    await admin.delete("post/delete?postID=" + postID)
    await alice.get("post/deleted", 403)
    assert.equal((await admin.get("post/deleted?limit=1"))[0].postID, postID)
    assert.deepEqual(await admin.get("post/deleted?offset=1"), [])
})

test("PUT /api/post/undelete: restores visibility", async () => {
    const admin = await client("diana")
    const postID = await post()
    await admin.delete("post/delete?postID=" + postID)
    await admin.put("post/undelete", {postID})
    assert.equal((await admin.get("post?postID=" + postID)).deleted, false)
})

test("DELETE /api/post/delete/unverified: permits uploader withdrawal", async (t) => {
    const {alice, postID} = await queue(t)
    const bob = await client("bob")
    await bob.delete("post/delete/unverified?postID=" + postID, 403)
    await alice.delete("post/delete/unverified?postID=" + postID)
    assert.deepEqual(await alice.get("post/pending"), [])
})

test("GET /api/post/parent: returns the parent", async () => {
    const guest = await client()
    const postID = await post()
    const child = await post()
    await sql.post.insertChild(child, postID)
    await sql.post.updatePost(child, "parentID", postID)
    assert.equal((await guest.get("post/parent?postID=" + child)).post.postID, postID)
})

test("GET /api/post/unverified: restricts previews", async (t) => {
    const {alice, postID} = await queue(t)
    const guest = await client()
    await guest.get("post/unverified?postID=" + postID, 403)
    assert.equal((await alice.get("post/unverified?postID=" + postID)).title, "Garden")
})

test("GET /api/post/list/unverified: lists pending uploads", async (t) => {
    const {alice, postID} = await queue(t)
    const admin = await client("diana")
    await alice.get("post/list/unverified", 403)
    assert.equal((await admin.get("post/list/unverified"))[0].postID, postID)
})

test("GET /api/post/deleted/unverified: lists rejected uploads", async (t) => {
    const {alice, postID} = await queue(t)
    const admin = await client("diana")
    await admin.post("post/reject", {postID})
    await alice.get("post/deleted/unverified", 403)
    assert.equal((await admin.get("post/deleted/unverified"))[0].postID, postID)
})

test("GET /api/post/pending: isolates the uploader", async (t) => {
    const {alice, postID} = await queue(t)
    const bob = await client("bob")
    assert.equal((await alice.get("post/pending"))[0].postID, postID)
    assert.deepEqual(await bob.get("post/pending"), [])
})

test("GET /api/post/rejected: isolates declined posts", async (t) => {
    const {alice, postID} = await queue(t)
    const admin = await client("diana")
    await admin.post("post/reject", {postID})
    assert.equal((await alice.get("post/rejected"))[0].postID, postID)
    assert.deepEqual(await alice.get("post/pending"), [])
})

test("GET /api/post-edits/list/unverified: lists proposed edits", async (t) => {
    const {admin, postID} = await publish(t)
    const alice = await client("alice")
    await alice.put("post/quickedit/unverified", {postID, type: "image", rating: "cute", style: "2d", source: {title: "Autumn"}})
    await alice.get("post-edits/list/unverified", 403)
    assert.equal((await admin.get("post-edits/list/unverified"))[0].originalID, postID)
})

test("GET /api/post/parent/unverified: handles a root upload", async (t) => {
    const {alice, postID} = await queue(t)
    assert.equal(await alice.get("post/parent/unverified?postID=" + postID), "")
})

test("POST /api/post/appeal: requests another review", async (t) => {
    const {alice, postID} = await queue(t)
    const admin = await client("diana")
    await admin.post("post/reject", {postID})
    await alice.post("post/appeal", {postID, reason: "Please review again"})
    assert.equal((await admin.get("post/unverified?postID=" + postID)).appealed, true)
})

test("GET /api/post/history: orders revisions newest first", async () => {
    const postID = await post()
    const editor = await client("claire")
    const path = "post/history?postID=" + postID
    assert.deepEqual(await editor.get(path), [])
    await editor.put("post/quickedit", {postID, source: {title: "Autumn"}})
    assert.deepEqual((await editor.get(path)).map((h) => h.title), ["Autumn", "Spring"])
})

test("DELETE /api/post/history/delete: protects the latest revision", async () => {
    const postID = await post()
    const editor = await client("claire")
    const admin = await client("diana")
    await editor.put("post/quickedit", {postID, source: {title: "Autumn"}})
    await checkDeletion(admin, editor, "post/history?postID=" + postID)
})

test("POST /api/post/upscale: doubles pending image dimensions", async (t) => {
    await upscalePending(t)
})

test("GET /api/post/redirects: lists previous slugs", async () => {
    const postID = await post()
    const guest = await client()
    await sql.report.insertRedirect(postID, "old-title")
    assert.equal((await guest.get("post/redirects?postID=" + postID)).length, 1)
})

test("PUT /api/post/thumbnail: saves a custom thumbnail", async (t) => {
    const {admin, postID} = await publish(t, true)
    await customThumbnail(admin, postID)
})

test("PUT /api/post/update: changes the artist", async () => {
    const admin = await client("diana")
    const postID = await post()
    await admin.put("post/update", {postID, column: "artist", value: "Violet"})
    assert.equal((await admin.get("post?postID=" + postID)).artist, "Violet")
})

test("PUT /api/image/update: changes the image width", async () => {
    const admin = await client("diana")
    const postID = await post()
    const [{imageID}] = (await admin.get("post?postID=" + postID)).images
    await admin.put("image/update", {imageID, column: "width", value: 240})
    assert.equal((await admin.get("post?postID=" + postID)).images[0].width, 240)
})

test("PUT /api/post/removetags: retains unrelated tags", async () => {
    const admin = await client("diana")
    const postID = await post(["flower", "plant"])
    await admin.put("post/removetags", {postID, tags: ["plant"]})
    assert.deepEqual((await admin.get("post?postID=" + postID)).tags, ["flower"])
})

test("POST /api/post/lock: toggles lock status", async () => {
    const postID = await post()
    const alice = await client("alice")
    const admin = await client("diana")
    const path = "post?postID=" + postID
    await alice.post("post/lock", {postID}, 403)
    await admin.post("post/lock", {postID})
    assert.equal((await alice.get(path)).locked, true)
    await admin.post("post/lock", {postID})
    assert.equal((await alice.get(path)).locked, false)
})

test("POST /api/post/private: toggles private status", async () => {
    const postID = await post()
    const alice = await client("alice")
    const admin = await client("diana")
    const path = "post?postID=" + postID
    await alice.post("post/private", {postID}, 403)
    await admin.post("post/private", {postID})
    await alice.get(path, 403)
    await admin.post("post/private", {postID})
    assert.equal((await alice.get(path)).locked, false)
})

test("POST /api/post/takedown: toggles takedown status", async () => {
    const postID = await post()
    const alice = await client("alice")
    const admin = await client("diana")
    const path = "post?postID=" + postID
    await alice.post("post/takedown", {postID}, 403)
    await admin.post("post/takedown", {postID})
    await alice.get(path, 404)
    await admin.post("post/takedown", {postID})
    assert.equal((await alice.get(path)).locked, false)
})

const attach = async (admin: Client, postID: string) => {
    const form = new FormData()
    form.set("postID", postID)
    form.set("file", new Blob(["original"]), "art.psd")
    const {filekey} = await admin.post("post/sourcefile", form)
    return "post/sourcefile?postID=" + postID + "&filekey=" + filekey
}

test("GET /api/post/sourcefile: downloads the source", async () => {
    const admin = await client("diana")
    const postID = await post()
    const source = await admin.get(await attach(admin, postID))
    assert.equal(source.bytes.toString(), "original")
    assert.equal(source.headers.get("cache-control"), "private, no-store")
})

test("DELETE /api/post/sourcefile: removes the attachment", async () => {
    const admin = await client("diana")
    const postID = await post()
    const path = await attach(admin, postID)
    await admin.delete(path)
    await admin.get(path, 404)
    assert.equal((await one("SELECT attachments FROM posts")).attachments, null)
})

test("GET /api/post/history: selects a revision by ID", async () => {
    const editor = await client("claire")
    const postID = await post()
    const path = "post/history?postID=" + postID
    await editor.put("post/quickedit", {postID, source: {title: "Autumn"}})
    const [, original] = await editor.get(path)
    const selected = await editor.get(path + "&historyID=" + original.historyID)
    assert.deepEqual(selected.map((h) => h.title), ["Spring"])
    assert.deepEqual((await editor.get(path + "&limit=1&offset=1")).map((h) => h.title), ["Spring"])
    assert.deepEqual((await editor.get("post/history?username=claire")).map((h) => h.title), ["Autumn"])
})