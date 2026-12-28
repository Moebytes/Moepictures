/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client} from "../Helpers.ts"

test("POST /api/misc/blacklistip: blocks a client immediately", async () => {
    const admin = await client("diana")
    const guest = await client()
    const ip = "192.0.2.241"
    const headers = {"x-forwarded-for": ip}
    await guest.post("misc/blacklistip", {ip}, 403)
    await admin.post("misc/blacklistip", {ip, reason: "Spam"})
    const denied = await guest.request("GET", "misc/emojis", undefined, 403, headers)
    assert.match(denied.message, /blocked/)
    await admin.delete("misc/unblacklistip?ip=" + ip)
    const emojis = await guest.request("GET", "misc/emojis", undefined, 200, headers)
    assert.match(String(Object.values(emojis)[0]), /\/emojis\//)
})

test("DELETE /api/misc/unblacklistip: restores access", async () => {
    const admin = await client("diana")
    const guest = await client()
    const ip = "192.0.2.242"
    await admin.post("misc/blacklistip", {ip, reason: "Spam"})
    await admin.delete("misc/unblacklistip?ip=" + ip)
    const emojis = await guest.request("GET", "misc/emojis", undefined, 200, {"x-forwarded-for": ip})
    assert.match(String(Object.values(emojis)[0]), /\/emojis\//)
})