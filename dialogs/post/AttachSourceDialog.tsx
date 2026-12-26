/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useRef, useState} from "react"
import {useThemeSelector, useInteractionActions, useSessionSelector, useSessionActions,
usePostDialogSelector, usePostDialogActions, useFlagActions} from "../../store"
import {useGetPostQuery, useInvalidatePost} from "../../api"
import functions from "../../functions/Functions"
import XIcon from "../../assets/svg/x-button.svg"
import UploadIcon from "../../assets/svg/upload-arrow.svg"
import {motion, useDragControls} from "framer-motion"
import "../dialog.less"

const AttachSourceDialog: React.FunctionComponent = (props) => {
    const {i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {setSessionFlag} = useSessionActions()
    const {session} = useSessionSelector()
    const {attachSourceID} = usePostDialogSelector()
    const {setAttachSourceID} = usePostDialogActions()
    const postID = attachSourceID?.post.postID || ""
    const {currentData: post, isError} = useGetPostQuery({postID}, {skip: !postID})
    const attachment = post?.attachments?.[0]
    const [error, setError] = useState("")
    const [progress, setProgress] = useState<number | null>(null)
    const busy = progress !== null
    const fileInput = useRef<HTMLInputElement>(null)
    const controls = useDragControls()
    const {setPostFlag} = useFlagActions()
    const invalidatePost = useInvalidatePost()

    useEffect(() => {
        if (attachSourceID) {
            setError("")
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "none"
        } else {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "auto"
            setEnableDrag(true)
        }
    }, [attachSourceID, session])

    const updateSourceTag = async (append?: boolean) => {
        if (post?.tags && post.tags.includes("source-available") !== append) {
            const {type, rating, style, tagGroups} = post
            const {artists, characters, series} = await functions.tag.tagCategories(post.tags, session, setSessionFlag)
            const categorized = new Set([...artists, ...characters, ...series].map((t) => t.tag))
            const tags = post.tags.filter((tag) => !categorized.has(tag) && tag !== "source-available")
            if (append) tags.push("source-available")
            await functions.http.put("/api/post/quickedit", {
                postID, type, rating, style, tags, tagGroups,
                artists: artists.map((t) => t.tag),
                characters: characters.map((t) => t.tag),
                series: series.map((t) => t.tag)
            }, session, setSessionFlag)
        }
        invalidatePost(postID)
        setPostFlag(postID)
    }

    const changeAttachment = async (file: File) => {
        if (!postID || busy) return
        try {
            if (file.size > 200 * 1024 * 1024) {
                setError(i18n.dialogs.attachSource.error)
                await functions.timeout(3000)
                return setError("")
            }
            const data = new FormData()
            data.append("postID", postID)
            data.append("file", file)
            setProgress(0)
            await functions.http.postForm("/api/post/sourcefile", data, session, setSessionFlag, (value) => setProgress(value * 0.95))
            setProgress(1)
            await functions.timeout(200)
            await updateSourceTag(true)
        } finally {
            setProgress(null)
        }
    }

    const deleteAttachment = async (file: string) => {
        if (!postID || busy) return
        await functions.http.delete("/api/post/sourcefile", {postID, filekey: file}, session, setSessionFlag)
        await updateSourceTag(false)
    }

    if (attachSourceID) {
        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{width: "max-content", maxWidth: "92vw", marginTop: "-25px", padding: "16px 20px"}}
                onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container" style={{gap: 16}}>
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.sidebar.attachSourceFile}</span>
                        </div>
                        <div className="dialog-center-row" style={{marginTop: 0, gap: 12, flexWrap: "wrap"}}>
                            <button className="dialog-button" disabled={busy || !post?.tags} onClick={() => fileInput.current?.click()}>
                                <UploadIcon className="dialog-button-img-small"/>
                                <span className="dialog-button-text-small">{i18n.buttons.upload}</span>
                            </button>
                            <input ref={fileInput} type="file" disabled={busy} onChange={(event) => {
                                const file = event.target.files?.[0]
                                event.target.value = ""
                                if (file) changeAttachment(file)
                            }}/>
                            {attachment ? <div className="dialog-icon-container dialog-text-small"
                            style={{background: "var(--progressBG)", padding: "4px 8px", borderRadius: 6, maxWidth: "100%", fontSize: 16}}>
                                <span title={attachment.name} style={{overflow: "hidden", 
                                    textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{attachment.name}</span>
                                <span style={{marginLeft: 8, 
                                    whiteSpace: "nowrap"}}>{functions.util.readableFileSize(attachment.size)}</span>
                                <button disabled={busy} onClick={() => deleteAttachment(attachment.filekey)}
                                style={{background: "none", border: "none", color: "var(--text-alt)"}}>
                                    <XIcon className="dialog-x-button" style={{transform: "translateY(-2px)"}}/>
                                </button>
                            </div> : null}
                        </div>
                        {busy && <progress className="dialog-progress" value={progress}/>}
                        {error || isError ? <span className="dialog-validation">{error || i18n.toast.error}</span> : null}
                        <button disabled={busy} onClick={() => setAttachSourceID(null)} className="dialog-button">{i18n.buttons.ok}</button>
                    </div>
                </motion.div>
            </div>
        )
    }
    return null
}

export default AttachSourceDialog