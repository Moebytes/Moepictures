/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {generateToken} from "node-2fa"
import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, sql} from "../../Helpers.ts"
import {open} from "../Browser.ts"
import {submit} from "../Dialog.ts"

test("Disable2FADialog: removes the enrolled token", async (t) => {
    const alice = await client("alice")
    await alice.post("2fa/create")
    const {token} = (await sql.token.$2faToken("alice"))!
    await alice.post("2fa/enable", generateToken(token)!)
    const page = await open(t, alice, "/enable-2fa", "2fa/qr")
    await page.getByText("Enabled", {exact: true}).click()
    await submit(page, "POST", "2fa/create", null)
    assert.equal((await alice.session()).$2fa, false)
    assert.ok(!await sql.token.$2faToken("alice"))
})