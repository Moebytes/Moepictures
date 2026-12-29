/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState, useRef, useReducer} from "react"
import {useThemeSelector, useInteractionActions, useGroupDialogSelector, useGroupDialogActions, useSessionSelector, 
useSessionActions, useFlagActions} from "../../store"
import {useInvalidateGroup, useInvalidateGroups} from "../../api"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"
import DeleteIcon from "../../assets/svg/delete.svg"
import {motion, useDragControls} from "framer-motion"
import {GroupPosts} from "../../types/Types"
import "../dialog.less"

const GroupDialog: React.FunctionComponent = (props) => {
    const [ignored, forceUpdate] = useReducer((x) => x + 1, 0)
    const {siteHue, siteSaturation, siteLightness, i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {groupPostID} = useGroupDialogSelector()
    const {setGroupPostID} = useGroupDialogActions()
    const {setPostFlag} = useFlagActions()
    const [name, setName] = useState("")
    const [groups, setGroups] = useState([] as GroupPosts[])
    const [reason, setReason] = useState("")
    const [submitted, setSubmitted] = useState(false)
    const [removalItems, setRemovalItems] = useState([] as {slug: string, postID: string}[])
    const [error, setError] = useState(false)
    const errorRef = useRef<HTMLSpanElement>(null)
    const controls = useDragControls()
    const invalidateGroup = useInvalidateGroup()
    const invalidateGroups = useInvalidateGroups()

    const updateGroups = async () => {
        if (!groupPostID) return
        const groups = await functions.http.get("/api/groups", {postID: groupPostID}, session, setSessionFlag)
        setGroups(groups)
    }

    useEffect(() => {
        const savedGroupName = localStorage.getItem("groupName")
        if (savedGroupName) setName(savedGroupName)
    }, [])

    useEffect(() => {
        localStorage.setItem("groupName", name)
    }, [name])

    useEffect(() => {
        if (groupPostID) {
            document.body.style.pointerEvents = "none"
            document.body.style.userSelect = "none"
            updateGroups()
            setRemovalItems([])
        } else {
            document.body.style.pointerEvents = "all"
            document.body.style.userSelect = "auto"
            setEnableDrag(true)
        }
    }, [groupPostID])

    const group = async () => {
        if (!groupPostID) return
        if (permissions.isContributor(session)) {
            if (!name) {
                setError(true)
                if (!errorRef.current) await functions.timeout(20)
                errorRef.current!.innerText = i18n.dialogs.editGroup.noName
                await functions.timeout(2000)
                return setError(false)
            }
            await functions.http.post("/api/group", {postIDs: [groupPostID], name}, session, setSessionFlag)
            invalidateGroup(name)
            setGroupPostID(null)
            setPostFlag(groupPostID)
        } else {
            const badReason = functions.validation.validateReason(reason, i18n)
            if (badReason) {
                setError(true)
                if (!errorRef.current) await functions.timeout(20)
                errorRef.current!.innerText = badReason
                await functions.timeout(2000)
                setError(false)
                return
            }
            if (removalItems.length) {
                await functions.http.post("/api/group/post/delete/request", {reason, removalItems}, session, setSessionFlag)
                invalidateGroups()
                setSubmitted(true)
            } else {
                if (!name) {
                    setError(true)
                    if (!errorRef.current) await functions.timeout(20)
                    errorRef.current!.innerText = i18n.dialogs.editGroup.noName
                    await functions.timeout(2000)
                    return setError(false)
                }
                await functions.http.post("/api/group/request", {postIDs: [groupPostID], name, reason}, session, setSessionFlag)
                invalidateGroup(name)
                setSubmitted(true)
            }
        }
    }

    const click = (button: "accept" | "reject") => {
        if (button === "accept") {
            group()
        } else {
            setGroupPostID(null)
        }
    }

    const close = () => {
        setGroupPostID(null)
        setSubmitted(false)
        setReason("")
    }

    const groupJSX = () => {
        let jsx = [] as React.ReactElement[]
        if (!groupPostID) return jsx
        for (let i = 0; i < groups.length; i++) {
            const group = groups[i]
            const deleteFromGroup = async () => {
                if (permissions.isContributor(session)) {
                    await functions.http.delete("/api/group/post/delete", {postID: groupPostID, name: group.name}, session, setSessionFlag)
                    invalidateGroup(group.name)
                    updateGroups()
                } else {
                    removalItems.push({postID: groupPostID, slug: group.slug})
                    forceUpdate()
                }
            }
            let strikethrough = false
            const item = removalItems.find((item) => item.slug === group.slug)
            if (item) strikethrough = true
            jsx.push(
                <div className="dialog-row">
                    <span className={`dialog-text ${strikethrough ? "strikethrough" : ""}`}>{group.name}</span>
                    <DeleteIcon className="dialog-clickable-icon" onClick={deleteFromGroup}/>
                </div>
            )
        }
        return jsx
    }

    if (groupPostID) {
        if (session.banned) {
            return (
                <div className="dialog">
                    <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                    className="dialog-box" onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                            <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                                <span className="dialog-title">{i18n.sidebar.addGroup}</span>
                            </div>
                            <span className="dialog-ban-text">{i18n.dialogs.group.banText}</span>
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
                    className="dialog-box" style={{width: "350px", marginTop: "-150px"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                        <div className="dialog-container">
                            <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                                <span className="dialog-title">{i18n.sidebar.addGroup}</span>
                            </div>
                            {<div className="dialog-row">
                                <span className="dialog-text">{i18n.dialogs.group.header}</span>
                            </div>}
                            <div className="dialog-row">
                                <span className="dialog-text">{i18n.labels.groupName}: </span>
                                <input className="dialog-input-taller" type="text" spellCheck={false} value={name} onChange={(event) => setName(event.target.value)} style={{width: "50%"}}/>
                            </div>
                            {groupJSX()}
                            {error ? <div className="dialog-validation-container"><span className="dialog-validation" ref={errorRef}></span></div> : null}
                            <div className="dialog-row">
                                <button onClick={() => click("reject")} className="dialog-button">{i18n.buttons.cancel}</button>
                                <button onClick={() => click("accept")} className="dialog-button">{i18n.buttons.add}</button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )
        }

        return (
            <div className="dialog">
                <motion.div drag dragControls={controls} dragListener={false} dragMomentum={false}
                className="dialog-box" style={{width: "350px", marginTop: "-150px"}} onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                    <div className="dialog-container">
                        <div className="dialog-title-container" onPointerDown={(event) => controls.start(event)}>
                            <span className="dialog-title">{removalItems.length ? i18n.dialogs.group.requestRemove : i18n.dialogs.group.requestAdd}</span>
                        </div>
                        {submitted ? <>
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.dialogs.group.submitText}</span>
                        </div>
                        <div className="dialog-row">
                            <button onClick={() => close()} className="dialog-button">{i18n.buttons.cancel}</button>
                            <button onClick={() => close()} className="dialog-button">{i18n.buttons.ok}</button>
                        </div>
                        </> : <>
                        {removalItems.length ? 
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.dialogs.group.removeHeader}</span>
                        </div> :
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.dialogs.group.header}</span>
                        </div>}
                        {!removalItems.length ? <div className="dialog-row">
                            <span className="dialog-text">{i18n.labels.groupName}: </span>
                            <input className="dialog-input-taller" type="text" spellCheck={false} value={name} onChange={(event) => setName(event.target.value)} style={{width: "50%"}}/>
                        </div> : null}
                        {groupJSX()}
                        <div className="dialog-row">
                            <span className="dialog-text">{i18n.labels.reason}: </span>
                            <input className="dialog-input-taller" type="text" spellCheck={false} value={reason} onChange={(event) => setReason(event.target.value)}/>
                        </div>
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

export default GroupDialog