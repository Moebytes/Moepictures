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
    history: string[]
    pending: string[]
    clear?: boolean
    lastSync: number
}

export default class GazeFunctions {
    private static syncInterval = 5 * 60 * 1000

    private static readSyncState = async (key: string): Promise<GazeSyncState> => {
        const stored = await localforage.getItem<GazeSyncState>(key)
        return Array.isArray(stored?.pending) ? stored : {history: [], pending: [], lastSync: 0}
    }

    public static getGazeHistory = async (session: Session) => {
        if (!session.username) return []
        const syncState = await this.readSyncState(`gazeHistory:${session.username}`)
        return syncState.history
    }

    public static saveGazeHistory = async (postID: string, session: Session) => {
        if (!session.username || !postID) return
        const key = `gazeHistory:${session.username}`

        const save = async () => {
            const state = await this.readSyncState(key)
            const history = functions.util.appendAndLimit(String(postID), state.history, 2000)
            const pending = functions.util.appendAndLimit(String(postID), state.pending, 2000)
            await localforage.setItem(key, {...state, history, pending})
        }

        return navigator.locks.request(key, save)
    }

    public static clearGazeHistory = async (session: Session) => {
        if (!session.username) return
        const key = `gazeHistory:${session.username}`
        await navigator.locks.request(key, () => localforage.setItem(key, {history: [], pending: [], clear: true, lastSync: 0}))
        if (navigator.onLine) await this.syncGazeHistory(session, true).catch(console.error)
    }

    public static syncGazeHistory = async (session: Session, force?: boolean) => {
        if (!session.username || !session.emailVerified || !permissions.isPremium(session)) return
        const key = `gazeHistory:${session.username}`

        await navigator.locks.request(key, async () => {
            const state = await this.readSyncState(key)
            const lastSync = Date.now()
            if (!force && lastSync - state.lastSync < this.syncInterval) return

            const synced = await functions.http.put("/api/user/syncgaze", {history: state.pending, clear: state.clear}, session)
            const history = synced.history.map(String)
            await localforage.setItem(key, {history, pending: [], lastSync})
            if (state.clear || state.pending.length || history.length !== state.history.length || 
                history.some((id, i) => id !== state.history[i])) {
                const channel = new BroadcastChannel(key)
                channel.postMessage("refresh")
                channel.close()
            }
        })
    }
}