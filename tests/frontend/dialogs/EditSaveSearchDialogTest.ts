import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client} from "../../Helpers.ts"
import {submit, saveSearches} from "../Dialog.ts"

test("EditSaveSearchDialog: replaces the old key and query", async t => {
    const premium = await client("claire")
    await premium.post("user/savesearch", {name: "flowers", tags: "rose"})
    const page = await saveSearches(t, premium)
    await page.locator(".tag-hover").filter({hasText: "flowers"}).locator(".tag-info-purple").click()
    await page.locator(".dialog-input-taller").fill("garden")
    await page.locator(".dialog-textarea-small").fill("lily sky")
    await submit(page, "PUT", "user/savesearch", {name: "flowers", key: "garden", tags: "lily sky"}, "Edit")
    assert.deepEqual((await premium.session()).savedSearches, {garden: "lily sky"})
})

test("EditSaveSearchDialog: deletes only the selected query", async t => {
    const premium = await client("claire")
    await premium.post("user/savesearch", {name: "flowers", tags: "rose"})
    await premium.post("user/savesearch", {name: "sky", tags: "clouds"})
    const page = await saveSearches(t, premium)
    await page.locator(".tag-hover").filter({hasText: "flowers"}).locator(".tag-info-purple").click()
    await submit(page, "DELETE", "user/savesearch/delete", {name: "flowers"}, "Delete")
    assert.deepEqual((await premium.session()).savedSearches, {sky: "clouds"})
})