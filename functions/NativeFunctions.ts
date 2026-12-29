/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import functions from "./Functions"
import {Session} from "../types/Types"

export default class NativeFunctions {
    public static permutations = (query: string) => {
        const words = query.split(/ +/g)
        return words.reduceRight<string[][]>((results, word) => {
            if (!results.length) return [[word]]
            return results.flatMap((result) => [
                [word + "-" + result[0], ...result.slice(1)],
                [word, ...result]
            ])
        }, [])
    }

    public static indexOfMax = (arr: number[]) => {
        if (arr.length === 0) return -1
        let max = arr[0]
        let maxIndex = 0
        for (let i = 1; i < arr.length; i++) {
            if (arr[i] > max) {
                maxIndex = i
                max = arr[i]
            }
        }
        return maxIndex
    }

    public static parseSpaceEnabledSearch = async (query: string, session: Session, setSessionFlag: (value: boolean) => void) => {
        if (!query) return query
        if (query.split(/ +/g).length > 10) return query
        let savedTags = await functions.cache.tagCountsCache(session, setSessionFlag)
        const savedAliases = await functions.cache.aliasCache(session, setSessionFlag)
        let permutations = this.permutations(query)
        let matchesArray = new Array(permutations.length).fill(0)
        let specialFlagsArray = new Array(permutations.length).fill("")
        for (let i = 0; i < permutations.length; i++) {
            for (let j = 0; j < permutations[i].length; j++) {
                if (permutations[i][j]?.startsWith("+-")) {
                    specialFlagsArray[j] = "+-"
                    permutations[i][j] = permutations[i][j].replace("+-", "")
                }
                if (permutations[i][j]?.startsWith("+")) {
                    specialFlagsArray[j] = "+"
                    permutations[i][j] = permutations[i][j].replace("+", "")
                }
                if (permutations[i][j]?.startsWith("-")) {
                    specialFlagsArray[j] = "-"
                    permutations[i][j] = permutations[i][j].replace("-", "")
                }
                if (permutations[i][j]?.startsWith("*")) {
                    specialFlagsArray[j] = "*"
                    permutations[i][j] = permutations[i][j].replace("*", "")
                }
                const exists = savedTags[permutations[i][j]]
                if (exists) matchesArray[i]++
            }
        }
        for (let i = 0; i < permutations.length; i++) {
            for (let j = 0; j < permutations[i].length; j++) {
                for (let savedAlias of savedAliases) {
                    const exists = savedAlias.alias === permutations[i][j]
                    if (exists) matchesArray[i]++
                }
            }
        }
        const index = this.indexOfMax(matchesArray)
        if (index !== -1 && matchesArray[index] !== 0) {
            let queries = [] as string[] 
            for (let j = 0; j < permutations[index].length; j++) {
                queries.push(`${specialFlagsArray[j]}${permutations[index][j]}`)
            }
            return queries.join(" ")
        }
        return query
    }
}