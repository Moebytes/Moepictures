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
    updatedAt: number
    lastSync: number
}

export default class GazeFunctions {
    private static syncInterval = 5 * 60 * 1000

    private static readSyncState = async (key: string) => {
        const stored = await localforage.getItem<GazeSyncState | string[]>(key)
        if (stored && !Array.isArray(stored)) return stored
        return {history: stored ?? [], updatedAt: stored?.length ? 1 : 0, lastSync: 0}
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
            const history = functions.util.appendAndLimit(postID, state.history, 2000)
            await localforage.setItem(key, {...state, history, updatedAt: Date.now()})
        }

        return navigator.locks.request(key, save)
    }

    public static clearGazeHistory = async (session: Session) => {
        if (!session.username) return
        const key = `gazeHistory:${session.username}`
        await navigator.locks.request(key, () => localforage.setItem(key, {history: [], updatedAt: Date.now(), lastSync: 0}))
    }

    public static syncGazeHistory = async (session: Session, force?: boolean) => {
        if (!session.username || !session.emailVerified || !permissions.isPremium(session)) return
        const key = `gazeHistory:${session.username}`

        await navigator.locks.request(key, async () => {
            const state = await this.readSyncState(key)
            const lastSync = Date.now()
            if (!force && lastSync - state.lastSync < this.syncInterval) return

            const {updatedAt, history} = state
            const changed = updatedAt > state.lastSync
            const synced = await functions.http.put("/api/user/syncgaze", {updatedAt, history: changed ? history : undefined}, session)
            await localforage.setItem(key, {history: synced.history ?? history, updatedAt: synced.updatedAt, lastSync})
            if (synced.history) {
                const channel = new BroadcastChannel(key)
                channel.postMessage("refresh")
                channel.close()
            }
        })
    }
}