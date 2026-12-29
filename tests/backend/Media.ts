/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import sharp from "sharp"
import type {Context} from "../Test.ts"
import {client, post, rows, one, services, type Client} from "../Helpers.ts"
import {png, upload} from "../Uploads.ts"

export const second = await sharp(png).negate().resize(36, 24).png().toBuffer()
export const publish = async (t: Context, multiple = false) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const admin = await client("diana")
    const body = await upload(admin)
    if (multiple) body.imageChunks.push(...(await upload(admin, second)).imageChunks)
    await admin.post("post/upload", body)
    const {postID} = await one("SELECT \"postID\" FROM posts")
    return {admin, postID}
}

export const checkPages = async (api: Client, postID: string, pages: Buffer[]) => {
    const {images} = await api.get("post?postID=" + postID)
    assert.deepEqual(images.map((image) => image.order), pages.map((_, i) => i + 1))
    for (const [index, image] of images.entries()) {
        const path = `/${image.type}/${postID}-${image.order}-${image.filename}?hash=${image.pixelHash}`
        assert.deepEqual((await api.get(path)).bytes, pages[index])
    }
}

export const seedTagImage = async () => {
    await post(["iris"])
    const hash = services.util.md5(png)
    await services.files.uploadFile("tag/iris.png", png, false)
    await rows(`UPDATE tags SET creator='alice', image='iris.png', "imageHash"=$1, description='Original' WHERE tag='iris'`, hash)
    return hash
}

export const queue = async (t: Context) => {
    t.mock.method(services.util, "isAnime", async () => true)
    const alice = await client("alice")
    await alice.post("post/upload/unverified", await upload(alice))
    const {postID} = await one("SELECT \"postID\" FROM \"unverified posts\"")
    return {alice, postID}
}