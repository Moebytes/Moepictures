import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {proposal} from "../Moderation.ts"

test("ModTagDeletions: removes the requested tag", async t => {
    await post()
    const data = {tag: "flower"}
    const admin = await proposal(t, "tag-deletions", "tag/delete", data, data)
    assert.equal(await admin.get("tag?tag=flower"), "")
})

test("ModTagDeletions: keeps the tag on rejection", async t => {
    await post()
    const data = {tag: "flower"}
    const admin = await proposal(t, "tag-deletions", "tag/delete", data, data, false)
    assert.equal((await admin.get("tag?tag=flower")).tag, "flower")
})