/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {publish} from "../../backend/Media.ts"
import {open} from "../Browser.ts"

test("ReportCommentDialog: reports the selected comment", async (t) => {
    const {admin, postID} = await publish(t)
    await admin.post("comment/create", {postID, comment: "Lovely garden"})
    const [{commentID}] = await admin.get("post/comments?postID=" + postID)
    const page = await open(t, await client("bob"), "/post/" + postID + "/garden")
    await page.locator(".comment-options-text").filter({hasText: "Report"}).first().click()
    const reason = "Repeated spam links"
    await page.locator(".dialog-input-taller").fill(reason)
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/comment/report"),
        page.getByRole("button", {name: "Report", exact: true}).click()
    ])
    assert.equal(response.status(), 200)
    assert.deepEqual(response.request().postDataJSON(), {commentID, reason})
    const [report] = await admin.get("search/reports")
    assert.equal(report.reporter, "bob")
    assert.equal(report.reason, reason)
})