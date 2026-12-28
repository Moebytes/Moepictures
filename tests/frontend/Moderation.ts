/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {type Context} from "../Test.ts"
import {base, client, post, services, type Client} from "../Helpers.ts"
import {png} from "../Uploads.ts"
import {open} from "./Browser.ts"

export const review = async (t: Context, admin: Client, queue: string, endpoint: string, action = "Approve") => {
    const page = await open(t, admin, "/mod-queue?type=" + queue)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/" + endpoint),
        page.locator(".mod-post-options-text").filter({hasText: new RegExp("^" + action + "$")}).click()
    ])
    assert.equal(response.status(), 200, await response.text())
    return response.request().postDataJSON()
}

export const proposal = async (t: Context, queue: string, path: string, data: object, expected: object, accepted = true) => {
    const admin = await client("diana")
    const alice = await client("alice")
    await alice.post(path + "/request", {...data, reason: "Needs review"})
    const [pending] = await admin.get(path + "/request/list")
    const body = await review(t, admin, queue, path + "/request/fulfill", accepted ? "Approve" : "Reject")
    assert.equal(body.accepted, accepted)
    assert.equal(body.username, "alice")
    if (path === "group") assert.equal(body.requestID, pending.requestID)
    for (const [key, value] of Object.entries(expected)) assert.equal(body[key], value, key)
    assert.deepEqual(await admin.get(path + "/request/list"), [])
    return admin
}

export const garden = async () => {
    const admin = await client("diana")
    const postID = await post()
    await services.files.uploadFile(`image/${postID}-1-flower.png`, png, false)
    await admin.post("group", {name: "Garden", postIDs: [postID]})
    return postID
}