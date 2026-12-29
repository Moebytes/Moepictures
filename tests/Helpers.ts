/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {createRequire} from "module"
import {mock, beforeEach, after} from "./Test.ts"
import type {GetEndpoint} from "../types/Types.ts"
import {once} from "events"
import {createHash} from "crypto"
import {gunzipSync} from "zlib"
import {setTimeout as delay} from "timers/promises"
import {rmSync} from "fs"
import {join} from "path"
import bcrypt from "bcrypt"

const require = createRequire(import.meta.url)
assert.equal(process.env.NODE_ENV, "test", "Run with npm test")
assert.match(process.env.PG_LOCAL_HOST!, /^\/tmp\/moepictures-\w+$/)
assert.equal(process.env.PG_LOCAL_HOST, process.env.TMPDIR)
const unexpectedPixivCall = () => { throw new Error("Missing Pixiv fixture") }
export const pixiv = {illust: {get: unexpectedPixivCall}, user: {webDetail: unexpectedPixivCall}, util: {isAI: unexpectedPixivCall}}
mock.method(require("pixiv.ts").default, "refreshLogin", async () => pixiv)
mock.method(require("deviantart.ts").default, "login", async () => ({}))
export const androidPurchase = mock.fn(async (): Promise<{data: unknown}> => ({data: null}))
mock.method(require("googleapis").google, "androidpublisher", () => ({
    purchases: {subscriptionsv2: {get: androidPurchase}}
}))
const {app, sql, services, encryption}: typeof import("./Server.ts") = await require(process.env.TEST_BUILD + "/backend.cjs")
mock.method(services.util, "ipRegion", async () => "localhost")
export const mail = mock.method(services, "email", async () => {})
// The public example implementation returns the same hash for every API key.
mock.method(encryption, "hashAPIKey", (key: string) => createHash("sha256").update(key).digest("hex"))

export {app, sql, services}
export const currentRequests = new Map<string, number[]>()
export const rows = (text: string, ...values: unknown[]): Promise<{[key: string]: any}[]> => sql.run({text, values})
export const one = async (text: string, ...values: unknown[]) => {
    const result = await rows(text, ...values)
    assert.equal(result.length, 1, text)
    return result[0]
}

if (process.env.REDIS === "on") {
    for (let i = 0; i < 100; i++) {
        await sql.setCache("ready", true)
        if (await sql.getCache("ready")) break
        await delay(50)
    }
    assert.equal(await sql.getCache("ready"), true, "Test Redis unavailable")
}

const server = app.listen(0, "127.0.0.1")
await once(server, "listening")
export const base = "http://127.0.0.1:" + server.address().port
after(() => new Promise<void>((done) => server.close(done)))

export const password = "A-testing-Password42"
const hash = await bcrypt.hash(password, 4)
let testNumber = 0
beforeEach(async () => {
    currentRequests.clear()
    testNumber++
    for (const folder of ["media", "pending", "restricted"]) {
        rmSync(join(process.env.TMPDIR!, folder), {recursive: true, force: true})
    }
    mail.mock.resetCalls()
    androidPurchase.mock.resetCalls()
    await sql.run(`TRUNCATE users, posts, tags, sessions, banner, blacklist, "email tokens",
        "unverified tags", "blocked tags" RESTART IDENTITY CASCADE`)
    await rows(`INSERT INTO users (username, email, "accountToken", role, "emailVerified", password, premium,
            "publicFavorites", "publicTagFavorites", "postCount", "joinDate", "showR18", banned, deleted, "$2fa")
        SELECT name, name || '@example.org', gen_random_uuid(), role, verified, $1, premium, true, true, 0, now(),
            false, false, false, false
        FROM (VALUES ('alice','user',true,false), ('bob','user',true,false), ('claire','contributor',true,true),
            ('diana','admin',true,false), ('eve','user',false,false), ('moepictures','system',true,false))
        AS fixtures(name, role, verified, premium)`, hash)
})

type Route<T extends string> = T extends `${infer Path}?${string}` ? Path : T
type Result<T extends string> = GetEndpoint<`/api/${Route<T>}`>
type ResponseData<T extends string> = T extends "notifications" ? ReadableStreamDefaultReader<string> :
    [Result<T>] extends [never] ? any : NonNullable<Result<T>["response"]>
export type Client = Awaited<ReturnType<typeof client>>

export const client = async (username?: string) => {
    let cookie = ""
    let csrf = ""
    const request = async (method: string, path: string, data?: unknown, status = 200, headers: {[key: string]: string} = {}) => {
        const multipart = data instanceof FormData
        const response = await fetch(base + (path.startsWith("/") ? path : "/api/" + path), {
            method, redirect: "manual", signal: AbortSignal.timeout(10000),
            headers: {
                cookie, "x-csrf-token": csrf, "x-forwarded-for": `192.0.${2 + Math.floor(testNumber / 250)}.${testNumber % 250 + 1}`,
                ...(!multipart && data !== undefined && {"content-type": "application/json"}), ...headers
            },
            body: multipart ? data : JSON.stringify(data)
        })
        const route = method + " /api/" + path.split("?")[0]
        if (!path.startsWith("/")) {
            const statuses = currentRequests.get(route) ?? []
            statuses.push(response.status)
            currentRequests.set(route, statuses)
        }
        cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie
        if (path === "notifications" && status === 200) {
            assert.equal(response.status, 200)
            assert.match(response.headers.get("content-type")!, /text\/event-stream/)
            return response.body!.pipeThrough(new TextDecoderStream()).getReader()
        }
        const bytes = Buffer.from(await response.arrayBuffer())
        assert.equal(response.status, status, `${method} ${path} returned ${response.status}: ${bytes.subarray(0, 250)}`)
        if (status === 302) return response.headers.get("location")
        if (response.headers.has("x-encrypted-content-encoding")) return JSON.parse(gunzipSync(bytes).toString())
        if (response.headers.get("content-type") === "application/octet-stream") return {bytes, headers: response.headers}
        if (bytes.length && response.headers.get("content-type")?.includes("application/json")) {
            const json = JSON.parse(bytes.toString())
            if (path === "user/session") csrf = json.csrfToken
            return json
        }
        if ((path.startsWith("/") && method === "GET" || response.headers.has("content-disposition")) && status < 300) return {bytes, headers: response.headers}
        return bytes.toString()
    }
    const api = {
        request,
        cookie: () => cookie,
        get: <T extends string>(path: T, status?: number): Promise<ResponseData<T>> => request("GET", path, undefined, status),
        post: (path: string, data: unknown = {}, status?: number) => request("POST", path, data, status),
        put: (path: string, data: unknown = {}, status?: number) => request("PUT", path, data, status),
        delete: (path: string, status?: number) => request("DELETE", path, undefined, status),
        session: () => api.get("user/session"),
        captcha: async () => {
            const {captcha} = await api.get("misc/captcha/create")
            assert.match(captcha, /<svg/)
            const id = decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0]
            const {session} = await one("SELECT session FROM sessions WHERE \"sessionID\" = $1", id)
            return session.captchaAnswer
        }
    }
    await api.post("client-key", {publicKey: "test-client"})
    await api.session()
    if (username) {
        const captchaResponse = await api.captcha()
        assert.equal(await api.post("user/login", {username, password, captchaResponse}), "Success")
        assert.equal((await api.session()).username, username)
    }
    return api
}

export const post = async (tags = ["flower"], options: {type?: string, rating?: string, private?: boolean, deleted?: boolean, hidden?: boolean} = {}) => {
    const {postID} = await one(`INSERT INTO posts (uploader, updater, type, rating, style, title,
        "uploadDate", "updatedDate", hidden, private, deleted, locked, "hasOriginal", "hasUpscaled")
        VALUES ('alice', 'alice', $1, $2, '2d', 'Spring', now(), now(), $3, $4, $5, false, true, false)
        RETURNING "postID"`, options.type ?? "image", options.rating ?? "cute",
        options.hidden ?? false, options.private ?? false, options.deleted ?? false)
    await rows(`INSERT INTO images ("postID", type, "order", filename, width, height, size, "pixelHash")
        VALUES ($1, 'image', 1, 'flower.png', 64, 64, 100, 'abc')`, postID)
    await rows(`INSERT INTO tags (tag, type) SELECT unnest($1::text[]), 'tag' ON CONFLICT DO NOTHING`, tags)
    await rows(`INSERT INTO "tag map" ("postID", "tagID") SELECT $1, "tagID" FROM tags WHERE tag = ANY($2)`, postID, tags)
    return postID
}