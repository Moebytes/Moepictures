/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState, useRef} from "react"
import {useThemeSelector, useInteractionActions, useTagDialogSelector, 
useTagDialogActions, useSessionSelector, useSessionActions, useLayoutSelector} from "../../store"
import {useInvalidateTag} from "../../api"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"
import {motion, useDragControls} from "framer-motion"
import lewdIcon from "../../assets/icons/lewdgirl.png"
import UploadIcon from "../../assets/svg/upload-arrow.svg"
import XButtonIcon from "../../assets/svg/x-button.svg"
import RadioButtonIcon from "../../assets/svg/radiobutton.svg"
import RadioButtonCheckedIcon from "../../assets/svg/radiobutton-checked.svg"
import "../dialog.less"

const EditTagDialog: React.FunctionComponent = (props) => {
    const {siteHue, siteSaturation, siteLightness, i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {mobile} = useLayoutSelector()
    const {editTagObj} = useTagDialogSelector()
    const {setEditTagObj, setEditTagFlag} = useTagDialogActions()
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState(false)
    const errorRef = useRef<HTMLSpanElement>(null)
    const controls = useDragControls()
    const invalidateTag = useInvalidateTag()

    const filter = functions.color.filter({siteHue, siteSaturation, siteLightness})

    useEffect(() => {
        if (editTagObj) {
            document.body.style.pointerEvents = "none"
            document.body.style.userSelect = "none"
        } else {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "auto"
            setEnableDrag(true)
        }
    }, [editTagObj])

    const editTag = async () => {
        if (!editTagObj) return
        if (permissions.isContributor(session)) {
            setEditTagFlag(true)
        } else {
            const badReason = functions.validation.validateReason(editTagObj.reason, i18n)
            if (badReason) {
                setError(true)
                if (!errorRef.current) await functions.timeout(20)
                errorRef.current!.innerText = badReason
                await functions.timeout(2000)
                setError(false)
                return
            }
            let image = null as number[] | ["delete"] | null
            if (editTagObj.image) {
                if (editTagObj.image === "delete") {
                    image = ["delete"]
                } else {
                    const arrayBuffer = await functions.http.getBuffer(editTagObj.image)
                    const bytes = new Uint8Array(arrayBuffer)
                    image = Object.values(bytes)
                }
            }
            await functions.http.post("/api/tag/edit/request", {tag: editTagObj.tag, key: editTagObj.key, description: editTagObj.description, image, aliases: editTagObj.aliases,
            implications: editTagObj.implications, pixivTags: editTagObj.pixivTags, danbooruTag: editTagObj.danbooruTag, social: editTagObj.social, twitter: editTagObj.twitter, website: editTagObj.website, fandom: editTagObj.fandom, 
            wikipedia: editTagObj.wikipedia, r18: editTagObj.r18!, featuredPost: editTagObj.featuredPost, reason: editTagObj.reason}, session, setSessionFlag)
            invalidateTag(editTagObj.tag)
            setSubmitted(true)
        }
    }

    const click = (button: "accept" | "reject") => {
        if (button === "accept") {
            editTag()
        } else {
            setEditTagObj(null)
        }
    }

    const close = () => {
        setEditTagObj(null)
        setSubmitted(false)
    }

    const uploadTagImg = async (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!editTagObj) return
        const file = event.target.files?.[0]
        if (!file) return
        const fileReader = new FileReader()
        await new Promise<void>((resolve) => {
            fileReader.onloadend = async (f: ProgressEvent<FileReader>) => {
                let bytes = new Uint8Array(f.target?.result as ArrayBuffer)
                const result = functions.byte.bufferFileType(bytes)?.[0]
                const jpg = result?.mime === "image/jpeg"
                const png = result?.mime === "image/png"
                const gif = result?.mime === "image/gif"
                const webp = result?.mime === "image/webp"
                const avif = result?.mime === "image/avif"
                if (jpg || png || webp || gif || avif) {
                    const sizeMB = file.size / (1024*1024)
                    const maxSize = functions.validation.maxTagFileSize({jpg, png, gif, webp, avif})
                    if (sizeMB <= maxSize) {
                        let url = URL.createObjectURL(file)
                        let croppedURL = ""
                        if (gif) {
                            const gifData = await functions.anim.extractGIFFrames(bytes.buffer)
                            let frameArray = [] as ArrayBuffer[] 
                            let delayArray = [] as number[]
                            for (let i = 0; i < gifData.length; i++) {
                                const canvas = gifData[i].frame as HTMLCanvasElement
                                const cropped = await functions.image.crop(canvas.toDataURL(), 1, true)
                                frameArray.push(cropped)
                                delayArray.push(gifData[i].delay)
                            }
                            const firstURL = await functions.image.crop(gifData[0].frame.toDataURL(), 1, false)
                            const {width, height} = await functions.image.imageDimensions(firstURL)
                            const buffer = await functions.anim.encodeGIF(frameArray, delayArray, width, height)
                            const blob = new Blob([new Uint8Array(buffer)])
                            croppedURL = URL.createObjectURL(blob)
                        } else {
                            croppedURL = await functions.image.crop(url, 1, false)
                        }
                        const arrayBuffer = await functions.http.getBuffer(croppedURL)
                        bytes = new Uint8Array(arrayBuffer)
                        const blob = new Blob([bytes])
                        url = URL.createObjectURL(blob)
                        setEditTagObj({...editTagObj, image: url})
                    }
                }
                resolve()
            }
            fileReader.readAsArrayBuffer(file)
        })
        if (event.target) event.target.value = ""
    }

    const tagSocialJSX = () => {
        if (!editTagObj) return
        let jsx = [] as React.ReactElement[] 
        if (editTagObj.type === "artist") {
            jsx.push(
                <>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.website}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.website!} onChange={(event) => setEditTagObj({...editTagObj, website: event.target.value})}/>
                </div>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.social}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.social!} onChange={(event) => setEditTagObj({...editTagObj, social: event.target.value})}/>
                </div>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.twitter}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.twitter!} onChange={(event) => setEditTagObj({...editTagObj, twitter: event.target.value})}/>
                </div>
                </>
            )
        }
        if (editTagObj.type === "character") {
            jsx.push(
                <>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.wiki}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.fandom!} onChange={(event) => setEditTagObj({...editTagObj, fandom: event.target.value})}/>
                </div>
                </>
            )
        }
        if (editTagObj.type === "series") {
            jsx.push(
                <>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.website}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.website!} onChange={(event) => setEditTagObj({...editTagObj, website: event.target.value})}/>
                </div>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.twitter}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.twitter!} onChange={(event) => setEditTagObj({...editTagObj, twitter: event.target.value})}/>
                </div>
                <div className="dialog-row">
                    <span className="dialog-text">{i18n.labels.wikipedia}: </span>
                    <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.wikipedia!} onChange={(event) => setEditTagObj({...editTagObj, wikipedia: event.target.value})}/>
                </div>
                </>
            )
        }
        return jsx 
    }

    if (editTagObj?.failed === "implication") {
        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{width: "250px", height: "190px"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.dialogs.editTag.request}</span>
                        </div>
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.dialogs.editTag.implicationEdits}</span>
                        </div>
                        <div className="dialog-row">
                            <button onClick={() => close()} className="dialog-button">{i18n.buttons.ok}</button>
                        </div>
                    </div>
                </motion.div>
            </div>
        )
    }

    if (editTagObj?.failed) {
        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{width: "250px", height: "190px"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.dialogs.editTag.title}</span>
                        </div>
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.dialogs.editTag.error}</span>
                        </div>
                        <div className="dialog-row">
                            <button onClick={() => click("reject")} className="dialog-button">{i18n.buttons.ok}</button>
                        </div>
                    </div>
                </motion.div>
            </div>
        )
    }

    const mainJSX = () => {
        if (!editTagObj) return
        return (
            <>
            <div className="dialog-row">
                <span className="dialog-text">{i18n.tag.tag}: </span>
                <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.key} onChange={(event) => setEditTagObj({...editTagObj, key: event.target.value})} style={{width: mobile ? "" : "max-content"}}/>
            </div>
            {tagSocialJSX()}
            <div className="dialog-row">
                <span className="dialog-text">{i18n.sortbar.type.image}: </span>
                <label htmlFor="tag-img" className="dialog-button" style={{marginLeft: "5px", paddingTop: "0px", paddingBottom: "0px"}}>
                    <UploadIcon className="dialog-button-img-small"/>
                    <span className="dialog-button-text-small">{i18n.buttons.upload}</span>
                </label>
                <input id="tag-img" type="file" onChange={(event) => uploadTagImg(event)}/>
                {editTagObj.image && editTagObj.image !== "delete" ? 
                <XButtonIcon className="dialog-x-button" onClick={() => setEditTagObj({...editTagObj, image: "delete"})}/>
                : null}
                <span style={{marginLeft: "20px"}} className="dialog-text">{i18n.labels.featured}: </span>
                <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.featuredPost!} onChange={(event) => setEditTagObj({...editTagObj, featuredPost: event.target.value})} style={{width: "20%"}}/>
            </div>
            {editTagObj.image && editTagObj.image !== "delete" ? 
            <div className="dialog-row">
                <img className="dialog-img" src={editTagObj.image === "delete" ? "" : editTagObj.image}/>
            </div>
            : null}
            <div className="dialog-row">
                <span className="dialog-text">{i18n.labels.description}: </span>
            </div>
            <div className="dialog-row">
                <textarea className="dialog-textarea-small" style={{resize: "vertical"}} spellCheck={false} value={editTagObj.description} onChange={(event) => setEditTagObj({...editTagObj, description: event.target.value})}></textarea>
            </div>
            <div className="dialog-row">
                <span className="dialog-text">{i18n.sort.aliases}: </span>
            </div>
            <div className="dialog-row">
                <textarea className="dialog-textarea-small" style={{resize: "vertical", height: "30px"}} spellCheck={false} value={editTagObj.aliases?.join(" ")} onChange={(event) => setEditTagObj({...editTagObj, aliases: event.target.value.split(/ +/g)})}></textarea>
            </div>
            <div className="dialog-row">
                <span className="dialog-text">{i18n.labels.implications}: </span>
            </div>
            <div className="dialog-row">
                <textarea className="dialog-textarea-small" style={{resize: "vertical", height: "30px"}} spellCheck={false} value={editTagObj.implications?.join(" ")} onChange={(event) => setEditTagObj({...editTagObj, implications: event.target.value.split(/ +/g)})}></textarea>
            </div>
            {editTagObj.type !== "artist" ? <>
            <div className="dialog-row">
                <span className="dialog-text">{i18n.labels.pixivTags}: </span>
            </div>
            <div className="dialog-row">
                <textarea className="dialog-textarea-small" style={{resize: "vertical", height: "30px"}} spellCheck={false} value={editTagObj.pixivTags?.join(" ")} onChange={(event) => setEditTagObj({...editTagObj, pixivTags: event.target.value.split(/ +/g)})}></textarea>
            </div></> : null}
            <div className="dialog-row">
                <span className="dialog-text">{i18n.labels.danbooruTag}: </span>
                <input className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.danbooruTag ?? ""} onChange={(event) => setEditTagObj({...editTagObj, danbooruTag: event.target.value})} style={{width: "max-content"}}/>
            </div>
            <div className="dialog-row">
                <span className="dialog-text">{i18n.labels.reason}: </span>
                <input style={{width: "100%"}} className="dialog-input-taller" type="text" spellCheck={false} value={editTagObj.reason || ""} onChange={(event) => setEditTagObj({...editTagObj, reason: event.target.value})}/>
            </div>
            {!functions.util.arrayIncludes(editTagObj.type, ["artist", "character", "series"]) && session.showR18 ?
            <div className="dialog-row">
                {editTagObj.r18 ?
                <RadioButtonCheckedIcon className="dialog-checkbox" onClick={() => setEditTagObj({...editTagObj, r18: !editTagObj.r18})} style={{marginLeft: "0px"}}/> :
                <RadioButtonIcon className="dialog-checkbox" onClick={() => setEditTagObj({...editTagObj, r18: !editTagObj.r18})} style={{marginLeft: "0px"}}/>}
                <span className="dialog-text" style={{marginLeft: "10px"}}>R18</span>
                <img className="dialog-title-img" src={lewdIcon} style={{marginLeft: "15px", height: "50px", filter}}/>
            </div> : null}
            </>
        )
    }

    if (editTagObj) {
        if (session.banned) {
            return (
                <div className="dialog">
                    <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                    className="dialog-box" style={{marginTop: "-30px"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                            <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                                <span className="dialog-title">{i18n.dialogs.editTag.title}</span>
                            </div>
                            <span className="dialog-ban-text">{i18n.pages.edit.banText}</span>
                            <button className="dialog-ban-button" onClick={() => click("reject")}>
                                <span className="dialog-ban-button-text">←{i18n.buttons.back}</span>
                            </button>
                    </motion.div>
                </div>
            )
        }

        if (permissions.isContributor(session)) {
            return (
                <div className="dialog">
                    <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                    className="dialog-box" style={{marginTop: "-30px"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                        <div className="dialog-container">
                            <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                                <span className="dialog-title">{i18n.dialogs.editTag.title}</span>
                            </div>
                            {mainJSX()}
                            {error ? <div className="dialog-validation-container"><span className="dialog-validation" ref={errorRef}></span></div> : null}
                            <div className="dialog-row">
                                <button onClick={() => click("reject")} className="dialog-button">{i18n.buttons.cancel}</button>
                                <button onClick={() => click("accept")} className="dialog-button">{i18n.buttons.edit}</button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )
        }

        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{marginTop: "-30px", height: submitted ? "125px" : "max-content"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{i18n.dialogs.editTag.request}</span>
                        </div>
                        {submitted ? <>
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.dialogs.editTag.submitText}</span>
                        </div>
                        <div className="dialog-row">
                            <button onClick={() => close()} className="dialog-button">{i18n.buttons.cancel}</button>
                            <button onClick={() => close()} className="dialog-button">{i18n.buttons.ok}</button>
                        </div> 
                        </> : <>
                        {mainJSX()}
                        {error ? <div className="dialog-validation-container"><span className="dialog-validation" ref={errorRef}></span></div> : null}
                        <div className="dialog-row">
                            <button onClick={() => click("reject")} className="dialog-button">{i18n.buttons.cancel}</button>
                            <button onClick={() => click("accept")} className="dialog-button">{i18n.buttons.submitRequest}</button>
                        </div> </>}
                    </div>
                </motion.div>
            </div>
        )
    }
    return null
}

export default EditTagDialog