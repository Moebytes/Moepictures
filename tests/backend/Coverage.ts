/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {after, afterEach} from "../Test.ts"
import {app, client, currentRequests} from "../Helpers.ts"

// Include each Express method/path just once, including routes with a separate body parser.
const routes = new Set<string>()
for (const {route} of app.router.stack) {
    if (!route?.path.startsWith("/api/")) continue
    for (const method of Object.keys(route.methods)) routes.add(method.toUpperCase() + " " + route.path)
}
const exceptions = new Set([
    "DELETE /api/2fa/delete", "POST /api/user/logout", "POST /api/user/logout-sessions",
    "POST /api/misc/captcha", "POST /api/misc/proxy-images", "POST /api/misc/pixiv",
    "POST /api/client-key", "POST /api/server-key", "POST /api/apple/notifications", "POST /api/google/notifications",
    "POST /api/misc/blacklistip", "DELETE /api/misc/unblacklistip"
])

const redirects = new Set(["GET /api/user/verifylogin", "GET /api/user/verifyemail", "GET /api/user/changeemail"])
const successful = new Set<string>()
const redirected = new Set<string>()
const checked = new Set<string>()

afterEach(async (t) => {
    const endpoint = t.name.split(": ")[0]
    if (endpoint === "Database") return
    assert.ok(routes.has(endpoint), "Unknown route " + endpoint)
    const statuses = currentRequests.get(endpoint)
    assert.ok(statuses, "Missing request for " + endpoint)
    if (statuses.some((status) => status >= 200 && status < 300)) successful.add(endpoint)
    if (redirects.has(endpoint) && statuses.includes(302)) redirected.add(endpoint)

    // Check CSRF on the named route once, even for routes with a separate body parser.
    const [method, path] = endpoint.split(" /api/")
    if (method === "GET" || exceptions.has(endpoint) || checked.has(endpoint)) return
    const guest = await client()
    const message = await guest.request(method, path, {}, 400, {"x-csrf-token": ""})
    assert.equal(message, "Bad CSRF token", endpoint)
    checked.add(endpoint)
})

after(() => {
    const covered = new Set([...successful, ...redirected])
    console.log(`API routes exercised: ${covered.size}/${routes.size}. 2xx responses: ${successful.size}. Verified redirects: ${redirected.size}.`)
    if (!process.execArgv.some((arg) => arg.startsWith("--test-name-pattern"))) {
        assert.deepEqual([...routes].filter((route) => !covered.has(route)), [], "Missing a successful dedicated route test")
    }
})