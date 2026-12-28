/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import type {Client} from "./Helpers.ts"
import {randomUUID} from "crypto"
import sharp from "sharp"

export const png = await sharp({create: {width: 48, height: 32, channels: 3, background: "#74bc91"}}).png().toBuffer()

export const upload = async (api: Client, bytes: Buffer = png, ext = "png") => {
    const fileID = randomUUID()
    const name = "garden." + ext
    const imageChunks: {fileID: string, index: number, name: string, link: string, ext: string, size: number}[] = []
    const middle = Math.floor(bytes.length / 2)
    for (const index of [2, 1]) {
        const chunk = {fileID, index, name, link: name, ext, size: bytes.length}
        const form = new FormData()
        form.set("metadata", JSON.stringify(chunk))
        form.set("bytes", new Blob([new Uint8Array(index === 1 ? bytes.subarray(0, middle) : bytes.subarray(middle))]), "part")
        await api.post("post/image-chunk", form)
        imageChunks.push(chunk)
    }
    return {
        imageChunks, upscaledChunks: [] as typeof imageChunks, type: "image", rating: "cute", style: "2d",
        source: {title: "Garden", artist: "Alice"}, artists: [{tag: "alice"}], characters: [], series: [],
        tags: ["garden"], newTags: [{tag: "garden", description: "A garden"}] as {tag: string, description?: string, image?: string, ext?: string, bytes?: number[]}[], tagGroups: []
    }
}