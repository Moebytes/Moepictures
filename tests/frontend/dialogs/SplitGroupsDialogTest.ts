/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../../Test.ts"
import {services} from "../../Helpers.ts"
import {publish, checkPages, second} from "../../backend/Media.ts"
import {png} from "../../Uploads.ts"
import {submit, postAction} from "../Dialog.ts"

test("SplitGroupsDialog: moves the selected image into a group", async (t) => {
    const {admin, postID} = await publish(t, true)
    t.mock.method(services.sources, "sourceLookup", async () => ({
        rating: "cute", source: {source: "https://example.org/art/123", title: "Flowers"}
    }))
    t.mock.method(services.tags, "tagLookup", async () => ({
        type: "image", rating: "cute", style: "2d", artists: [{tag: "alice"}], characters: [], series: [],
        tags: ["garden"], meta: [], newTags: []
    }))
    const page = await postAction(t, admin, postID, "Split Groups", 2)
    await page.locator(".dialog-checkbox").click()
    await submit(page, "POST", "post/split-groups", {postID, order: 2}, "Split")
    const [group] = await admin.get("groups?postID=" + postID)
    await checkPages(admin, postID, [png])
    await checkPages(admin, group.posts[1].postID, [second])
})