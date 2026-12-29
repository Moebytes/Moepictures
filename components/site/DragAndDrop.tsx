/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState} from "react"
import {useNavigate, useLocation} from "react-router-dom"
import {useSessionSelector, useSessionActions, useCacheActions, useFlagActions,
useActiveSelector} from "../../store"
import functions from "../../functions/Functions"
import {Post, Note} from "../../types/Types"
import "./styles/draganddrop.less"

let showDrag = false
let timeout: ReturnType<typeof setTimeout> | undefined

const DragAndDrop: React.FunctionComponent = (props) => {
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {reorderState} = useActiveSelector()
    const {setUploadDropFiles, serializeFile} = useCacheActions()
    const {setImageSearchFlag, setPasteNoteFlag} = useFlagActions()
    const [visible, setVisible] = useState(false)
    const [searchHover, setSearchHover] = useState(false)
    const [uploadHover, setUploadHover] = useState(false)
    const navigate = useNavigate()
    const location = useLocation()

    const placebo = (event: DragEvent) => {
        event.preventDefault()
    }

    const dragOver = (event: DragEvent) => {
        event.preventDefault()
        setVisible(true)
    }

    const dragEnd = (event: DragEvent) => {
        event.preventDefault()
        clearTimeout(timeout)
        timeout = setTimeout(() => {
            if (!showDrag) setVisible(false) 
        }, 0)
    }

    useEffect(() => {
        window.addEventListener("dragover", placebo)
        window.addEventListener("dragenter", dragOver)
        window.addEventListener("dragleave", dragEnd)
        return () => {
            window.removeEventListener("dragover", placebo)
            window.removeEventListener("dragenter", dragOver)
            window.removeEventListener("dragleave", dragEnd)
        }
    }, [])

    const dragEnter = (event: React.DragEvent, type: string) => {
        event.preventDefault()
        // window.focus()
        showDrag = true
        if (type === "search") {
            setSearchHover(true)
        } else {
            setUploadHover(true)
        }
    }

    const dragLeave = (event: React.DragEvent, type: string) => {
        event.preventDefault()
        if (type === "search") {
            setSearchHover(false)
        } else {
            setUploadHover(false)
        }
    }

    const paste = async (event: ClipboardEvent) => {
        const items = event.clipboardData?.items
        if (!items) return
        const files = [] as File[]
        let notes = [] as Note[]
        for (let i = 0; i < items.length; i++) {
            const item = items[i]
            if (item.type.startsWith("image")) {
                const file = item.getAsFile()
                if (file) files.push(file)
            } else if (item.type.startsWith("text")) {
                try {
                    const text = await new Promise<string>((resolve) => {
                        item.getAsString((data) => resolve(data))
                    })
                    const parsedNotes = JSON.parse(text)
                    if (parsedNotes?.[0]) {
                        const note = parsedNotes[0]
                        if ("x" in note && "y" in note && 
                            "width" in note && "height" in note) {
                            notes = parsedNotes
                        }
                    }
                } catch {
                    // ignore
                }
            }
        }
        if (files.length) {
            if (location.pathname === "/upload" ||
            location.pathname === "/bulk-upload" ||
            location.pathname.includes("edit-post")) {
                uploadFiles(files)
            } else {
                searchFiles(files)
            }
        }
        if (notes.length) {
            setPasteNoteFlag(notes)
        }
    }

    useEffect(() => {
        if (!searchHover && !uploadHover) {
            showDrag = false
            setVisible(false)
        }
        window.addEventListener("paste", paste)
        return () => {
            window.removeEventListener("paste", paste)
        }
    }, [searchHover, uploadHover])

    const searchFiles = async (files: File[]) => {
        setSearchHover(false)
        setUploadHover(false)
        if (!files?.length) return
        let result = [] as Post[]
        for (let i = 0; i < files.length; i++) {
            result.push(...await functions.image.imageSearch(files[i], session, setSessionFlag))
        }
        if (!location.pathname.includes("posts")) {
            navigate(`/posts`, {
                state: {restorePosts: [result]}
            })
        }
        setImageSearchFlag(result)
    }

    const uploadFiles = async (files: File[]) => {
        setSearchHover(false)
        setUploadHover(false)
        if (!files?.length) return
        if (location.pathname !== "/upload" &&
        location.pathname !== "/bulk-upload" &&
        !location.pathname.includes("edit-post")) navigate("/upload")
        setUploadDropFiles(await Promise.all(files.map((file) => serializeFile(file))))
    }

    const searchDrop = async (event: React.DragEvent) => {
        event.preventDefault()
        const files = event.dataTransfer.files
        searchFiles(Array.from(files))
    }

    const uploadDrop = (event: React.DragEvent) => {
        event.preventDefault()
        const files = event.dataTransfer.files
        uploadFiles(Array.from(files))
    }

    if (reorderState) return null

    return (
        <div className="dragdrop" style={{display: visible ? "flex" : "none"}}>
            <div className="dragdrop-container">
                <div className={`dragdrop-box ${searchHover ? "dragdrop-hover" : ""}`} onDrop={searchDrop}
                onDragEnter={(event) => dragEnter(event, "search")} 
                onDragLeave={(event) => dragLeave(event, "search")}>Search</div>
                <div className={`dragdrop-box ${uploadHover ? "dragdrop-hover" : ""}`} onDrop={uploadDrop}
                onDragEnter={(event) => dragEnter(event, "upload")} 
                onDragLeave={(event) => dragLeave(event, "upload")}>Upload</div>
            </div>
        </div>
    )
}

export default DragAndDrop