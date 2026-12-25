/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState, useReducer} from "react"
import {useThemeSelector, useInteractionActions, useSessionSelector, useSessionActions,
usePostDialogSelector, usePostDialogActions, useActiveActions} from "../../store"
import {useInvalidatePost} from "../../api"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"
import UploadIcon from "../../assets/svg/upload-arrow.svg"
import {motion, useDragControls} from "framer-motion"
import "../dialog.less"

const AttachSourceDialog: React.FunctionComponent = (props) => {
    const {i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {setSessionFlag} = useSessionActions()
    const {session} = useSessionSelector()
    const {attachSourceID} = usePostDialogSelector()
    const {setActionBanner} = useActiveActions()
    const {setAttachSourceID} = usePostDialogActions()
    const controls = useDragControls()
    const invalidatePost = useInvalidatePost()

    useEffect(() => {
        if (attachSourceID) {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "none"
        } else {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "auto"
            setEnableDrag(true)
        }
    }, [attachSourceID, session])

    const attachSource = async (file: File) => {
        if (!attachSourceID) return
        if (permissions.isMod(session)) {
            const bytes = await functions.image.readFileBytes(file)
            await functions.http.post("/api/post/sourcefile", {postID: attachSourceID.post.postID, 
                bytes: Object.values(bytes)}, session, setSessionFlag)
        }
    }

    const click = (button: "accept" | "reject") => {
        setAttachSourceID(null)
    }

    const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        if (!file) return
        await attachSource(file)
    }

    if (attachSourceID) {
        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{width: "max-content", marginTop: "-25px", paddingLeft: "20px", paddingRight: "20px"}} onMouseEnter={() => setEnableDrag(false)} 
                onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.sidebar.attachSourceFile}</span>
                        </div>
                        <div className="dialog-row-start" style={{marginTop: "10px", width: "100%"}}>
                            <label htmlFor="file-upload" style={{backgroundColor: "var(--buttonBG)"}} className="dialog-button">
                                <UploadIcon className="dialog-button-img-small"/>
                                <span className="dialog-button-text-small">{i18n.buttons.upload}</span>
                            </label>
                            <input id="file-upload" type="file" onChange={(event) => uploadFile(event)}/>
                        </div>
                        <div className="dialog-row">
                            <button onClick={() => click("accept")} className="dialog-button">{i18n.buttons.ok}</button>
                        </div>
                    </div>
                </motion.div>
            </div>
        )
    }
    return null
}

export default AttachSourceDialog