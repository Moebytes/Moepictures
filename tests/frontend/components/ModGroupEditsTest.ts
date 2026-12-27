import assert from "assert/strict"
import {test} from "../../Test.ts"
import {garden, proposal} from "../Moderation.ts"

test("ModGroupEdits: renames the original group", async t => {
    await garden()
    const data = {slug: "garden", name: "Flowers", description: "Plants"}
    const admin = await proposal(t, "group-edits", "group/edit", data, {slug: "flowers"})
    assert.equal((await admin.get("group?name=flowers")).description, "Plants")
})