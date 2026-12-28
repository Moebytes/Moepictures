#!/usr/bin/env node
/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

// Stand in for the Python executables while exercising file I/O, arguments and output parsing.
import assert from "assert/strict"
import {basename} from "path"
import sharp from "sharp"

const [script, ...args] = process.argv.slice(2)
const flags = new Map()
for (let i = 0; i < args.length; i += 2) flags.set(args[i], args[i + 1])
const image = sharp(flags.get("-i"))
const {width: imageWidth, height: imageHeight} = await image.metadata()
assert.deepEqual([imageWidth, imageHeight], [48, 32])
const box = {imageWidth, imageHeight, x: 2, y: 4, width: 16, height: 12}
const emit = (result: object) => console.log(">>>JSON<<<" + JSON.stringify([result]) + ">>>ENDJSON<<<")

switch (basename(script)) {
    case "ocr.py":
        emit({...box, transcript: "こんにちは", translation: "Hello"})
        break
    case "charactersplit.py":
        emit({...box, tags: "iris blue_sky", characterTags: ["iris"]})
        break
    case "wdtagger.py":
        assert.equal(basename(flags.get("-m")), "wdtagger")
        console.log(JSON.stringify({tags: ["blue_sky", "chibi"], characters: ["iris"]}))
        break
    case "imagerater.py":
        console.log("cute")
        break
    case "segmentator.py":
        assert.equal(basename(flags.get("-m")), "anime-segmentation.ckpt")
        await image.ensureAlpha(0.5).png().toFile(flags.get("-o"))
        break
    case "sketchextractor.py":
        assert.equal(basename(flags.get("-m")), "anime2sketch.pth")
        await image.greyscale().png().toFile(flags.get("-o"))
        break
    default:
        throw new Error("Unexpected Python command " + script)
}