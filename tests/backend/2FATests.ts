/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, password, sql} from "../Helpers.ts"
import {generateToken} from "node-2fa"

test("POST /api/2fa: challenges the next login", async () => {
    const alice = await client("alice")
    const qr = await alice.post("2fa/create")
    assert.ok(qr.length > 100)
    assert.equal(await alice.post("2fa/qr"), qr)
    const {token} = (await sql.token.$2faToken("alice"))!
    await alice.post("2fa/enable", {token: "invalid"}, 400)
    await alice.post("2fa/enable", generateToken(token)!)
    assert.equal((await alice.session()).$2fa, true)
    const next = await client()
    assert.equal(await next.post("user/login", {username: "alice", password, captchaResponse: await next.captcha()}), "2fa")
    await next.post("2fa", {token: "invalid"}, 400)
    assert.equal((await next.session()).username, undefined)
    await next.post("2fa", generateToken(token)!)
    assert.equal((await next.session()).username, "alice")
    await next.post("2fa/create")
    assert.equal((await next.session()).$2fa, false)
    assert.ok(!await sql.token.$2faToken("alice"))
})

test("POST /api/2fa/create: generates enrollment data", async () => {
    const alice = await client("alice")
    const qr = await alice.post("2fa/create")
    assert.ok(qr.length > 100)
    assert.ok(await sql.token.$2faToken("alice"))
})

test("POST /api/2fa/qr: retrieves the pending QR code", async () => {
    const alice = await client("alice")
    const qr = await alice.post("2fa/create")
    assert.equal(await alice.post("2fa/qr"), qr)
})

test("POST /api/2fa/enable: rejects invalid codes", async () => {
    const alice = await client("alice")
    await alice.post("2fa/create")
    await alice.post("2fa/enable", {token: "invalid"}, 400)
    assert.equal((await alice.session()).$2fa, false)
})

test("POST /api/2fa/enable: enables the second factor", async () => {
    const alice = await client("alice")
    await alice.post("2fa/create")
    const secret = await sql.token.$2faToken("alice")
    assert.ok(secret)
    await alice.post("2fa/enable", generateToken(secret.token)!)
    assert.equal((await alice.session()).$2fa, true)
})

test("DELETE /api/2fa/delete: clears guest sessions only", async () => {
    const alice = await client("alice")
    await alice.delete("2fa/delete", 400)
    const guest = await client()
    assert.equal(await guest.delete("2fa/delete"), "Success")
})