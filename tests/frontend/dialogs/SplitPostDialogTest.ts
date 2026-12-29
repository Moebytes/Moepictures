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

test("SplitPostDialog: splits only the selected page", async (t) => {
    const {admin, postID} = await publish(t, true)
    const page = await postAction(t, admin, postID, "Split Child Posts", 2)
    await page.locator(".dialog-checkbox").first().click()
    await submit(page, "POST", "post/split", {postID, order: 2, mergeSubsequent: false}, "Split")
    const [child] = await admin.get("post/children?postID=" + postID)
    await checkPages(admin, postID, [png])
    await checkPages(admin, child.postID, [second])
})