/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, post, one} from "../Helpers.ts"

test("POST /api/cuteness/update: validates and replaces votes", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const postID = await post()
    const vote = (cuteness: number | string, status?: number) => alice.post("cuteness/update", {postID, cuteness}, status)
    await vote(0)
    await vote(1000)
    for (const invalid of [-1, 1001, "bad"]) await vote(invalid, 400)
    assert.equal((await alice.get("cuteness?postID=" + postID)).cuteness, 1000)
    await bob.post("cuteness/update", {postID, cuteness: 450})
    await alice.delete("cuteness/delete?postID=" + postID)
    assert.deepEqual(await one("SELECT username, cuteness FROM cuteness"), {username: "bob", cuteness: 450})
})

test("GET /api/cuteness: returns the caller's score", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("cuteness/update", {postID, cuteness: 123})
    assert.equal((await alice.get("cuteness?postID=" + postID)).cuteness, 123)
})

test("DELETE /api/cuteness/delete: removes a vote", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("cuteness/update", {postID, cuteness: 300})
    await alice.delete("cuteness/delete?postID=" + postID)
    assert.equal((await one("SELECT count(*)::int AS total FROM cuteness")).total, 0)
})