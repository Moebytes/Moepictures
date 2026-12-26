/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useRef, useState} from "react"
import {useSearchSelector, useSessionSelector} from "../../store"
import functions from "../../functions/Functions"
import {PostFull} from "../../types/Types"
import LoadingSpinner from "../search/LoadingSpinner"
import PageControls from "../site/PageControls"
import {useGridSize, useGridPageAmount} from "../site/GridControls"
import GazeThumbnail from "./GazeThumbnail"

interface Props {
    page: number
    setPage: (page: number) => void
    query: string
    refreshKey: number
    limit: number
}

const GazeGrid: React.FunctionComponent<Props> = (props) => {
    const {session} = useSessionSelector()
    const {scroll, tiling} = useSearchSelector()
    const {height, columnWidth} = useGridSize()
    const pageAmount = useGridPageAmount()
    const [posts, setPosts] = useState<PostFull[]>([])
    const [maxPage, setMaxPage] = useState(1)
    const [loading, setLoading] = useState(true)
    const scrollRef = useRef<HTMLDivElement>(null)
    const postCache = useRef(new Map<string, PostFull | null>())
    const [syncVersion, setSyncVersion] = useState(0)

    useEffect(() => {
        const channel = new BroadcastChannel(`gazeHistory:${session.username}`)
        channel.onmessage = () => setSyncVersion((version) => version + 1)
        const sync = () => {
            if (navigator.onLine) functions.gaze.syncGazeHistory(session, true)
        }
        sync()
        window.addEventListener("focus", sync)
        return () => {
            channel.close()
            window.removeEventListener("focus", sync)
        }
    }, [session.username, session.csrfToken, session.emailVerified])

    useEffect(() => {
        let cancelled = false
        let observer: IntersectionObserver | undefined
        const cache = postCache.current
        setLoading(true)
        setPosts([])

        const populateCache = async (targetIDs: string[]) => {
            const missing = targetIDs.filter((id) => !cache.has(id))
            for (let i = 0; i < missing.length; i += props.limit) {
                const postIDs = missing.slice(i, i + props.limit)
                const posts = await functions.http.get("/api/posts", {postIDs}, session)
                if (cancelled) return
                for (const id of postIDs) {
                    cache.set(id, null)
                }
                for (const post of posts) {
                    cache.set(String(post.postID), post)
                }
            }
        }

        const loadHistory = async () => {
            let history = await functions.gaze.getGazeHistory(session)
            if (cancelled) return

            const query = props.query.trim().toLowerCase()
            if (query) {
                await populateCache(history)
                if (cancelled) return
                history = history.filter((id) => {
                    const post = cache.get(id)
                    return post?.title?.toLowerCase().includes(query) || 
                        post?.englishTitle?.toLowerCase().includes(query)
                })
            }

            const pages = Math.max(1, Math.ceil(history.length / pageAmount))
            setMaxPage(pages)
            if (!scroll && props.page > pages) return props.setPage(pages)

            let offset = scroll ? 0 : (props.page - 1) * pageAmount

            const loadSlice = async () => {
                const slice = history.slice(offset, offset + (scroll ? props.limit : pageAmount))
                await populateCache(slice)
                if (cancelled) return
                const posts = slice.flatMap((id) => cache.get(id) ?? [])
                setPosts((prev) => scroll ? [...prev, ...posts] : posts)
                setLoading(false)
                offset += slice.length

                if (scroll && offset < history.length && scrollRef.current) {
                    observer = new IntersectionObserver(([entry]) => {
                        if (cancelled || !entry.isIntersecting) return
                        observer?.disconnect()
                        setLoading(true)
                        loadSlice()
                    }, {rootMargin: "0px 0px 300px 0px"})
                    observer.observe(scrollRef.current)
                }
            }

            await loadSlice()
        }

        loadHistory()
        return () => {
            cancelled = true
            observer?.disconnect()
        }
    }, [props.page, pageAmount, props.query, scroll, 
        props.limit, props.refreshKey, syncVersion])

    return (
        <>
        <div className={`gaze-grid gaze-${tiling}`} style={{columnWidth, "--gaze-height": `${height}px`} as React.CSSProperties}>
            {posts.map((post) => <GazeThumbnail key={post.postID} post={post} height={height}/>)}
        </div>
        {loading && <LoadingSpinner/>}
        {scroll && <div ref={scrollRef} style={{minHeight: 1}}/>}
        {!scroll && !loading && <PageControls page={props.page} maxPage={maxPage} setPage={props.setPage} scrollToTop={true}/>}
        </>
    )
}

export default GazeGrid