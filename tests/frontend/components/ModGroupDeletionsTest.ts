/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {garden, proposal, review} from "../Moderation.ts"

test("ModGroupDeletions: deletes the group and keeps its post", async (t) => {
    const postID = await garden()
    const data = {slug: "garden", name: "Garden"}
    const admin = await proposal(t, "group-deletions", "group/delete", data, {slug: data.slug})
    await admin.get("group?name=garden", 400)
    assert.equal((await admin.get("post?postID=" + postID)).postID, postID)
})

test("ModGroupDeletions: removes one member and keeps the group", async (t) => {
    const admin = await client("diana")
    const alice = await client("alice")
    const postID = await post()
    const other = await post()
    await admin.post("group", {name: "Garden", postIDs: [postID, other]})
    const item = {slug: "garden", postID}
    await alice.post("group/post/delete/request", {removalItems: [item], reason: "Wrong group"})
    const body = await review(t, admin, "group-deletions", "group/post/delete/request/fulfill")
    assert.deepEqual(body, {...item, username: "alice", accepted: true})
    assert.deepEqual((await admin.get("group?name=garden")).posts.map((p) => p.postID), [other])
    assert.deepEqual(await admin.get("group/delete/request/list"), [])
})