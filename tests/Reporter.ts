/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {basename, dirname} from "path"
import {inspect} from "util"

interface Event {
    type: string
    data: {
        name: string
        file: string
        message: string
        skip?: boolean
        details?: {error?: Error, type?: string}
        counts?: {passed: number, failed: number, skipped: number}
    }
}

const color = (code: number, text: string) => (process.env.NO_COLOR && !process.env.FORCE_COLOR) || process.env.FORCE_COLOR === "0" ?
    text : `\x1b[${code}m${text}\x1b[0m`

const heading = (file: string) => {
    const name = basename(file, ".ts")
    if (name.endsWith("Tests")) {
        const group = name.slice(0, -5)
        return ["2FA", "Database", "Cuteness", "Server"].includes(group) ? group :
            group === "Misc" ? "Utilities" : group === "Search" ? "Search" : group + "s"
    }
    const folder = basename(dirname(file))
    return folder[0].toUpperCase() + folder.slice(1)
}

export default async function* reporter(events: AsyncIterable<Event>) {
    let last = ""
    let logs = ""
    let summary = ""
    for await (const {type, data} of events) {
        if (type === "test:stdout" || type === "test:stderr") {
            if (data.message.startsWith("API routes")) summary += data.message
            else logs += data.message
        }
        if (type === "test:pass" || type === "test:fail") {
            if (data.skip) continue
            const title = heading(data.file || "tests/Runner.ts")
            if (last !== title) yield "\n" + color(1, title) + "\n"
            last = title
            const passed = type === "test:pass"
            const mark = passed ? color(32, "✓") : color(31, "✗")
            yield `  ${mark} ${data.name}\n`
            if (!passed) {
                const error = data.details?.error
                yield logs + inspect(error?.cause ?? error, {depth: 4}) + "\n"
            }
            logs = ""
        }
        if (type === "test:summary" && !data.file && data.counts) {
            const {passed, failed, skipped} = data.counts
            yield "\n" + summary + color(failed ? 31 : 32, `${passed} passed, ${failed} failed`) + (skipped ? `, ${skipped} skipped` : "") + "\n"
        }
    }
}