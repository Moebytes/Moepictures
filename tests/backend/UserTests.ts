/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import type {Session} from "../../types/Types.ts"
import {client, post, rows, one, services, password, mail, sql} from "../Helpers.ts"
import {png} from "../Uploads.ts"

const note = {transcript: "Bonjour", translation: "Hello", x: 3, y: 4, width: 24, height: 12,
    imageWidth: 64, imageHeight: 64, imageHash: "abc", rotation: 0}

const mailPath = () => {
    const link = new URL((mail.mock.calls.at(-1)!.arguments[2]!.props as {link: string}).link)
    return link.pathname.slice("/api/".length) + link.search
}

test("POST /api/user/signup: normalizes the username", async () => {
    const guest = await client()
    const data = {username: "  Violet ", email: "violet@example.org", password}
    const captchaResponse = await guest.captcha()
    assert.equal(await guest.post("user/signup", {...data, captchaResponse: "incorrect"}, 400), "Bad captchaResponse")
    await guest.post("user/signup", {...data, captchaResponse})
    const user = await sql.user.user("violet")
    assert.ok(user)
    assert.equal(user.role, "user")
    assert.equal(user.emailVerified, true)
    assert.notEqual(user.password, password)
})

test("POST /api/user/login: accepts mixed case", async () => {
    const guest = await client()
    const captchaResponse = await guest.captcha()
    await guest.post("user/login", {username: "Alice", password, captchaResponse})
    assert.equal((await guest.session()).username, "alice")
})

test("POST /api/user/logout: clears the session", async () => {
    const guest = await client("alice")
    await guest.post("user/logout")
    await guest.post("client-key", {publicKey: "test-client"})
    assert.equal((await guest.session()).username, undefined)
})

test("POST /api/user/changebio: trims text and protects private fields", async () => {
    const alice = await client("alice")
    assert.equal(await alice.request("POST", "user/changebio", {bio: "ignored"}, 400, {"x-csrf-token": ""}), "Bad CSRF token")
    const unverified = await client("eve")
    await unverified.post("user/changebio", {bio: "ignored"}, 403)
    await alice.post("user/changebio", {bio: "  Spring flowers  "})
    const profile = await unverified.get("user?username=ALICE")
    assert.equal(profile.bio, "Spring flowers")
    for (const key of ["password", "ips", "email", "accountToken", "savedSearches", "blacklist", "$2fa"]) {
        assert.ok(!(key in profile), key)
    }
    const session = await alice.session()
    for (const key of ["csrfSecret", "captchaAnswer", "authenticatedAt", "ips", "password"]) assert.ok(!(key in session))
})

test("POST /api/user/logout-sessions: keeps the current session", async () => {
    const first = await client("alice")
    const second = await client()
    const captchaResponse = await second.captcha()
    await second.post("user/login", {username: "alice", password: "wrong", captchaResponse}, 400)
    assert.equal((await second.session()).username, undefined)
    await second.post("user/login", {username: "alice", password, captchaResponse})
    await first.post("user/logout-sessions")
    assert.equal((await first.session()).username, "alice")
    await second.get("user/session", 401)
    assert.deepEqual((await rows("SELECT type FROM \"login history\" ORDER BY \"loginID\"")).map((r) => r.type),
        ["login", "login failed", "login"])
})

test("POST /api/user/resetpassword: rejects reused tokens", async () => {
    const guest = await client()
    const other = await client("alice")
    await guest.post("user/forgotpassword", {email: "alice@example.org", captchaResponse: await guest.captcha()})
    assert.equal(mail.mock.callCount(), 1)
    const [recipient, , template] = mail.mock.calls[0].arguments
    assert.equal(recipient, "alice@example.org")
    const token = new URL((template!.props as {link: string}).link).searchParams.get("token")
    assert.ok(token)
    assert.notEqual((await sql.token.passwordToken("alice"))!.token, token)
    const data = {username: "alice", token, password: "New-password-4455"}
    await guest.post("user/resetpassword", {...data, token: "invalid"}, 400)
    await guest.post("user/resetpassword", {...data, username: "bob"}, 400)
    const stale = await sql.token.passwordToken("alice")
    assert.equal(await sql.token.deletePasswordToken("alice", "stale hash"), false)
    await guest.post("user/resetpassword", data)
    assert.equal(await sql.token.deletePasswordToken("alice", stale!.token), false)
    await guest.post("user/resetpassword", data, 400)
    await other.get("user/session", 401)
    const fresh = await client()
    await fresh.post("user/login", {...data, captchaResponse: await fresh.captcha()})
    assert.equal((await fresh.session()).username, "alice")
})

test("POST /api/user/upscaledimages: resets the premium preference", async () => {
    const alice = await client("alice")
    await alice.post("user/upscaledimages", {}, 402)
    const premium = await client("claire")
    await premium.post("user/upscaledimages")
    assert.equal((await premium.session()).upscaledImages, true)
    await premium.post("user/upscaledimages", {reset: true})
    assert.equal((await premium.session()).upscaledImages, false)
    await alice.post("user/r18", {r18: true}, 403)
})

test("POST /api/user/themesettings: validates theme and hue", async () => {
    const alice = await client("alice")
    const theme = {theme: "light", hue: 140, saturation: 80, lightness: 70}
    await alice.post("user/themesettings", theme)
    await alice.post("user/themesettings", {...theme, hue: 3.5}, 400)
    await alice.post("user/themesettings", {...theme, theme: "invalid"}, 400)
    assert.deepEqual((await alice.session()).themeSettings, theme)
})

test("PUT /api/user/savesearch: renames a saved search", async () => {
    const alice = await client("alice")
    const premium = await client("claire")
    const search = {name: "blue", tags: "blue-sky clouds"}
    await alice.post("user/savesearch", search, 402)
    await premium.post("user/savesearch", search)
    assert.deepEqual((await premium.session()).savedSearches, {blue: search.tags})
    await premium.put("user/savesearch", {...search, key: "sky", tags: "clouds"})
    assert.deepEqual((await premium.session()).savedSearches, {sky: "clouds"})
})

test("PUT /api/user/syncgaze: deduplicates and clears views", async () => {
    const premium = await client("claire")
    const sync = (history: string[], clear = false, status?: number) => premium.put("user/syncgaze", {history, clear}, status)
    await sync(["5", "7", "9"])
    assert.deepEqual(await sync(["7", "1", "7"]), {history: ["7", "1", "5", "9"]})
    await sync(Array(2001).fill("5"), false, 400)
    assert.deepEqual(await sync([]), {history: ["7", "1", "5", "9"]})
    assert.deepEqual(await sync([], true), {history: []})
})

test("DELETE /api/user/delete: expires existing sessions", async () => {
    const alice = await client("alice")
    const second = await client("alice")
    await alice.delete("user/delete")
    const user = await sql.user.user("alice")
    assert.ok(user?.deletionDate)
    assert.equal(user.deleted, true)
    assert.ok(new Date(user.deletionDate) > new Date())
    assert.equal(await second.get("user/session", 401), "Session expired")
})

test("PUT /api/user/undelete: cancels scheduled deletion", async () => {
    const alice = await client("alice")
    await alice.delete("user/delete")
    const returning = await client("alice")
    await returning.put("user/undelete", {})
    assert.equal((await sql.user.user("alice"))!.deletionDate, null)
})

test("POST /api/user/ban: blocks writes and sends a notice", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    const ban = {username: "alice", reason: "Spam", days: 2}
    await alice.post("user/ban", ban, 403)
    await admin.post("user/ban", {...ban, username: "diana"}, 400)
    await admin.post("user/ban", ban)
    assert.equal((await alice.get("user/ban?username=alice")).reason, "Spam")
    assert.equal(await alice.post("thread/create", {}, 403), "You are banned")
    await admin.post("user/unban", {username: "alice"})
    assert.equal((await alice.session()).banned, false)
    assert.deepEqual((await rows("SELECT title FROM messages ORDER BY \"messageID\"")).map((r) => r.title),
        ["Notice: You were banned", "Notice: You were unbanned"])
})

test("POST /api/user/promote: refreshes the active role", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    await admin.post("user/promote", {username: "alice", role: "mod"}, 400)
    await admin.post("user/promote", {username: "alice", role: "contributor"})
    assert.equal((await alice.session()).role, "contributor")
    assert.equal((await one("SELECT role FROM users WHERE username = 'alice'")).role, "contributor")
})

test("GET /api/user/verifyemail: consumes the link once", async () => {
    const eve = await client("eve")
    await eve.post("user/verifyemail", {email: "eve@example.org", captchaResponse: await eve.captcha()})
    const verify = mailPath()
    assert.equal(await eve.get(verify, 302), "/verify-email-success")
    await eve.get(verify, 400)
    assert.equal((await eve.session()).emailVerified, true)
})

test("POST /api/user/changeemail: sends a confirmation", async () => {
    const alice = await client("alice")
    const newEmail = "newaddress@example.org"
    await alice.post("user/changeemail", {newEmail, captchaResponse: await alice.captcha()})
    assert.ok(mailPath().startsWith("user/changeemail?"))
    assert.equal((await alice.session()).email, "alice@example.org")
})

test("GET /api/user/changeemail: binds the link to the account", async () => {
    const bob = await client("bob")
    const alice = await client("alice")
    const newEmail = "newaddress@example.org"
    await bob.post("user/changeemail", {newEmail, captchaResponse: await bob.captcha()})
    const change = mailPath()
    await alice.get(change, 400)
    assert.equal(await bob.get(change, 302), "/change-email-success")
    await bob.get(change, 400)
    assert.equal((await bob.session()).email, newEmail)
    assert.equal((await bob.get("user/login/history"))[0].type, "email changed")
    assert.deepEqual(await rows("SELECT * FROM \"email tokens\""), [])
})

test("GET /api/user/verifylogin: trusts a confirmed IP once", async () => {
    await sql.user.updateUser("alice", "ips", ["192.0.2.250"])
    const guest = await client()
    const data = {username: "alice", password, captchaResponse: await guest.captcha()}
    assert.equal(await guest.post("user/login", data, 403), "new IP login location")
    assert.equal((await guest.session()).username, undefined)
    const path = mailPath()
    assert.equal(await guest.get(path, 302), "/verify-login-success")
    await guest.get(path, 400)
    await guest.post("user/login", data)
    assert.equal((await guest.session()).username, "alice")
})

test("POST /api/user/changepassword: expires other sessions", async () => {
    const alice = await client("alice")
    const other = await client("alice")
    const newPassword = "Another-Password-2026"
    await alice.post("user/changepassword", {oldPassword: "invalid", newPassword}, 400)
    await alice.post("user/changepassword", {oldPassword: password, newPassword})
    assert.equal(mail.mock.calls[0].arguments[0], "alice@example.org")
    await other.get("user/session", 401)
    assert.equal((await alice.session()).username, "alice")
})

test("POST /api/user/changeusername: updates favorites and enforces cooldown", async () => {
    const owner = await client("claire")
    await sql.tag.insertTag("flower", "tag")
    await owner.post("tagfavorite/toggle", {tag: "flower"})
    const captchaResponse = await owner.captcha()
    await owner.post("user/changeusername", {newUsername: "Rose", captchaResponse})
    assert.equal((await owner.session()).username, "rose")
    assert.equal((await one("SELECT username FROM \"tag favorites\"")).username, "rose")
    await owner.post("user/changeusername", {newUsername: "Daisy", captchaResponse}, 429)
})

test("POST /api/user/r18: restricts visibility to the owner", async () => {
    const admin = await client("diana")
    await admin.post("user/r18", {r18: true}, 403)
    await rows("UPDATE users SET username = 'moebytes' WHERE username = 'alice'")
    const owner = await client("moebytes")
    await owner.post("user/r18", {r18: true})
    assert.equal((await owner.session()).showR18, true)
    assert.equal((await sql.user.user("moebytes"))!.showR18, true)
    await owner.post("user/r18", {})
    assert.equal((await owner.session()).showR18, false)
})

test("GET /api/user/checkmail: clears unread status", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const topic = {title: "Garden", content: "What flowers do you like?", r18: false}
    await bob.post("message/create", {...topic, recipients: ["alice"]})
    assert.equal(await bob.get("user/checkmail"), false)
    assert.equal(await alice.get("user/checkmail"), true)
    await alice.post("message/bulkread", {readStatus: true})
    assert.equal(await alice.get("user/checkmail"), false)
})

test("POST /api/user/ban: deduplicates note reversions", async () => {
    const admin = await client("diana")
    const editor = await client("claire")
    const postID = await post()
    await admin.post("note/save", {postID, order: 1, data: [note]})
    for (const translation of ["change", "another change"]) {
        await editor.put("note/save", {postID, order: 1, data: [{...note, translation}]})
    }
    const result = await admin.post("user/ban", {username: "claire", reason: "Spam", deleteHistoryChanges: true})
    assert.deepEqual(result.revertNoteIDs, [{postID, order: 1}])
    const path = "note/history?postID=" + postID + "&order=1"
    const history = await admin.get(path)
    assert.equal(history.length, 1)
    await admin.put("note/save", {postID, order: 1, data: history[0].notes, silent: true})
    assert.equal((await admin.get("notes?postID=" + postID))[0].translation, "Hello")
    assert.deepEqual(await admin.get(path), history)
})

test("POST /api/user/pfp: stores the avatar", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const alice = await client("alice")
    await alice.post("user/pfp", {bytes: [...png]}, 201)
    const profile = await alice.session()
    assert.equal(profile.image, "alice.png")
    assert.deepEqual((await alice.get("/pfp/alice.png")).bytes, png)
})

test("DELETE /api/user/pfp: removes the avatar", async (t) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const alice = await client("alice")
    await alice.post("user/pfp", {bytes: [...png]}, 201)
    await alice.delete("user/pfp")
    assert.equal((await alice.session()).image, null)
    await alice.get("/pfp/alice.png", 404)
})

test("GET /api/user: omits private data", async () => {
    const guest = await client()
    const profile = await guest.get("user?username=ALICE")
    assert.equal(profile.username, "alice")
    assert.ok(!("email" in profile))
    assert.ok(!("password" in profile))
})

test("GET /api/user/session: hides secrets", async () => {
    const alice = await client("alice")
    const session = await alice.session()
    assert.equal(session.username, "alice")
    assert.ok(session.csrfToken)
    assert.ok(!("password" in session))
    assert.ok(!("csrfSecret" in session))
})

test("POST /api/user/autosearchinterval: clamps short intervals", async () => {
    const alice = await client("alice")
    await alice.post("user/autosearchinterval", {interval: 0.1})
    assert.equal((await alice.session()).autosearchInterval, 1000)
})

test("POST /api/user/cookieconsent: records consent", async () => {
    const alice = await client("alice")
    await alice.post("user/cookieconsent", {consent: true})
    assert.equal((await alice.session()).cookieConsent, true)
})

test("POST /api/user/savesearch: requires premium", async () => {
    const alice = await client("alice")
    const premium = await client("claire")
    const search = {name: "sky", tags: "clouds"}
    await alice.post("user/savesearch", search, 402)
    await premium.post("user/savesearch", search)
    assert.deepEqual((await premium.session()).savedSearches, {sky: "clouds"})
})

test("DELETE /api/user/savesearch/delete: removes a search", async () => {
    const premium = await client("claire")
    await premium.post("user/savesearch", {name: "sky", tags: "clouds"})
    await premium.delete("user/savesearch/delete?name=sky")
    assert.deepEqual((await premium.session()).savedSearches, {})
})

test("POST /api/user/blacklist: stores excluded tags", async () => {
    const alice = await client("alice")
    await alice.post("user/blacklist", {blacklist: "pink"})
    assert.equal((await sql.user.user("alice"))!.blacklist, "pink")
})

test("POST /api/user/verifyemail: sends a verification link", async () => {
    const eve = await client("eve")
    await eve.post("user/verifyemail", {email: "eve@example.org", captchaResponse: await eve.captcha()})
    assert.ok(mailPath().startsWith("user/verifyemail?"))
    assert.equal((await eve.session()).emailVerified, false)
})

test("POST /api/user/forgotpassword: sends a reset link", async () => {
    const guest = await client()
    await guest.post("user/forgotpassword", {email: "alice@example.org", captchaResponse: await guest.captcha()})
    assert.equal(mail.mock.calls[0].arguments[0], "alice@example.org")
    assert.ok(mailPath().includes("token="))
})

test("GET /api/user/favorites: respects privacy", async () => {
    const alice = await client("alice")
    const bob = await client("bob")
    const postID = await post()
    await alice.post("favorite/update", {postID, favorited: true})
    const path = "user/favorites?username=alice&rating=all"
    assert.equal((await bob.get(path))[0].postID, postID)
    await alice.post("user/favoritesprivacy")
    assert.deepEqual(await bob.get(path), [])
})

test("GET /api/user/uploads: filters by uploader", async () => {
    const postID = await post()
    const guest = await client()
    assert.equal((await guest.get("user/uploads?username=alice&rating=all"))[0].postID, postID)
    assert.deepEqual(await guest.get("user/uploads?username=bob&rating=all"), [])
})

test("GET /api/user/favgroups: lists saved groups", async () => {
    const premium = await client("claire")
    const postID = await post()
    await premium.post("favgroup/update", {postIDs: [postID], name: "Plants", isPrivate: false})
    assert.equal((await premium.get("user/favgroups"))[0].name, "Plants")
})

test("GET /api/user/comments: lists authored comments", async () => {
    const alice = await client("alice")
    const postID = await post()
    await alice.post("comment/create", {postID, comment: "Sunshine"})
    assert.equal((await alice.get("user/comments?sort=date"))[0].comment, "Sunshine")
})

test("GET /api/user/forumposts: lists authored topics", async () => {
    const alice = await client("alice")
    await alice.post("thread/create", {title: "Garden", content: "What flowers do you like?", r18: false})
    assert.equal((await alice.get("user/forumposts?sort=date")).length, 1)
})

test("GET /api/user/ban: returns the reason", async () => {
    const alice = await client("alice")
    const admin = await client("diana")
    await admin.post("user/ban", {username: "alice", reason: "Spam", days: 2})
    assert.equal((await alice.get("user/ban?username=alice")).reason, "Spam")
})

test("POST /api/user/unban: restores access", async () => {
    const admin = await client("diana")
    const alice = await client("alice")
    await admin.post("user/ban", {username: "alice", reason: "Spam", days: 2})
    await admin.post("user/unban", {username: "alice"})
    assert.equal((await alice.session()).banned, false)
})

test("GET /api/user/history: lists viewed posts", async () => {
    const premium = await client("claire")
    const postID = await post()
    await premium.post("post/view", {postID})
    assert.equal((await premium.get("user/history?sort=date"))[0].postID, postID)
})

test("DELETE /api/user/history/delete: removes a view", async () => {
    const premium = await client("claire")
    const postID = await post()
    await premium.post("post/view", {postID})
    await premium.delete("user/history/delete?postID=" + postID)
    assert.deepEqual(await premium.get("user/history"), [])
})

test("GET /api/user/login/history: records a login", async () => {
    const alice = await client("alice")
    assert.equal((await alice.get("user/login/history"))[0].type, "login")
})

test("GET /api/user/edit/counts: counts tag edits", async () => {
    const editor = await client("claire")
    await post()
    await editor.put("tag/edit", {tag: "flower", description: "A spring flower"})
    assert.equal(Number((await editor.get("user/edit/counts")).tagEdits), 1)
})

const toggle = async (path: string, key: keyof Session) => {
    const alice = await client("alice")
    const initial = (await alice.session())[key]
    await alice.post(path)
    assert.equal((await alice.session())[key], !initial)
    await alice.post(path)
    assert.equal((await alice.session())[key], Boolean(initial))
}

test("POST /api/user/favoritesprivacy: toggles public favorites", () => toggle("user/favoritesprivacy", "publicFavorites"))
test("POST /api/user/tagfavoritesprivacy: toggles public tag favorites", () => toggle("user/tagfavoritesprivacy", "publicTagFavorites"))
test("POST /api/user/showrelated: toggles related posts", () => toggle("user/showrelated", "showRelated"))
test("POST /api/user/showtooltips: toggles tooltips", () => toggle("user/showtooltips", "showTooltips"))
test("POST /api/user/showtagtooltips: toggles tag tooltips", () => toggle("user/showtagtooltips", "showTagTooltips"))
test("POST /api/user/showtagbanner: toggles tag banner", () => toggle("user/showtagbanner", "showTagBanner"))
test("POST /api/user/downloadpixivid: toggles Pixiv filenames", () => toggle("user/downloadpixivid", "downloadPixivID"))
test("POST /api/user/forcenotebubbles: toggles note bubbles", () => toggle("user/forcenotebubbles", "forceNoteBubbles"))
test("POST /api/user/livemodelpreview: toggles live model preview", () => toggle("user/livemodelpreview", "liveModelPreview"))
test("POST /api/user/liveanimationpreview: toggles live animation preview", () => toggle("user/liveanimationpreview", "liveAnimationPreview"))