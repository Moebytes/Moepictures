/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {Express, NextFunction, Request, Response} from "express"
import rateLimit from "express-rate-limit"
import sql from "../sql/SQLQuery"
import functions from "../functions/Functions"
import permissions from "../structures/Permissions"
import serverFunctions, {csrfProtection, keyGenerator, handler} from "../server/ServerFunctions"
import {NoteSaveParams, NoteEditParams, NoteApproveParams, NoteHistory, NoteHistoryParams, NoteHistoryDeleteParams, Note, BulkTag, NoteUpdateColumns} from "../types/Types"

const noteLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 300,
	message: "Too many requests, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const modLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 1000,
	message: "Too many requests, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const noteEquality = (a: Note, b: Note) => {
    return (
        a.transcript === b.transcript &&
        a.translation === b.translation &&
        a.x === b.x &&
        a.y === b.y &&
        a.width === b.width &&
        a.height === b.height &&
        a.rotation === b.rotation &&
        a.imageWidth === b.imageWidth &&
        a.imageHeight === b.imageHeight &&
        a.imageHash === b.imageHash &&
        a.overlay === b.overlay &&
        a.fontSize === b.fontSize &&
        a.backgroundColor === b.backgroundColor &&
        a.textColor === b.textColor &&
        a.fontFamily === b.fontFamily &&
        a.backgroundAlpha === b.backgroundAlpha &&
        a.bold === b.bold &&
        a.italic === b.italic &&
        a.strokeColor === b.strokeColor &&
        a.strokeWidth === b.strokeWidth &&
        a.breakWord === b.breakWord &&
        a.borderRadius === b.borderRadius &&
        a.character === b.character &&
        a.characterTag === b.characterTag &&
        a.animated === b.animated &&
        a.startTime === b.startTime &&
        a.duration === b.duration &&
        a.svg === b.svg
    )
}

const insertNotes = async (oldNotes: Note[], newNotes: Note[], data: {postID: string, order: number, 
    username: string, unverified?: boolean, originalID?: string, addedEntries?: string[], 
    removedEntries?: string[], reason?: string}) => {
    const {postID, order, username, unverified, originalID, addedEntries, removedEntries, reason} = data
    if (!oldNotes?.[0]) {
        if (!newNotes.length) return
        // If there are no oldNotes, insert every note
        for (const item of newNotes) {
            if (unverified) {
                await sql.note.insertUnverifiedNote(postID, originalID || null, username, order, item.transcript, item.translation,
                item.x, item.y, item.width, item.height, item.imageWidth, item.imageHeight, item.imageHash, item.overlay,
                item.fontSize, item.backgroundColor, item.textColor, item.fontFamily, item.backgroundAlpha, item.bold, item.italic,
                item.strokeColor, item.strokeWidth, item.breakWord, item.rotation, item.borderRadius, item.character, item.characterTag || null,
                item.animated, item.startTime, item.duration, item.svg, addedEntries, removedEntries, reason)
            } else {
                await sql.note.insertNote(postID, username, order, item.transcript, item.translation,
                item.x, item.y, item.width, item.height, item.imageWidth, item.imageHeight, item.imageHash, item.overlay,
                item.fontSize, item.backgroundColor, item.textColor, item.fontFamily, item.backgroundAlpha, item.bold, item.italic,
                item.strokeColor, item.strokeWidth, item.breakWord, item.rotation, item.borderRadius, item.character, item.characterTag || null,
                item.animated, item.startTime, item.duration, item.svg)
            }
        }
    } else {
        const matchIndexes = new Set<number>()
        for (const note of oldNotes) {
            const matchIndex = newNotes.findIndex((n, index) => !matchIndexes.has(index) && noteEquality(note, n))

            if (matchIndex !== -1) {
                // Update oldNotes that are already in newNotes
                const match = newNotes[matchIndex]
                matchIndexes.add(matchIndex)

                if (unverified) {
                    await sql.note.resaveUnverifiedNote(note.noteID, match.transcript, match.translation, match.x,
                    match.y, match.width, match.height, match.imageWidth, match.imageHeight, match.imageHash, match.overlay,
                    match.fontSize, match.backgroundColor, match.textColor, match.fontFamily, match.backgroundAlpha, match.bold, match.italic,
                    match.strokeColor, match.strokeWidth, match.breakWord, match.rotation, match.borderRadius, match.character, match.characterTag || null, 
                    match.animated, match.startTime, match.duration, match.svg, reason)
                } else {
                    await sql.note.resaveNote(note.noteID, username, match.transcript, match.translation, match.x,
                    match.y, match.width, match.height, match.imageWidth, match.imageHeight, match.imageHash, match.overlay,
                    match.fontSize, match.backgroundColor, match.textColor, match.fontFamily, match.backgroundAlpha, match.bold, match.italic,
                    match.strokeColor, match.strokeWidth, match.breakWord, match.rotation, match.borderRadius, match.character, match.characterTag || null,
                    match.animated, match.startTime, match.duration, match.svg)
                }
            } else {
                // Delete oldNotes not in newNotes
                if (unverified) {
                    await sql.note.deleteUnverifiedNote(note.noteID)
                } else {
                    await sql.note.deleteNote(note.noteID)
                }
            }
        }

        for (let i = 0; i < newNotes.length; i++) {
            if (matchIndexes.has(i)) continue

            // Insert newNotes not in oldNotes
            const item = newNotes[i]
            if (unverified) {
                await sql.note.insertUnverifiedNote(postID, originalID || null, username, order, item.transcript, item.translation,
                item.x, item.y, item.width, item.height, item.imageWidth, item.imageHeight, item.imageHash, item.overlay,
                item.fontSize, item.backgroundColor, item.textColor, item.fontFamily, item.backgroundAlpha, item.bold, item.italic,
                item.strokeColor, item.strokeWidth, item.breakWord, item.rotation, item.borderRadius, item.character, item.characterTag || null,
                item.animated, item.startTime, item.duration, item.svg, addedEntries, removedEntries, reason)
            } else {
                await sql.note.insertNote(postID, username, order, item.transcript, item.translation,
                item.x, item.y, item.width, item.height, item.imageWidth, item.imageHeight, item.imageHash, item.overlay,
                item.fontSize, item.backgroundColor, item.textColor, item.fontFamily, item.backgroundAlpha, item.bold, item.italic,
                item.strokeColor, item.strokeWidth, item.breakWord, item.rotation, item.borderRadius, item.character, item.characterTag || null,
                item.animated, item.startTime, item.duration, item.svg)
            }
        }
    }
}

const NoteRoutes = (app: Express) => {
    app.post("/api/note/save", csrfProtection, noteLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, order, data, reason} = req.body as NoteSaveParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (Number.isNaN(Number(order)) || Number(order) < 1) return void res.status(400).send("Invalid order")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isContributor(req.session)) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!data) return void res.status(400).send("Bad data")

            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid post ID")
            if (post.locked && !permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")

            const username = req.session.username
            await sql.transaction(async () => {
                const notes = await sql.note.notes(postID, order)
                await insertNotes(notes, data, {postID, order, username})
                const {addedEntries, removedEntries, styleChanged} = functions.compare.parseNoteChanges(notes, data)
                await sql.history.insertNoteHistory({postID, order, updater: username, notes: JSON.stringify(data), styleChanged, addedEntries, removedEntries, reason})
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/note/save", csrfProtection, noteLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, order, data, silent} = req.body as NoteEditParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (Number.isNaN(Number(order)) || Number(order) < 1) return void res.status(400).send("Invalid order")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!data) return void res.status(400).send("Bad data")

            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid post ID")
            if (post.locked && !permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")

            const username = req.session.username
            await sql.transaction(async () => {
                const notes = await sql.note.notes(postID, order)
                await insertNotes(notes, data, {postID, order, username})

                if (permissions.isMod(req.session)) {
                    if (silent) return
                }

                const {addedEntries, removedEntries, styleChanged} = functions.compare.parseNoteChanges(notes, data)
                await sql.history.insertNoteHistory({postID, order, updater: username, notes: JSON.stringify(data), styleChanged, addedEntries, removedEntries, reason: ""})
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/notes", noteLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const notes = await sql.note.postNotes(postID)
            serverFunctions.sendEncrypted(notes, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/note/save/request", csrfProtection, noteLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, order, data, reason} = req.body as NoteSaveParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (Number.isNaN(Number(order)) || Number(order) < 1) return void res.status(400).send("Invalid order")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!data) return void res.status(400).send("Bad data")

            const originalPostID = postID as string
            const post = await sql.post.post(originalPostID)
            if (!post) return void res.status(400).send("Invalid post ID")
            if (post.locked && !permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")
            const username = req.session.username
            await sql.transaction(async () => {
                postID = await sql.post.insertUnverifiedPost()

                const {artists, characters, series, tags: newTags} = await serverFunctions.tags.tagCategories(post.tags)
                let tags = newTags.map((t) => t.tag)
                let type = post.type
                let rating = post.rating
                let style = post.style
                let source = {
                    title: post.title,
                    englishTitle: post.englishTitle,
                    artist: post.artist,
                    posted: post.posted ? functions.date.formatDate(new Date(post.posted), true) : null,
                    source: post.source,
                    commentary: post.commentary,
                    englishCommentary: post.englishCommentary,
                    bookmarks: post.bookmarks,
                    buyLink: post.buyLink,
                    pixivTags: post.pixivTags,
                    userProfile: post.userProfile,
                    drawingTools: post.drawingTools,
                    sourceImageCount: post.sourceImageCount,
                    mirrors: post.mirrors ? Object.values(post.mirrors).join("\n") : null
                }

                if (post.parentID) {
                    await sql.post.insertUnverifiedChild(postID, post.parentID)
                }

                let {hasOriginal, hasUpscaled} = await serverFunctions.upload.insertImages(postID, {unverified: true, images: post.images, upscaledImages: post.images,
                characters, imgChanged: true, type, rating, source})

                await serverFunctions.upload.updatePost(postID, {unverified: true, isNote: true, artists, hasOriginal, hasUpscaled, rating, type, style,
                source, originalID: originalPostID, reason, parentID: post.parentID, updater: username, uploader: post.uploader,
                uploadDate: post.uploadDate})

                await serverFunctions.upload.insertTags(postID, {unverified: true, tags, artists, characters, series, newTags, username})

                await serverFunctions.upload.updateTagGroups(postID, {unverified: true, oldTagGroups: [], newTagGroups: post.tagGroups})

                const notes = await sql.note.notes(originalPostID, order)
                let {addedEntries, removedEntries} = functions.compare.parseNoteChanges(notes, data)
                for (const item of data) {
                    await sql.note.insertUnverifiedNote(postID, originalPostID, username, order, item.transcript, item.translation, item.x,
                    item.y, item.width, item.height, item.imageWidth, item.imageHeight, item.imageHash, item.overlay, item.fontSize, item.backgroundColor,
                    item.textColor, item.fontFamily, item.backgroundAlpha, item.bold, item.italic, item.strokeColor, item.strokeWidth, item.breakWord,
                    item.rotation, item.borderRadius, item.character, item.characterTag || null, item.animated, item.startTime, item.duration, item.svg,
                    addedEntries, removedEntries, reason)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/notes/unverified", noteLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const post = await sql.post.unverifiedPost(postID)
            if (post?.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()
            const notes = await sql.note.unverifiedPostNotes(postID)
            serverFunctions.sendEncrypted(notes, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/note/save/unverified", csrfProtection, noteLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, order, data, reason} = req.body as NoteSaveParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (Number.isNaN(Number(order)) || Number(order) < 1) return void res.status(400).send("Invalid order")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!data) return void res.status(400).send("Bad data")

            const post = await sql.post.unverifiedPost(postID)
            if (post?.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()

            const username = req.session.username
            await sql.transaction(async () => {
                const notes = await sql.note.unverifiedNotes(postID, order)
                let {addedEntries, removedEntries} = functions.compare.parseNoteChanges(notes, data)

                const originalID = notes.find((note) => note.originalID)?.originalID || ""

                await insertNotes(notes, data, {unverified: true, postID, order, originalID, addedEntries,
                removedEntries, reason, username})
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/note/list/unverified", noteLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.note.allUnverifiedNotes(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.post("/api/note/approve", csrfProtection, noteLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {postID, originalID, order, username, data} = req.body as NoteApproveParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const unverified = await sql.post.unverifiedPost(postID)
            if (!unverified) return void res.status(400).send("Bad postID")
            if (!unverified.isNote || unverified.originalID !== originalID) return void res.status(400).send("Bad originalID")

            await sql.transaction(async () => {
                const notes = await sql.note.notes(originalID, order)
                await insertNotes(notes, data, {postID: originalID, order, username})

                const changes = functions.compare.parseNoteChanges(notes, data)
                await sql.history.insertNoteHistory({postID: originalID, order, updater: username, notes: JSON.stringify(data),
                    ...changes, reason: unverified.reason})
                await sql.post.deleteUnverifiedPost(postID)

                let message = `Notes you added on ${functions.config.getDomain()}/post/${originalID} have been approved. Thanks for the contribution!`
                await serverFunctions.systemMessage(username, "Notice: Notes have been approved", message)
            })

            for (let i = 0; i < unverified.images.length; i++) {
                const file = functions.link.getImagePath(unverified.images[i].type, unverified.postID, unverified.images[i].order, unverified.images[i].filename)
                const upscaledFile = functions.link.getUpscaledImagePath(unverified.images[i].type, unverified.postID, unverified.images[i].order, unverified.images[i].upscaledFilename || unverified.images[i].filename)
                await serverFunctions.files.deleteUnverifiedFile(file)
                await serverFunctions.files.deleteUnverifiedFile(upscaledFile)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/note/reject", csrfProtection, noteLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {postID, originalID, order, username, data} = req.body as NoteApproveParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const unverified = await sql.post.unverifiedPost(postID)
            if (!unverified) return void res.status(400).send("Bad postID")
            await sql.transaction(async () => {
                await sql.post.deleteUnverifiedPost(postID)
                const unverifiedNotes = await sql.note.unverifiedNotes(postID, order)
                for (const unverifiedNote of unverifiedNotes) {
                    await sql.note.deleteUnverifiedNote(unverifiedNote.noteID)
                }
            })

            for (let i = 0; i < unverified.images.length; i++) {
                const file = functions.link.getImagePath(unverified.images[i].type, unverified.postID, unverified.images[i].order, unverified.images[i].filename)
                const upscaledFile = functions.link.getUpscaledImagePath(unverified.images[i].type, unverified.postID, unverified.images[i].order, unverified.images[i].upscaledFilename || unverified.images[i].filename)
                await serverFunctions.files.deleteUnverifiedFile(file)
                await serverFunctions.files.deleteUnverifiedFile(upscaledFile)
            }
            let message = `Notes you added on ${functions.config.getDomain()}/post/${postID} have been rejected. They might be incorrect.`
            // await serverFunctions.systemMessage(username, "Notice: Notes have been rejected", message)
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/note/history", noteLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, order, historyID, username, query, limit, offset} = req.query as unknown as NoteHistoryParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            let result = [] as NoteHistory[]
            if (historyID) {
                const history = await sql.history.noteHistoryID(postID, historyID)
                if (history) result = [history]
            } else if (username) {
                result = await sql.history.userNoteHistory(username, Number(offset), Number(limit), query)
            } else {
                result = await sql.history.noteHistory(postID, order, Number(offset), Number(limit), query)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/note/history/delete", csrfProtection, noteLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, order, historyID} = req.query as unknown as NoteHistoryDeleteParams
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            if (!postID || !Number.isInteger(Number(order)) || Number(order) < 1) return void res.status(400).send("Bad note")
            const noteHistory = await sql.history.noteHistory(postID, order)
            if (!noteHistory.slice(1).some((entry) => entry.historyID === historyID)) {
                return void res.status(400).send("Bad historyID")
            } else {
                await sql.history.deleteNoteHistory(historyID)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/note/update", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {noteID, column, value} = req.body as {noteID: string, column: NoteUpdateColumns, value: any}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const note = await sql.note.note(noteID)
            if (!note) return void res.status(400).send("Invalid slug")
            
            let columns: {[key: string]: NoteUpdateColumns} = {
                order: "order", transcript: "transcript", translation: "translation",
                x: "x", y: "y", width: "width", height: "height", rotation: "rotation",
                imageWidth: "imageWidth", imageHeight: "imageHeight", imageHash: "imageHash",
                overlay: "overlay", fontSize: "fontSize", fontFamily: "fontFamily", bold: "bold",
                italic: "italic", textColor: "textColor", backgroundColor: "backgroundColor",
                backgroundAlpha: "backgroundAlpha", strokeColor: "strokeColor", strokeWidth: "strokeWidth",
                breakWord: "breakWord", borderRadius: "borderRadius", character: "character", characterTag: "characterTag",
                animated: "animated", startTime: "startTime", duration: "duration", svg: "svg"
            }
            
            await sql.note.updateNote(noteID, columns[column], value)
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })
}

export default NoteRoutes