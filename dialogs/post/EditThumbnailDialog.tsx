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
import HistoryIcon from "../../assets/svg/history-thin.svg"
import UploadIcon from "../../assets/svg/upload-arrow.svg"
import Carousel from "../../components/site/Carousel"
import {motion, useDragControls} from "framer-motion"
import {ThumbnailUpdate} from "../../types/PostTypes"
import "../dialog.less"

const EditThumbnailDialog: React.FunctionComponent = (props) => {
    const [ignored, forceUpdate] = useReducer((x) => x + 1, 0)
    const {theme, siteHue, siteSaturation, siteLightness, i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {setSessionFlag} = useSessionActions()
    const {session} = useSessionSelector()
    const {editThumbnailID} = usePostDialogSelector()
    const {setActionBanner} = useActiveActions()
    const {setEditThumbnailID} = usePostDialogActions()
    const [images, setImages] = useState([] as string[])
    const [thumbnail, setThumbnail] = useState("")
    const [order, setOrder] = useState(1)
    const controls = useDragControls()
    const invalidatePost = useInvalidatePost()

    const loadImages = async () => {
        if (!editThumbnailID) return
        let images = [] as string[]
        for (let i = 0; i < editThumbnailID.post.images.length; i++) {
            let image = editThumbnailID.post.images[i]
            if (typeof image === "string") throw new Error("History state")
            let thumbnail = functions.link.getThumbnailLink(image, "massive", session)
            const decrypted = await functions.crypto.decryptThumb(thumbnail, session)
            images.push(decrypted)
        }
        setImages(images)
        setThumbnail(images[editThumbnailID.order - 1])
        setOrder(editThumbnailID.order)
    }

    useEffect(() => {
        if (editThumbnailID) {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "none"
            loadImages()
        } else {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "auto"
            setEnableDrag(true)
            setThumbnail("")
            setOrder(1)
        }
    }, [editThumbnailID, session])

    const updateThumbnail = async (updateAll?: boolean) => {
        if (!editThumbnailID) return
        if (permissions.isMod(session)) {
            let thumbnails = [] as ThumbnailUpdate[]
            for (let i = 0; i < images.length; i++) {
                if (!updateAll) if (i !== order - 1) continue
                const bytes = await functions.http.getBuffer(images[i])
                const result = functions.byte.bufferFileType(bytes)?.[0] || {}
                const thumbnailExt = result.typename || "jpg"
                thumbnails.push({order: i + 1, thumbnail: images[i], thumbnailExt})
            }
            await functions.http.put("/api/post/thumbnail", {postID: editThumbnailID.post.postID, 
            unverified: editThumbnailID.unverified, thumbnails}, session, setSessionFlag)
            invalidatePost(editThumbnailID.post.postID)
            setActionBanner("edit-thumbnail")
        }
    }

    const click = (button: "accept" | "reject", updateAll?: boolean) => {
        if (button === "accept") {
            updateThumbnail(updateAll)
        }
        setEditThumbnailID(null)
    }

    const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        if (!file) return
        const bytes = await functions.image.readFileBytes(file)
        const base64 = functions.byte.arrayBufferToBase64(new Uint8Array(bytes).buffer)
        images[order - 1] = base64
        setImages(structuredClone(images))
        setThumbnail(base64)
    }

    const autoGenerate = async () => {
        if (!editThumbnailID) return
        let image = editThumbnailID.post.images[order - 1]
        const imageLink = typeof image === "string" ? await functions.link.getPostImage(editThumbnailID.post, order - 1, session, false) 
            : functions.link.getImageLink(image)
        const decrypted = await functions.crypto.decryptItem(imageLink, session)
        const {thumbnail} = await functions.image.thumbnail(decrypted)
        images[order - 1] = thumbnail
        setImages(structuredClone(images))
        setThumbnail(thumbnail)
    }

    const set = (image: string, index: number) => {
        setThumbnail(image)
        setOrder(index + 1)
    }

    if (editThumbnailID) {
        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{width: "max-content", marginTop: "-25px", paddingLeft: "20px", paddingRight: "20px"}} onMouseEnter={() => setEnableDrag(false)} 
                onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.sidebar.editThumbnail}</span>
                        </div>
                        <div className="dialog-row-start" style={{marginTop: "10px", width: "100%"}}>
                            <button onClick={autoGenerate} style={{backgroundColor: "var(--buttonBG)", marginRight: "20px"}} className="dialog-button">
                                <HistoryIcon className="dialog-button-img-small"/>
                                <span className="dialog-button-text-small">{i18n.buttons.autogenerate}</span>
                            </button>
                            <label htmlFor="file-upload" style={{backgroundColor: "var(--buttonBG)"}} className="dialog-button">
                                <UploadIcon className="dialog-button-img-small"/>
                                <span className="dialog-button-text-small">{i18n.buttons.upload}</span>
                            </label>
                            <input id="file-upload" type="file" onChange={(event) => uploadFile(event)}/>
                        </div>
                        {images.length > 1 ? <div className="dialog-row-start" style={{width: "500px"}}>
                            <Carousel images={images} set={set} index={order-1} height={100} marginTop={10}/>
                        </div> : null}
                        {thumbnail ? <div className="dialog-row" style={{justifyContent: "center"}}>
                            <img style={{height: "500px", width: "auto"}} src={thumbnail}/>
                        </div> : null}
                        <div className="dialog-row">
                            <button onClick={() => click("reject")} className="dialog-button">{i18n.buttons.cancel}</button>
                            <button onClick={() => click("accept", true)} style={{backgroundColor: "var(--buttonBG)", marginLeft: "-5px"}} className="dialog-button">{i18n.buttons.updateAll}</button>
                            <button onClick={() => click("accept")} className="dialog-button">{i18n.buttons.update}</button>
                        </div>
                    </div>
                </motion.div>
            </div>
        )
    }
    return null
}

export default EditThumbnailDialog