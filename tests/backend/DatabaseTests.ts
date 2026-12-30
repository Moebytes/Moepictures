/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {post, rows, one, sql, services} from "../Helpers.ts"
import {setTimeout as delay} from "timers/promises"

test("Database: nested calls share a transaction and concurrent callers stay separate", async () => {
    const identity = () => one("SELECT pg_backend_pid() AS pid, txid_current() AS id")
    const run = async () => {
        return await sql.transaction(async () => {
            const first = await identity()
            assert.deepEqual(await sql.transaction(identity), first)
            return first
        })
    }
    const [left, right] = await Promise.all([run(), run()])
    assert.notEqual(left.id, right.id)
})

test("Database: transactional reads see pending writes without publishing them to the cache", async () => {
    const read = () => sql.cacheRead("test:transaction", {}, () => sql.run(
        "SELECT bio FROM users WHERE username = 'alice'", "test:bio"), 60, ["users"])
    const original = await read()
    await assert.rejects(sql.transaction(async () => {
        await sql.user.updateUser("alice", "bio", "Pending")
        await sql.transaction(async () => {
            await sql.tag.insertTag("rose", "tag")
            assert.deepEqual(await read(), [{bio: "Pending"}])
        })
        throw new Error("Cancel changes")
    }), /Cancel changes/)
    assert.deepEqual(await read(), original)
    assert.deepEqual(await rows("SELECT tag FROM tags"), [])
    await sql.transaction(async () => {
        await sql.user.updateUser("alice", "bio", "Committed")
    })
    assert.deepEqual(await read(), [{bio: "Committed"}])
})

test("Database: catching a nested failure cannot commit partial changes", async () => {
    const failure = new Error("Failed to finish")
    await assert.rejects(sql.transaction(async () => {
        await sql.tag.insertTag("rose", "tag")
        await assert.rejects(sql.transaction(async () => {
            await sql.tag.insertTag("plant", "tag")
            throw failure
        }), failure)
    }), failure)
    assert.deepEqual(await rows("SELECT tag FROM tags"), [])
})

test("Database: deleting an uploader removes credentials and preserves post ownership", async () => {
    const postID = await post()
    const user = await sql.user.user("alice")
    assert.ok(user)
    await sql.token.insertAPIKey(user.username, "old-key")
    await services.users.deleteUser(user)
    assert.equal(await sql.token.apiKey("old-key"), undefined)
    const {uploader} = await one(`SELECT uploader FROM posts WHERE "postID" = $1`, postID)
    assert.notEqual(uploader, user.username)
    const deleted = await sql.user.user(uploader)
    assert.equal(deleted?.role, "deleted")
    assert.equal(deleted?.password, null)
})

test("Database: reapplies the schema", async () => {
    const postID = await post()
    await sql.createDB()
    assert.deepEqual((await sql.post.post(postID))!.tags, ["flower"])
    const indexes = await rows(`SELECT indexname FROM pg_indexes WHERE indexname IN
        ('idx_tag_map_tags_gin', 'idx_tag_map_posts_gin')`)
    assert.equal(indexes.length, 2)
    const missing = await rows(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'
        AND tablename NOT IN ('server cache','sessions') AND NOT EXISTS (
            SELECT 1 FROM information_schema.triggers WHERE trigger_name = 'server_cache_invalidation'
            AND event_object_table = tablename)`)
    assert.deepEqual(missing, [])
})

test("Database: preserves nested bigint IDs", async () => {
    const expected = {postID: "9007199254740993", size: 120, nested: {imageID: "9007199254740995"}}
    const {compact, spaced} = await one(`SELECT json_agg(t) AS compact, jsonb_agg(t) AS spaced FROM (
        SELECT 9007199254740993 AS "postID", 120 AS size, json_build_object('imageID', 9007199254740995) AS nested
    ) t`)
    assert.deepEqual(compact, [expected])
    assert.deepEqual(spaced, [expected])
})

test("Database: updates both tag indexes", async () => {
    const id = await post(["rose", "plant"])
    const tags = async () => (await one("SELECT tags FROM \"tag map tags\" WHERE \"postID\" = $1", id)).tags.sort()
    assert.deepEqual(await tags(), ["plant", "rose"])
    await sql.tag.updateTag("rose", "tag", "flower")
    assert.deepEqual(await tags(), ["flower", "plant"])
    assert.deepEqual((await one("SELECT posts FROM \"tag map posts\" WHERE tag = $1", "flower")).posts, [id])
    await sql.tag.deleteTag("plant")
    assert.deepEqual(await tags(), ["flower"])
    await rows("DELETE FROM posts WHERE \"postID\" = $1", id)
    assert.deepEqual(await rows("SELECT * FROM \"tag map tags\""), [])
    assert.deepEqual(await rows("SELECT * FROM \"tag map posts\""), [])
})

test("Database: invalidates cached reads", async () => {
    const enabled = process.env.REDIS === "on"
    let calls = 0
    const read = () => sql.cacheRead("test:counts", {}, async () => {
        calls++
        return (await one("SELECT count(*)::int AS count FROM posts")).count
    }, 60, ["posts"])
    assert.equal(await read(), 0)
    await sql.user.updateUser("alice", "bio", "Changed")
    assert.equal(await read(), 0)
    assert.equal(calls, enabled ? 1 : 2)
    await post()
    assert.equal(await read(), 1)
    await sql.flushCache()
    assert.equal(await read(), 1)
    assert.equal(calls, enabled ? 3 : 4)
})

test("Database: shares concurrent reads", async () => {
    let calls = 0
    const read = () => sql.cacheRead("test:parallel", {}, async () => {
        calls++
        await delay(40)
        return {items: ["flower"]}
    })
    const results = await Promise.all([read(), read(), read()])
    assert.equal(calls, process.env.REDIS === "on" ? 1 : 3)
    results[0].items.push("rose")
    assert.deepEqual(results[1].items, ["flower"])
    await assert.rejects(sql.cacheRead("test:error", {}, async () => { throw new Error("load failed") }), /load failed/)
    assert.equal(await sql.cacheRead("test:error", {}, async () => "recovered"), "recovered")
})