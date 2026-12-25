/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import localforage from "localforage"
import functions from "./Functions"
import permissions from "../structures/Permissions"
import {Session} from "../types/Types"

interface GazeSyncState {
    lastSync: number
    syncedHash?: string
}

export default class GazeFunctions {
    private static syncInterval = 5 * 60 * 1000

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
        await navigator.locks.request(key, () => localforage.setItem(key, []))
    }

    public static syncGazeHistory = async (session: Session, force?: boolean) => {
        if (!session.username || !session.emailVerified || !permissions.isPremium(session)) return
        const key = `gazeSync:${session.username}`

        await navigator.locks.request(key, {ifAvailable: true}, async (lock) => {
            if (!lock) return
            const state = await localforage.getItem<GazeSyncState>(key)
            const lastSync = Date.now()
            if (state && !force && lastSync - state.lastSync < this.syncInterval) return

            const history = await localforage.getItem<string[]>(`gazeHistory:${session.username}`)
            if (!history) return
            const bytes = new TextEncoder().encode(JSON.stringify(history))
            const digest = await crypto.subtle.digest("SHA-256", bytes)
            const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
            if (hash === state?.syncedHash) return

            await functions.http.post("/api/user/syncgaze", {history}, session)
            await localforage.setItem(key, {lastSync, syncedHash: hash})
        })
    }
}