/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {test} from "../../Test.ts"
import assert from "assert/strict"
import {base, client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("ModReports: approves a comment report", async (t) => {
    const alice = await client("alice")
    const bob = await client("bob")
    await post()
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "Reported comment"})
    const [{commentID}] = await bob.get("post/comments?postID=" + postID)
    await bob.post("comment/report", {commentID, reason: "Spam"})
    const page = await open(t, await client("diana"), "/mod-queue?type=reports", "search/reports")
    const report = page.locator(".mod-post").filter({hasText: "Reported comment"})
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/comment/report/fulfill"),
        report.getByText("Approve", {exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    const data = response.request().postDataJSON()
    assert.equal(data.id, postID)
    assert.equal(data.username, "alice")
    assert.equal(data.reporter, "bob")
    assert.equal(data.accepted, true)
    assert.deepEqual(await alice.get("post/comments?postID=" + postID), [])
    assert.equal(await alice.get("user/checkmail"), true)
    assert.equal(await bob.get("user/checkmail"), true)
})