/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useRef, useState} from "react"
import {useThemeSelector, useInteractionActions, useSessionSelector, useSessionActions,
usePostDialogSelector, usePostDialogActions} from "../../store"
import {useGetPostQuery, useInvalidatePost} from "../../api"
import functions from "../../functions/Functions"
import XIcon from "../../assets/svg/x-button.svg"
import UploadIcon from "../../assets/svg/upload-arrow.svg"
import {motion, useDragControls} from "framer-motion"
import "../dialog.less"

const AttachSourceDialog: React.FunctionComponent = (props) => {
    const {i18n, theme} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {setSessionFlag} = useSessionActions()
    const {session} = useSessionSelector()
    const {attachSourceID} = usePostDialogSelector()
    const {setAttachSourceID} = usePostDialogActions()
    const postID = attachSourceID?.post.postID || ""
    const {currentData: post, isError} = useGetPostQuery({postID}, {skip: !postID})
    const attachment = post?.attachments?.[0]
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)
    const fileInput = useRef<HTMLInputElement>(null)
    const controls = useDragControls()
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

    const changeAttachment = async (file: File) => {
        if (!postID || busy) return
        setBusy(true)
        try {
            if (file.size > 200 * 1024 * 1024) {
                setError(i18n.dialogs.attachSource.error)
                await functions.timeout(3000)
                return setError("")
            }
            const data = new FormData()
            data.append("postID", postID)
            data.append("file", file)
            await functions.http.postForm("/api/post/sourcefile", data, session, setSessionFlag)
            invalidatePost(postID)
        } finally {
            setBusy(false)
        }
    }

    const deleteAttachment = async (file: string) => {
        if (!postID || busy) return
        await functions.http.delete("/api/post/sourcefile", {postID, filekey: file}, session, setSessionFlag)
        invalidatePost(postID)
    }

    if (attachSourceID) {
        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box attach-source" onMouseEnter={() => setEnableDrag(false)}
                onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.sidebar.attachSourceFile}</span>
                        </div>
                        <div className="source-files">
                            <button className="dialog-button" disabled={busy} onClick={() => fileInput.current?.click()}>
                                <UploadIcon className="dialog-button-img-small"/>
                                <span className="dialog-button-text-small">{i18n.buttons.upload}</span>
                            </button>
                            <input ref={fileInput} type="file" disabled={busy} onChange={(event) => {
                                const file = event.target.files?.[0]
                                event.target.value = ""
                                if (file) changeAttachment(file)
                            }}/>
                            {attachment ? 
                            <div className="source-item dialog-text-small"
                                style={{backgroundColor: theme.includes("light") ? "white" : "black"}}>
                                <span title={attachment.name}>{attachment.name}</span>
                                <span>{functions.util.readableFileSize(attachment.size)}</span>
                                <button className="source-remove" disabled={busy} onClick={() => deleteAttachment(attachment.filekey)}>
                                    <XIcon aria-hidden="true"/>
                                </button>
                            </div> : null}
                        </div>
                        {error || isError ? <span role="alert" className="dialog-text-small">{error || i18n.toast.error}</span> : null}
                        <button onClick={() => setAttachSourceID(null)} className="dialog-button">{i18n.buttons.ok}</button>
                    </div>
                </motion.div>
            </div>
        )
    }
    return null
}

export default AttachSourceDialog