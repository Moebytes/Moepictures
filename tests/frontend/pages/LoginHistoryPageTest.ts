import assert from "assert/strict"
import {test} from "../../Test.ts"
import {base, client} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("LoginHistoryPage: signs out other sessions only", async t => {
    const alice = await client("alice")
    const other = await client("alice")
    const page = await open(t, alice, "/login-history", "user/login/history")
    const [response] = await Promise.all([
        page.waitForResponse(base + "/api/user/logout-sessions"),
        page.getByRole("button", {name: "Logout Other Sessions"}).click()
    ])
    assert.equal(response.status(), 200)
    assert.equal((await alice.session()).username, "alice")
    await other.get("user/session", 401)
})