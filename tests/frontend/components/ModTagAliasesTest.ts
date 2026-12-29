/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {post} from "../../Helpers.ts"
import {proposal} from "../Moderation.ts"

test("ModTagAliases: merges the source into the target", async (t) => {
    const postID = await post(["flower"])
    await post(["rose"])
    const data = {tag: "flower", aliasTo: "rose"}
    const admin = await proposal(t, "tag-aliases", "tag/aliasto", data, data)
    assert.deepEqual((await admin.get("post?postID=" + postID)).tags, ["rose"])
    assert.equal((await admin.get("tag?tag=flower")).tag, "rose")
})