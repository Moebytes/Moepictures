/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, base, post, services, pixiv} from "../Helpers.ts"
import {png} from "../Uploads.ts"
import {createRequire} from "module"
import sharp from "sharp"
import dns from "dns/promises"

const axios = createRequire(import.meta.url)("axios").default
const bytes = [...png]
const current = {name: "123456_p0.png", ext: "png", width: 48, height: 32, bytes, size: png.length,
    link: "", originalLink: "", thumbnail: "", thumbnailExt: "", directLink: "", altSource: ""}
const imageURL = "https://images.example.org/garden.png"

test("POST /api/misc/api-key: revokes API access", async () => {
    const alice = await client("alice")
    await alice.post("misc/api-key", {}, 403)
    const admin = await client("diana")
    assert.equal(await admin.get("misc/api-key/status"), false)
    const key = await admin.post("misc/api-key")
    assert.equal(key.length, 64)
    assert.equal(await admin.get("misc/api-key/status"), true)
    const api = await client()
    const headers = {"x-api-key": key, "x-csrf-token": ""}
    await api.request("POST", "user/changebio", {bio: "From API"}, 200, headers)
    assert.equal((await admin.session()).bio, "From API")
    await admin.delete("misc/api-key/delete")
    await api.request("GET", "user/session", undefined, 401, headers)
    await api.request("GET", "user/session", undefined, 403, headers)
})

test("POST /api/misc/setbanner: restricts publishing to admins", async () => {
    const admin = await client("diana")
    const guest = await client()
    const banner = {text: "Welcome", link: "/help"}
    await guest.post("misc/setbanner", banner, 403)
    await admin.post("misc/setbanner", banner)
    assert.equal((await guest.get("misc/banner")).link, banner.link)
    await admin.post("misc/setbanner", {text: ""})
    assert.equal((await guest.get("misc/banner")).text, null)
})

test("POST /api/misc/captcha: rejects an incorrect answer", async () => {
    const guest = await client()
    const captchaResponse = await guest.captcha()
    await guest.post("misc/captcha", {captchaResponse: "wrong"}, 400)
    await guest.post("misc/captcha", {captchaResponse})
    assert.equal((await guest.session()).captchaNeeded, false)
    await guest.delete("2fa/delete")
})

test("POST /api/misc/proxy-images: requires a source URL", async () => {
    const guest = await client()
    await guest.post("misc/proxy-images", {url: ""}, 400)
    await guest.post("misc/pixiv", {url: ""}, 400)
    await guest.get("misc/redirect", 400)
    await guest.post("misc/sourcelookup", {}, 403)
    await guest.post("misc/taglookup", {}, 403)
    await guest.get("notifications", 403)
    assert.ok("publicKey" in await guest.post("server-key"))
})

test("POST /api/misc/translate: keeps word order", async (t) => {
    const guest = await client()
    const translate = t.mock.method(services.util, "deepLTranslate", async (word) => word === "バラ" ? "rose" : "flower")
    await guest.post("misc/translate", [], 400)
    const words = ["バラ", "花"]
    assert.deepEqual(await guest.post("misc/translate", words), ["rose", "flower"])
    assert.deepEqual(translate.mock.calls.map((call) => call.arguments[0]), words)
})

test("GET /api/misc/redirect: resolves relative links", async (t) => {
    const guest = await client()
    t.mock.method(dns, "lookup", async () => [{address: "203.0.113.1", family: 4}])
    const send = t.mock.method(services.http as unknown as {sendPinned: (url: URL, addresses: unknown, method: string) => Promise<unknown>}, "sendPinned", async (url: URL, _addresses: unknown, method: string) => {
        assert.equal(method, "HEAD")
        if (url.pathname === "/old") return new Response(null, {status: 302, headers: {location: "/garden.png"}})
        return {url: url.href, status: 200, headers: new Headers()}
    })
    const old = new URL("old", imageURL).href
    assert.equal(await guest.get("misc/redirect?url=" + encodeURIComponent(old)), imageURL)
    assert.deepEqual(send.mock.calls.map((call) => call.arguments[0].href), [old, imageURL])
})

test("POST /api/misc/sourcelookup: maps artwork and author data", async (t) => {
    const alice = await client("alice")
    const url = "https://www.pixiv.net/artworks/123456"
    t.mock.method(dns, "lookup", async () => [{address: "203.0.113.1", family: 4}])
    const illust = {id: 123456, url, type: "illust", title: "Garden", caption: "<b>Spring</b>",
        user: {id: 1234, name: "Alice", profile_image_urls: {}}, x_restrict: 0, tags: [{name: "rose"}],
        create_date: "2025-04-01T00:00:00Z", total_bookmarks: 15, page_count: 1, tools: ["Pencil"],
        meta_pages: [], meta_single_page: {original_image_url: imageURL}}
    t.mock.method(pixiv.illust, "get", async (link) => {
        assert.equal(link, url)
        return structuredClone(illust)
    })
    t.mock.method(pixiv.user, "webDetail", async (id) => {
        assert.equal(id, 1234)
        return {social: {twitter: {url: "https://x.com/alice"}}}
    })
    t.mock.method(pixiv.util, "isAI", () => false)
    t.mock.method(services.http, "fetch", async () => Response.json([]))
    t.mock.method(services.util, "imageBuffer", async (link) => {
        assert.equal(link, imageURL)
        return png
    })
    t.mock.method(services.util, "deepLTranslate", async (text) => text)
    const result = await alice.post("misc/sourcelookup", {current, rating: "cute"})
    assert.equal(result.source.source, url)
    assert.equal(result.source.title, "Garden")
    assert.equal(result.source.commentary, "Spring")
    assert.equal(result.source.userProfile, "https://www.pixiv.net/users/1234")
    assert.deepEqual(result.source.pixivTags, ["rose"])
    assert.equal(result.artists[0].tag, "alice")
    const hash = await alice.post("misc/imghash", bytes)
    assert.match(hash, /^[A-F0-9]{16}$/)
    assert.deepEqual(result.sourceLinks, [{link: imageURL, hash}])
})

test("POST /api/misc/saucenao: filters and ranks matches", async (t) => {
    const guest = await client()
    const match = (similarity: number) => ({header: {similarity: String(similarity)}, data: {title: "Garden"}})
    t.mock.method(axios, "post", async (url, form) => {
        assert.ok(form.getBuffer().includes(png))
        assert.equal(url, "https://saucenao.com/search.php")
        return {data: {results: [match(78), match(70), match(95)]}}
    })
    assert.deepEqual(await guest.post("misc/saucenao", bytes), [match(95), match(78)])
})

test("POST /api/misc/taglookup: converts predicted tags", async (t) => {
    const alice = await client("alice")
    await post(["blue-sky", "garden"])
    t.mock.method(services.links, "revDanbooru", async (input) => {
        assert.deepEqual(input, bytes)
        return ""
    })
    const tags = await alice.post("misc/taglookup", {current, type: "image", rating: "cute", style: "2d", hasUpscaled: true})
    assert.equal(tags.style, "chibi")
    assert.equal(tags.characters[0].tag, "iris")
    assert.ok(tags.tags.includes("blue-sky"))
    assert.ok(tags.tags.includes("upscaled"))
    assert.ok(tags.newTags.some((t) => t.tag === "chibi"))
    assert.ok(!tags.newTags.some((t) => t.tag === "blue-sky"))
})

test("POST /api/misc/segmentate: returns a binary mask", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    await alice.post("misc/segmentate", bytes, 403)
    const mask = await admin.post("misc/segmentate", bytes)
    assert.deepEqual(mask.bytes, await sharp(png).ensureAlpha(0.5).png().toBuffer())
})

test("POST /api/misc/lineart: returns grayscale pixels", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    await alice.post("misc/lineart", bytes, 403)
    const lines = await admin.post("misc/lineart", bytes)
    assert.deepEqual(lines.bytes, await sharp(png).greyscale().png().toBuffer())
})

test("POST /api/misc/proxy-images: returns image bytes", async (t) => {
    const guest = await client()
    t.mock.method(dns, "lookup", async () => [{address: "203.0.113.1", family: 4}])
    t.mock.method(services.http, "fetch", async (url) => {
        assert.equal(url, imageURL)
        return new Response(png, {headers: {"content-type": "image/png"}})
    })
    const images = await guest.post("misc/proxy-images", {url: encodeURIComponent(imageURL)})
    assert.deepEqual(images, [png.toJSON()])
})

test("POST /api/misc/pixiv: loads an illustration", async (t) => {
    const guest = await client()
    const url = "https://www.pixiv.net/artworks/123456"
    const illust = {id: 123456, type: "illust", title: "Garden"}
    t.mock.method(dns, "lookup", async () => [{address: "203.0.113.1", family: 4}])
    t.mock.method(pixiv.illust, "get", async () => illust)
    const detail = await guest.post("misc/pixiv", {url: encodeURIComponent(url)})
    assert.deepEqual(detail, {illust, ugoiraMetadata: null})
})

test("POST /api/misc/boorulinks: sorts by similarity", async (t) => {
    const guest = await client()
    const row = (link: string, percent: number) => `<div><a href="//${link}"></a><table><tr><td>${percent}% similarity</td></tr></table></div>`
    t.mock.method(axios, "post", async () => ({
        data: "<div id=\"pages\">" + row("zerochan.net/8", 92) + row("konachan.com/post/show/12", 99) + row("yande.re/post/show/14", 65) + "</div>"
    }))
    assert.deepEqual(await guest.post("misc/boorulinks", {bytes}), ["https://konachan.com/post/show/12", "https://zerochan.net/8"])
})

test("POST /api/misc/revdanbooru: finds the original post", async (t) => {
    const guest = await client()
    t.mock.method(axios, "post", async (url, form) => {
        assert.ok(form.getBuffer().includes(png))
        assert.equal(new URL(url).pathname, "/iqdb_queries.json")
        return {data: [{score: 96, post: {id: 101, file_url: imageURL}}]}
    })
    const fetch = globalThis.fetch
    t.mock.method(globalThis, "fetch", async (link, init) => {
        if (link.startsWith(base + "/")) return fetch(link, init)
        assert.equal(link, imageURL)
        return new Response(png)
    })
    assert.equal(await guest.post("misc/revdanbooru", bytes), "https://danbooru.donmai.us/posts/101")
})

test("POST /api/misc/wdtagger: groups predictions", async () => {
    const alice = await client("alice")
    const raw = await alice.post("misc/wdtagger", bytes)
    assert.deepEqual(raw, {tags: ["blue_sky", "chibi"], characters: ["iris"]})
})

test("POST /api/misc/ocr: translates a text box", async () => {
    const alice = await client("alice")
    const box = {imageWidth: 48, imageHeight: 32, x: 2, y: 4, width: 16, height: 12}
    const notes = await alice.post("misc/ocr", bytes)
    assert.deepEqual(notes, [{...box, transcript: "こんにちは", translation: "Hello"}])
})

test("POST /api/misc/charactersplit: groups character tags", async () => {
    const alice = await client("alice")
    const postID = await post(["blue-sky", "garden"])
    const box = {imageWidth: 48, imageHeight: 32, x: 2, y: 4, width: 16, height: 12}
    const split = await alice.post("misc/charactersplit", {postID, bytes})
    assert.deepEqual(split.characterNotes, [{...box, character: true, characterTag: "iris"}])
    assert.deepEqual(split.tagGroups, [{name: "Iris", tags: ["blue-sky"]}, {name: "Tags", tags: ["garden"]}])
})

test("GET /api/misc/captcha/create: creates an SVG challenge", async () => {
    const guest = await client()
    assert.match((await guest.get("misc/captcha/create")).captcha, /<svg/)
})

test("POST /api/misc/romajinize: preserves word order", async () => {
    const guest = await client()
    assert.deepEqual(await guest.post("misc/romajinize", ["はな", "そら"]), ["hana", "sora"])
})

test("GET /api/misc/emojis: lists emoji assets", async () => {
    const guest = await client()
    const emojis = await guest.get("misc/emojis")
    assert.match(String(Object.values(emojis)[0]), /\/emojis\//)
})

test("GET /api/misc/banner: shows the published message", async () => {
    const admin = await client("diana")
    const guest = await client()
    await admin.post("misc/setbanner", {text: "Welcome", link: "/help"})
    assert.equal((await guest.get("misc/banner")).text, "Welcome")
})

test("POST /api/misc/imghash: returns a perceptual hash", async () => {
    const guest = await client()
    assert.match(await guest.post("misc/imghash", bytes), /^[A-F0-9]{16}$/)
})

test("GET /api/misc/api-key/status: detects a new key", async () => {
    const admin = await client("diana")
    assert.equal(await admin.get("misc/api-key/status"), false)
    await admin.post("misc/api-key")
    assert.equal(await admin.get("misc/api-key/status"), true)
})

test("DELETE /api/misc/api-key/delete: clears the key", async () => {
    const admin = await client("diana")
    await admin.post("misc/api-key")
    await admin.delete("misc/api-key/delete")
    assert.equal(await admin.get("misc/api-key/status"), false)
})

test("POST /api/client-key: accepts a public key", async () => {
    const guest = await client()
    assert.equal(await guest.post("client-key", {publicKey: "another-client"}), "Success")
})

test("POST /api/server-key: returns a public key", async () => {
    const guest = await client()
    assert.ok("publicKey" in await guest.post("server-key"))
})

test("POST /api/misc/danboorutags: converts hyphens", async () => {
    const guest = await client()
    assert.equal((await guest.post("misc/danboorutags", {tags: "blue-sky red-rose"})).tags, "blue_sky red_rose")
})

test("POST /api/misc/moepicstags: converts underscores", async () => {
    const guest = await client()
    assert.deepEqual(await guest.post("misc/moepicstags", {tags: "blue_sky red_rose"}), {tags: "blue-sky red-rose"})
})