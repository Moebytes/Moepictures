import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {proposal} from "../Moderation.ts"

test("ModTagEdits: applies the requested description", async t => {
    await post()
    const data = {tag: "flower", description: "Edited", r18: false}
    const admin = await proposal(t, "tag-edits", "tag/edit", data, {tag: "flower"})
    assert.equal((await admin.get("tag?tag=flower")).description, "Edited")
})