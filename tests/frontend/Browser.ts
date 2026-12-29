/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {after, beforeEach, type Context} from "../Test.ts"
import {join} from "path"
import {chromium, type Page, type Request} from "playwright-core"
import express from "express"
import {app, client, base, one, type Client} from "../Helpers.ts"

// Each test recreates the accounts. Reset their rate counters along with the data.
const limiters = new Set<(key: string) => void>()
for (const {route} of app.router.stack) {
    for (const {handle} of route?.stack ?? []) {
        if (handle.resetKey) limiters.add(handle.resetKey)
    }
}
beforeEach(() => {
    for (const reset of limiters) {
        for (const key of ["alice", "bob", "claire", "diana", "eve", "127.0.0.1"]) reset(key)
    }
})

const root = join(process.env.TEST_BUILD!, "client")
app.use("/__tests", express.static(root))
const browser = await chromium.launch(process.env.CHROME_PATH ?
    {executablePath: process.env.CHROME_PATH} : {channel: "chrome"})
after(() => browser.close())

export const open = async (t: Context, api: Client, path: string, endpoint?: string | ((url: URL) => boolean),
    check?: (request: Request) => void, width = 1440) => {
    const context = await browser.newContext({viewport: {width, height: 1000}, serviceWorkers: "block"})

    const [name, value] = api.cookie().split("=")
    await context.addCookies([{name, value, url: base, httpOnly: true}])
    await context.route("**/*", (route) => {
        const req = route.request()
        if (new URL(req.url()).origin !== base) return route.abort()
        for (const asset of ["bitcrusher.js", "soundtouch.js"]) {
            if (req.url().endsWith("/" + asset)) return route.fulfill({path: join("assets/audio worklet", asset)})
        }
        if (req.isNavigationRequest()) return route.fulfill({path: join(root, "index.html")})
        return route.continue()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.stack ?? error.message))
    page.on("response", (response) => {
        if (response.status() >= 400 && response.url().startsWith(base + "/api/")) {
            errors.push(response.status() + " " + new URL(response.url()).pathname)
        }
    })
    t.after(async () => {
        if (!t.passed && !page.isClosed()) {
            console.log(page.url(), (await page.locator("body").innerText({timeout: 1000}).catch(() => "")).slice(-500), errors)
        }
        await context.close()
        assert.deepEqual(errors, [], "Unexpected browser or API errors")
    })
    const [response] = await Promise.all([
        endpoint && page.waitForResponse((r) => {
            const url = new URL(r.url())
            return typeof endpoint === "string" ? url.pathname === "/api/" + endpoint : endpoint(url)
        }, {timeout: 6500}),
        page.goto(base + path)
    ])
    if (response) {
        assert.ok(response.ok(), response.url())
        check?.(response.request())
    }
    return page
}

export const revert = async (page: Page, endpoint: string) => {
    await page.locator(".historyrow-options-container").filter({hasText: /^Revert$/i}).last().click()
    const [response] = await Promise.all([
        page.waitForResponse((r) => r.url() === base + "/api/" + endpoint && r.request().method() === "PUT"),
        page.getByRole("button", {name: "Yes", exact: true}).click()
    ])
    assert.equal(response.status(), 200, await response.text())
    return response.request().postDataJSON()
}

export const accountForm = async (t: Context, path: string, username?: string) => {
    const guest = await client(username)
    const page = await open(t, guest, path)
    await page.locator(".sitepage-row img[src*=\"%3Csvg\"]").waitFor()
    const id = decodeURIComponent(guest.cookie().split("=")[1]).slice(2).split(".")[0]
    const {session} = await one("SELECT session FROM sessions WHERE \"sessionID\" = $1", id)
    assert.ok(session.captchaAnswer, "The displayed captcha must be stored in the same browser session")
    return {page, guest, captcha: session.captchaAnswer}
}

export const message = async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const messageID = await alice.post("message/create", {title: "Spring drawing", content: "Hello Bob!", r18: false, recipients: ["bob"]})
    return {alice, bob, messageID}
}

export const search = async (t: Context, route: string, expected: {[key: string]: string}) => {
    await open(t, await client("diana"), "/" + route + "?query=rose%20%26%20lily&page=13", "search/" + route, (request) => {
        const params = new URL(request.url()).searchParams
        assert.equal(params.get("query"), "rose & lily")
        for (const [key, value] of Object.entries(expected)) assert.equal(params.get(key), value, key)
    })
}