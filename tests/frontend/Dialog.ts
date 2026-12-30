/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import type {Page} from "playwright-core"
import type {Context} from "../Test.ts"
import {client, post, services, type Client} from "../Helpers.ts"
import {png} from "../Uploads.ts"
import {open} from "./Browser.ts"

export const submitData = async (page: Page, method: string, endpoint: string, button = "Yes") => {
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/" + endpoint && r.request().method() === method),
        page.locator(".dialog").getByRole("button", {name: button, exact: true}).click()
    ])
    assert.equal(response.status(), 200, await response.text())
    const request = response.request()
    return method === "DELETE" ? Object.fromEntries(new URL(request.url()).searchParams) : request.postDataJSON()
}

export const submit = async (page: Page, method: string, endpoint: string, expected: object | null, button = "Yes") => {
    assert.deepEqual(await submitData(page, method, endpoint, button), expected)
}

export const postAction = async (t: Context, api: Client, postID: string, action: string, order = 1) => {
    const page = await open(t, api, `/post/${postID}/garden?order=${order}`)
    if (["Private", "Tag Edit", "Source Edit"].includes(action)) {
        await page.locator(".sidebar-title").filter({hasText: "Artist"}).first().waitFor()
    }
    await page.locator(".tag-hover").getByText(action, {exact: true}).click()
    return page
}

export const groupAction = async (t: Context, action: "Remove" | "Add" | "Edit" | "Remap" | "Delete", username = "diana") => {
    const page = await open(t, await client(username), "/group/garden")
    const options = ["History", "Reorder", "Remove", "Add", "Edit", "Remap", "Delete"]
    await page.locator(".group-opt").nth(options.indexOf(action)).click()
    return page
}

export const tagAction = async (t: Context, api: Client, action: "Categorize" | "Alias" | "Edit" | "Delete") => {
    const page = await open(t, api, "/tags?query=rose", "search/tags")
    const options = ["Categorize", "History", "Alias", "Edit", "Delete"]
    await page.locator(".tagrow").filter({hasText: "rose"}).locator(".tag-button").nth(options.indexOf(action)).click()
    return page
}

export const saveSearches = async (t: Context, api: Client) => {
    const page = await open(t, api, "/posts", "search/posts")
    await page.locator(".autosearch").nth(1).click()
    return page
}

export const favgroupAction = async (t: Context, action: "Add" | "Edit" | "Remap" | "Delete") => {
    const owner = await client("claire")
    const postID = await post()
    await services.files.uploadFile(`image/${postID}-1-flower.png`, png, false)
    await owner.post("favgroup/update", {name: "Garden", postIDs: [postID], isPrivate: false})
    const page = await open(t, owner, "/favgroup/claire/garden")
    const options = ["Reorder", "Remove", "Add", "Edit", "Remap", "Delete"]
    await page.locator(".group-opt").nth(options.indexOf(action)).click()
    return {owner, page, postID}
}

export const editTranslation = async (t: Context, api: Client, postID: string) => {
    const page = await open(t, api, "/post/" + postID + "/garden?order=2", "notes")
    await page.locator(".titlebar-user-text").waitFor()
    const buttons = page.locator(".note-editor-button")
    // Switch to drawing mode before editing the note.
    await buttons.nth(9).dispatchEvent("click")
    await page.locator(".note-editor svg svg[width][height]").first().dispatchEvent("dblclick")
    await page.locator(".edit-note-textarea").last().fill("Greetings")
    await page.locator(".edit-note-dialog").getByRole("button", {name: "Edit", exact: true}).click()
    await buttons.nth(4).dispatchEvent("click")
    await page.locator(".dialog-input").fill("Better translation")
    return page
}