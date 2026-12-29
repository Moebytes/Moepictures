/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {client, post} from "../../Helpers.ts"
import {open} from "../Browser.ts"

test("GazeGrid: fetches synced posts in viewing order", async (t) => {
    const premium = await client("claire")
    const first = await post()
    await post()
    const history = [await post(), first]
    await premium.put("user/syncgaze", {history})
    await open(t, premium, "/history?type=gaze", "posts", (request) => {
        assert.deepEqual(new URL(request.url()).searchParams.getAll("postIDs"), history)
    })
})