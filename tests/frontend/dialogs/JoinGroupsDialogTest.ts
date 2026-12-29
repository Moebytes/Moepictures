/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {publish, checkPages, second} from "../../backend/Media.ts"
import {png} from "../../Uploads.ts"
import {submit, postAction} from "../Dialog.ts"

test("JoinGroupsDialog: merges all grouped pages", async (t) => {
    const {admin, postID} = await publish(t, true)
    await admin.post("post/split", {postID, order: 2})
    const [child] = await admin.get("post/children?postID=" + postID)
    await admin.post("group", {name: "Flowers", postIDs: [postID, child.postID]})
    const page = await postAction(t, admin, postID, "Join Groups")
    await page.locator(".dialog-checkbox").click()
    await submit(page, "POST", "post/join-groups", {postID, allGroups: true}, "Join")
    await checkPages(admin, postID, [png, second])
})