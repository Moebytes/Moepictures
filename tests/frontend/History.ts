/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import type {Page} from "playwright-core"
import {type Client, client} from "../Helpers.ts"
import type {Context} from "../Test.ts"
import {open} from "./Browser.ts"

export const confirmHistory = async (page: Page, action: string, endpoint: string, button = "Yes") => {
    await page.locator(".historyrow-options-container").filter({hasText: new RegExp("^" + action + "$")}).last().click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/" + endpoint),
        page.getByRole("button", {name: button, exact: true}).click()
    ])
    assert.equal(response.status(), 200, await response.text())
    return response.request()
}

export const deleteRevision = async (page: Page, admin: Client, entity: string, params: {[key: string]: string}) => {
    const endpoint = entity + "/history"
    const path = endpoint + "?" + new URLSearchParams(params)
    const revisions: {historyID: string}[] = await admin.get(path)
    assert.equal(revisions.length, 2)
    const request = await confirmHistory(page, "Delete", endpoint + "/delete")
    assert.equal(request.method(), "DELETE")
    assert.deepEqual(Object.fromEntries(new URL(request.url()).searchParams), {...params, historyID: revisions[1].historyID})
    const remaining: {historyID: string}[] = await admin.get(path)
    assert.deepEqual(remaining.map((row) => row.historyID), [revisions[0].historyID])
}

export const searchUserHistory = async (t: Context, entity: string, excluded: string[]) => {
    const endpoint = entity + "/history"
    const path = "/user/alice/" + endpoint + "?query=spring%20garden"
    const page = await open(t, await client("diana"), path, endpoint, (request) => {
        const params = new URL(request.url()).searchParams
        assert.equal(params.get("username"), "alice")
        assert.equal(params.get("query"), "spring garden")
        for (const key of excluded) assert.equal(params.get(key), null, key)
    })
    // Allow the empty result handler to run before checking for invalid fallback requests.
    await page.locator(".history-page .loading-spinner").waitFor({state: "hidden"})
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    const requests = await page.requests()
    assert.ok(!requests.some((r) => new URL(r.url()).pathname === "/api/" + entity), "Unexpected lookup without an ID")
}

export const revertPreview = async (page: Page, endpoint: string) => {
    await page.locator(".history-button").filter({hasText: "Revert"}).click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => new URL(r.url()).pathname === "/api/" + endpoint && r.request().method() === "PUT"),
        page.getByRole("button", {name: "Yes", exact: true}).click()
    ])
    assert.equal(response.status(), 200, await response.text())
    return response.request().postDataJSON()
}