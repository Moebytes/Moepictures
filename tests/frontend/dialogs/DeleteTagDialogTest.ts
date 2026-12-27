import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {submit, tagAction} from "../Dialog.ts"

test("DeleteTagDialog: queues removal with a reason", async t => {
    await post(["rose"])
    const page = await tagAction(t, await client("alice"), "Delete")
    const reason = "Duplicate tag"
    await page.locator(".dialog-input-taller").fill(reason)
    await submit(page, "POST", "tag/delete/request", {tag: "rose", reason}, "Submit Request")
    const admin = await client("diana")
    assert.equal((await admin.get("tag/delete/request/list"))[0].tag, "rose")
})