/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {proposal} from "../Moderation.ts"

test("ModGroups: creates the requested group in order", async (t) => {
    const postIDs = [await post(), await post()].reverse()
    const admin = await proposal(t, "groups", "group", {name: "Plants", postIDs}, {slug: "plants"})
    assert.deepEqual((await admin.get("group?name=plants")).posts.map((p) => p.postID), postIDs)
})