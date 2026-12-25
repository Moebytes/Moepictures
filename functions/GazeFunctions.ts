/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import localforage from "localforage"
import functions from "./Functions"
import {Session} from "../types/Types"

export default class GazeFunctions {
    public static getGazeHistory = async (session: Session) => {
        if (!session.username) return []
        const history = await localforage.getItem<string[]>(`gazeHistory:${session.username}`)
        return history ?? []
    }

    public static saveGazeHistory = async (postID: string, session: Session) => {
        if (!session.username || !postID) return
        const key = `gazeHistory:${session.username}`

        const save = async () => {
            const history = await this.getGazeHistory(session)
            const newHistory = functions.util.appendAndLimit(postID, history, 2000)
            await localforage.setItem(key, newHistory)
        }

        return navigator.locks.request(key, save)
    }

    public static clearGazeHistory = async (session: Session) => {
        if (!session.username) return
        const key = `gazeHistory:${session.username}`
        return navigator.locks.request(key, () => localforage.removeItem(key))
    }
}