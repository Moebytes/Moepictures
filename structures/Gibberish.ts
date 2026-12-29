/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import gibberishModel from "../assets/json/gibberish-model.json"

const characterCounter = (str: string) => {
    let count = 0
    let lastChar = str.charAt(0)
    for (let i = 1; i < str.length; i++) {
        let currentChar = str.charAt(i)
        if (lastChar === currentChar) {
            count++
            if (count > 3) break
            lastChar = currentChar
        } else {
            count = 0
            lastChar = currentChar
        }
    }
    return count > 3
}

const acceptedChars = "abcdefghijklmnopqrstuvwxyz "

const averageTransitionProbability = (line: string, matrix: number[][]) => {
    const indices = line.toLowerCase().split("").map((char) => acceptedChars.indexOf(char)).filter((index) => index >= 0)
    let logProbability = 1
    for (let i = 1; i < indices.length; i++) {
        logProbability += matrix[indices[i - 1]][indices[i]]
    }
    return Math.exp(logProbability / Math.max(1, indices.length - 1))
}

const detectGibberish = (line: string) => {
    const val1 = averageTransitionProbability(line, gibberishModel.matrix) <= gibberishModel.threshold
    const val2 = characterCounter(line)
    return [val1, val2].filter(Boolean).length
}

export default detectGibberish