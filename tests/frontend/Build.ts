/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {resolve} from "path"
import {createRsbuild} from "@rsbuild/core"
import {pluginReact} from "@rsbuild/plugin-react"
import {pluginNodePolyfill} from "@rsbuild/plugin-node-polyfill"
import {pluginLess} from "@rsbuild/plugin-less"

export const buildClient = async (root: string) => {
    const builder = await createRsbuild({rsbuildConfig: {
        plugins: [pluginReact(), pluginLess(), pluginNodePolyfill()],
        source: {entry: {index: "./tests/frontend/Client.tsx"}},
        resolve: {alias: {"../structures/Decryption$": resolve("structures/Decryption.example.ts")}},
        tools: {rspack: (config) => {
            config.module!.rules!.push({test: /\.svg$/, type: "javascript/auto", use: ["@svgr/webpack"]})
        }},
        logLevel: "error",
        performance: {printFileSize: false},
        output: {target: "web", distPath: {root}, assetPrefix: "/__tests/", minify: false, sourceMap: false}
    }})
    await builder.build()
}