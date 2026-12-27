import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("MassImplyDialog: applies a wildcard to matching posts", async t => {
    const admin = await client("diana")
    const match = await post(["red-rose"])
    const other = await post(["white-rose"])
    await post(["plant"])
    const page = await open(t, admin, "/tags", "search/tags")
    await page.getByRole("button", {name: "Mass Imply"}).click()
    await page.locator(".dialog-input-taller").first().fill("red-*")
    await page.locator(".dialog-input-taller").last().fill("plant")
    await submit(page, "POST", "tag/massimply", {wildcard: "red-*", implyTo: "plant"}, "Mass Imply")
    assert.deepEqual((await admin.get("post?postID=" + match)).tags.sort(), ["plant", "red-rose"])
    assert.deepEqual((await admin.get("post?postID=" + other)).tags, ["white-rose"])
})