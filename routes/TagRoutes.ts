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
import path from "path"
import {TagHistory, Tag, Post, AliasToParams, TagDeleteRequestFulfillParams, AliasToRequestParams, AliasToRequestFulfillParams, TagCount,
TagEditRequestFulfillParams, TagHistoryParams, TagEditParams, TagEditRequestParams, AliasHistoryType, TagUpdateColumns, TagType} from "../types/Types"

const tagLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 300,
	message: "Too many requests, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const tagUpdateLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 100,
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

const TagRoutes = (app: Express) => {
    app.get("/api/tag", tagLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let tag = req.query.tag as string
            if (!tag) return void res.status(400).send("Bad tag")
            let result = await sql.tag.tag(tag)
            if (!result) {
                const alias = await sql.tag.alias(tag)
                if (alias) result = await sql.tag.tag(alias.tag)
                if (!alias && functions.util.isJapaneseText(tag)) {
                    const pixivTag = await sql.tag.tagFromPixivTag(tag)
                    if (pixivTag) result = await sql.tag.tag(pixivTag.tag)
                }
            }
            if (result) result = serverFunctions.files.appendTagLinks(result)
            if (result?.hidden && !permissions.isMod(req.session)) {
                result = undefined
            }
            if (result?.r18 && !req.session.showR18) {
                result = undefined
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/tag/related", tagLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let tag = req.query.tag as string
            if (!tag) return void res.status(400).send("Bad tag")
            let result = await sql.tag.relatedTags(tag)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/tag/counts", tagLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let tags = req.query.tags as string[]
            if (typeof tags === "string") tags = [tags]
            if (!tags) tags = []

            let result = await sql.tag.tagCounts(tags.filter(Boolean))
            result = result.map(serverFunctions.files.appendTagLinks)

            if (!permissions.isMod(req.session)) {
                result = result.filter((tag) => !tag.hidden)
            }
            if (!req.session.showR18) {
                result = result.filter((tag) => !tag.r18)
            }
            if (req.query.compress === "true") {
                return void serverFunctions.sendEncryptedGZip(result, req, res)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/tag/list", tagLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let tags = req.query.tags as string[]
            if (typeof tags === "string") tags = [tags]
            if (!tags) tags = []
            let result = await sql.tag.tags(tags.filter(Boolean))
            result = result.map(serverFunctions.files.appendTagLinks)
            
            if (!permissions.isMod(req.session)) {
                result = result.filter((tag) => !tag.hidden)
            }
            if (!req.session.showR18) {
                result = result.filter((tag) => !tag.r18)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/tag/aliases", tagLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let aliases = req.query.aliases as string[]
            if (typeof aliases === "string") aliases = [aliases]
            if (!aliases) aliases = []
            let result = await sql.tag.aliases(aliases.filter(Boolean))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.delete("/api/tag/delete", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const tag = req.query.tag as string
            if (!tag) return void res.status(400).send("Invalid tag")
            const tagObj = await sql.tag.tag(tag.trim())
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!tagObj) return void res.status(400).send("Bad tag")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await serverFunctions.tags.deleteTag(tagObj)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/takedown", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {tag} = req.body as {tag: string}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!tag) return void res.status(400).send("Bad tag")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const tagObj = await sql.tag.tag(tag)
            if (!tagObj) return void res.status(404).send("Doesn't exist")
            await sql.transaction(async () => {
                const allPosts = await sql.search.search([tag], "all", "all", "all", "date", undefined, 9999)
                if (tagObj.banned) {
                    await sql.tag.updateTag(tag, "banned", false)
                    for (const post of allPosts) {
                        await sql.post.updatePost(post.postID, "hidden", false)
                    }
                } else {
                    await sql.tag.updateTag(tag, "banned", true)
                    for (const post of allPosts) {
                        await sql.post.updatePost(post.postID, "hidden", true)
                    }
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/tag/edit", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {tag, key, type, description, image, aliases, implications, pixivTags, danbooruTag, social, twitter, 
            website, fandom, wikipedia, r18, featuredPost, reason, updater, updatedDate, silent} = req.body as TagEditParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isContributor(req.session)) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!tag) return void res.status(400).send("Bad tag")
            if (type && !functions.validation.validTagType(type, true)) return void res.status(400).send("Bad type")
            const tagObj = await sql.tag.tag(tag)
            if (!tagObj) return void res.status(400).send("Bad tag")
            let imageFilename = tagObj.image
            let imageHash = tagObj.imageHash
            if (!updater) updater = req.session.username
            if (!updatedDate) updatedDate = new Date().toISOString()
            const posts = implications !== undefined || (key && key.trim() !== tag) ? await sql.tag.tagPosts(tag) : []
            if (implications !== undefined && posts.length > 1000 && !permissions.isMod(req.session)) {
                return void res.status(400).send("No permission to edit implications")
            }
            if (key && key.trim() !== tag) {
                const exists = await sql.tag.tag(key.trim())
                if (exists) return void res.status(400).send("Tag name conflict")

                if (posts.length > 300 && !permissions.isMod(req.session)) {
                    return void res.status(400).send("No permission to rename tag")
                }
            }
            const sessionUsername = req.session.username
            await sql.transaction(async () => {
                if (implications !== undefined) {
                    let verifiedImplications = [] as string[]
                    for (let i = 0; i < implications.length; i++) {
                        const implication = implications[i]?.trim()
                        const exists = await sql.tag.tag(implication)
                        if (exists) verifiedImplications.push(implication)
                    }
                    implications = verifiedImplications
                    if (implications.length) {
                        const oldImplications = functions.util.filterNulls(tagObj.implications).map((i) => i.implication)
                        const newImplications = implications
                        const toRemove = oldImplications.filter((implication: string) => !newImplications.includes(implication)).filter(Boolean)
                        const toAdd = newImplications.filter((implication: string) => !oldImplications.includes(implication)).filter(Boolean)

                        await sql.tag.bulkDeleteImplications(tag, toRemove)
                        await sql.tag.bulkInsertImplications(tag, toAdd)

                        for (const implication of toAdd) {
                            const postIDs = posts.filter((p) => !p.tags.includes(implication)).map((p) => p.postID)
                            await sql.tag.insertImplicationHistory(updater, tag, implication, "implication", postIDs, reason)
                        }

                        await serverFunctions.tags.updateImplications(posts, toAdd)
                    } else {
                        const toRemove = functions.util.filterNulls(tagObj.implications).map((i) => i.implication)
                        await sql.tag.bulkDeleteImplications(tag, toRemove)
                    }
                }
                if (aliases !== undefined) {
                    let noConflictAliases = [] as string[]
                    for (let i = 0; i < aliases.length; i++) {
                        const alias = aliases[i]?.trim()
                        const conflict = await sql.tag.tag(alias)
                        if (!conflict) noConflictAliases.push(alias)
                    }
                    aliases = noConflictAliases
                    if (aliases.length) {
                        const oldAliases = functions.util.filterNulls(tagObj.aliases).map((a) => a.alias)
                        const newAliases = aliases.map((a) => a?.trim())
                        const toRemove = oldAliases.filter((alias: string) => !newAliases.includes(alias)).filter(Boolean)
                        const toAdd = newAliases.filter((alias: string) => !oldAliases.includes(alias)).filter(Boolean)

                        await sql.tag.bulkDeleteAliases(tag, toRemove)
                        await sql.tag.bulkInsertAliases(tag, toAdd)
                    } else {
                        const toRemove = functions.util.filterNulls(tagObj.aliases).map((a) => a.alias)
                        await sql.tag.bulkDeleteAliases(tag, toRemove)
                    }
                }
                if (pixivTags !== undefined) {
                    await sql.tag.updateTag(tag, "pixivTags", pixivTags?.length ? pixivTags : null)
                }
                if (danbooruTag !== undefined) {
                    await sql.tag.updateTag(tag, "danbooruTag", danbooruTag)
                }
                if (description !== undefined) {
                    await sql.tag.updateTag(tag, "description", description)
                }
                let vanillaImageBuffer: Buffer | null = null
                let imgChange = false
                if (image?.[0]) {
                    if (tagObj.image) {
                        try {
                            const imagePath = functions.link.getTagPath(tagObj.type, tagObj.image)
                            vanillaImageBuffer = await serverFunctions.files.getFile(imagePath, false, false)
                            await serverFunctions.files.deleteFile(imagePath, false)
                        } catch {}
                    }
                    if (image[0] !== "delete") {
                        const filename = `${tag}.${functions.byte.fileExtension(image as number[])}`
                        const imagePath = functions.link.getTagPath(tagObj.type, filename)
                        const newBuffer = Buffer.from(Object.values(image))
                        imgChange = !vanillaImageBuffer?.equals(newBuffer)
                        await serverFunctions.files.uploadFile(imagePath, newBuffer, false)
                        const hash = serverFunctions.util.md5(newBuffer)
                        await sql.tag.updateTag(tag, "image", filename)
                        await sql.tag.updateTag(tag, "imageHash", hash)
                        imageFilename = filename
                        imageHash = hash
                    } else {
                        await sql.tag.updateTag(tag, "image", null as any)
                        await sql.tag.updateTag(tag, "imageHash", null as any)
                        imgChange = Boolean(tagObj.image)
                        imageFilename = null
                        imageHash = null
                    }
                }
                if (tagObj.type === "artist") {
                    if (website !== undefined) {
                        await sql.tag.updateTag(tag, "website", website)
                    }
                    if (social !== undefined) {
                        await sql.tag.updateTag(tag, "social", social)
                    }
                    if (twitter !== undefined) {
                        await sql.tag.updateTag(tag, "twitter", twitter)
                    }
                }
                if (tagObj.type === "character") {
                    if (fandom !== undefined) {
                        await sql.tag.updateTag(tag, "fandom", fandom)
                    }
                }
                if (tagObj.type === "series") {
                    if (website !== undefined) {
                        await sql.tag.updateTag(tag, "website", website)
                    }
                    if (twitter !== undefined) {
                        await sql.tag.updateTag(tag, "twitter", twitter)
                    }
                    if (wikipedia !== undefined) {
                        await sql.tag.updateTag(tag, "wikipedia", wikipedia)
                    }
                }
                if (r18 !== undefined) {
                    await sql.tag.updateTag(tag, "r18", r18)
                }
                if (featuredPost !== undefined) {
                    const value = featuredPost === "" ? null : featuredPost
                    await sql.tag.updateTag(tag, "featuredPost", value)
                }
                if (type !== undefined) {
                    await sql.tag.updateTag(tag, "type", type)
                }
                await sql.tag.updateTag(tag, "updater", updater)
                await sql.tag.updateTag(tag, "updatedDate", updatedDate)
                let targetTag = tag
                if (key && key.trim() !== tag) {
                    if (imageFilename) {
                        let newFilename = `${key.trim()}.${path.extname(imageFilename).replace(".", "")}`
                        if (image && image[0] !== "delete") newFilename = `${key.trim()}.${functions.byte.fileExtension(image as number[])}`
                        const oldImagePath = functions.link.getTagPath(tagObj.type, imageFilename)
                        const newImagePath = functions.link.getTagPath(tagObj.type, newFilename)
                        await serverFunctions.files.renameFile(oldImagePath, newImagePath, false, false)
                        await sql.tag.updateTag(tag, "image", newFilename)
                        imageFilename = newFilename
                    }

                    const result = await sql.history.tagHistory(targetTag)
                    for (const tagHistory of result) {
                        if (!tagHistory.image?.startsWith("history/tag")) {
                            if (tagHistory.image && !imgChange) await sql.history.updateTagHistory(tagHistory.historyID, "image", imageFilename)
                        } else {
                            const parts = tagHistory.image.split("/")
                            let keep = parts.slice(3).join("/")
                            const newPath = `history/tag/${encodeURIComponent(key.trim())}/${keep}`
                            await sql.history.updateTagHistory(tagHistory.historyID, "image", newPath)
                        }
                    }
                    await serverFunctions.files.renameFolder(`history/tag/${encodeURIComponent(tag)}`,
                    `history/tag/${encodeURIComponent(key.trim())}`, false, false)
                    await sql.tag.updateTag(tag, "tag", key.trim())
                    targetTag = key.trim()
                }
                if (!key) key = targetTag
                if (permissions.isMod(req.session)) {
                    if (silent) return
                }

                const updated = await sql.tag.tag(targetTag) as Tag
                const updatedAliases = functions.util.filterNulls(updated.aliases).map((a) => a.alias)
                const updatedImplications = functions.util.filterNulls(updated.implications).map((i) => i.implication)
                const changes = functions.compare.parseTagChanges(tagObj, updated)

                const tagHistory = await sql.history.tagHistory(targetTag)
                let nextKey = await serverFunctions.files.getNextKey("tag", encodeURIComponent(key), false)
                if (!tagHistory.length) {
                    let vanilla = tagObj as unknown as TagHistory
                    vanilla.date = tagObj.createDate
                    vanilla.aliases = functions.util.filterNulls(tagObj.aliases.map((alias) => alias?.alias))
                    vanilla.implications = functions.util.filterNulls(tagObj.implications.map((implication) => implication?.implication))
                    if (vanilla.image && vanillaImageBuffer) {
                        if (imgChange) {
                            const newImagePath = functions.link.getTagHistoryPath(targetTag, 1, vanilla.image)
                            await serverFunctions.files.uploadFile(newImagePath, vanillaImageBuffer, false)
                            vanilla.image = newImagePath
                        }
                    } else {
                        vanilla.image = imgChange ? null : imageFilename
                    }
                    await sql.history.insertTagHistory({username: tagObj.creator, tag: targetTag, key: vanilla.tag, type: vanilla.type, image: vanilla.image, imageHash: vanilla.imageHash,
                        description: vanilla.description, aliases: vanilla.aliases, implications: vanilla.implications, pixivTags: functions.util.filterNulls(vanilla.pixivTags),
                        website: vanilla.website, social: vanilla.social, twitter: vanilla.twitter, fandom: vanilla.fandom, wikipedia: vanilla.wikipedia, danbooruTag: vanilla.danbooruTag, r18: vanilla.r18, featuredPost: vanilla.featuredPost?.postID, imageChanged: false, changes: null})
                    if (image?.[0] && imageFilename) {
                        if (imgChange) {
                            const imagePath = functions.link.getTagHistoryPath(key, 2, imageFilename)
                            const buffer = Buffer.from(Object.values(image))
                            await serverFunctions.files.uploadFile(imagePath, buffer, false)
                            imageFilename = imagePath
                        }
                    }
                    await sql.history.insertTagHistory({username: sessionUsername, tag: targetTag, key, type: updated.type, image: imageFilename, imageHash: updated.imageHash,
                    description: updated.description, aliases: functions.util.filterNulls(updatedAliases), implications: functions.util.filterNulls(updatedImplications), pixivTags: functions.util.filterNulls(updated.pixivTags),
                    website: updated.website, social: updated.social, twitter: updated.twitter, fandom: updated.fandom, wikipedia: updated.wikipedia, danbooruTag: updated.danbooruTag, r18: updated.r18, featuredPost: updated.featuredPost?.postID,
                    imageChanged: imgChange, changes, reason})
                } else {
                    if (imgChange && vanillaImageBuffer?.length && tagObj.image && !tagHistory[0].image?.startsWith("history/tag/")) {
                        const previous = functions.link.getTagHistoryPath(targetTag, nextKey++, tagObj.image)
                        await serverFunctions.files.uploadFile(previous, vanillaImageBuffer, false)
                        await sql.history.archiveTagImage(targetTag, previous)
                    }
                    if (image?.[0] && imageFilename) {
                        if (imgChange) {
                            const imagePath = functions.link.getTagHistoryPath(key, nextKey, imageFilename)
                            const buffer = Buffer.from(Object.values(image))
                            await serverFunctions.files.uploadFile(imagePath, buffer, false)
                            imageFilename = imagePath
                        }
                    }
                    await sql.history.insertTagHistory({username: sessionUsername, tag: targetTag, key, type: updated.type, image: imageFilename, imageHash: updated.imageHash,
                    description: updated.description, aliases: functions.util.filterNulls(updatedAliases), implications: functions.util.filterNulls(updatedImplications), pixivTags: functions.util.filterNulls(updated.pixivTags),
                    website: updated.website, social: updated.social, twitter: updated.twitter, fandom: updated.fandom, wikipedia: updated.wikipedia, danbooruTag: updated.danbooruTag,
                    r18: updated.r18, featuredPost: updated.featuredPost?.postID, imageChanged: imgChange, changes, reason})
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/tag/aliasto", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {tag, aliasTo, username, reason, silent, skipAliasing} = req.body as AliasToParams
            tag = tag?.trim()
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!tag || !aliasTo) return void res.status(400).send("Bad tag or aliasTo")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const tagObj = await sql.tag.tag(tag)
            if (!tagObj) return void res.status(400).send("Bad aliasTo")
            const aliasObj = await sql.tag.tag(aliasTo)
            if (!aliasObj) return void res.status(400).send("Bad aliasTo")
            const posts = await sql.tag.tagPosts(tag)
            const postIDs = posts.map((p) => p.postID)
            const preservePostIDs = posts.filter((p) => p.tags.includes(aliasTo)).map((p) => p.postID)
            const sessionUsername = req.session.username
            await sql.transaction(async () => {
                const characterNoteIDs = await sql.note.renameCharacterNotes(tag, aliasTo)
                const sourceData = JSON.stringify({...tagObj, preservePostIDs, characterNoteIDs})
                let targetUser = username ? username : sessionUsername
                if (!silent) await sql.tag.insertAliasHistory(targetUser, tag, aliasTo, "alias", postIDs, sourceData, reason)
                await sql.tag.renameTagMap(tag, aliasTo)
                await serverFunctions.tags.deleteTag(tagObj)
                if (!skipAliasing) await sql.tag.bulkInsertAliases(aliasTo, [tag])
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/aliasto/undo", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {historyID} = req.body as {historyID: string}
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const aliasHistory = await sql.tag.aliasHistoryID(historyID)
            if (!aliasHistory) return void res.status(400).send("Bad historyID")
            const tag = aliasHistory.source
            const aliasTo = aliasHistory.target
            const sourceData = aliasHistory.sourceData
            const affectedPosts = aliasHistory.affectedPosts || []

            const username = req.session.username
            await sql.transaction(async () => {
                await sql.tag.bulkDeleteAliases(aliasTo, [tag])
                await sql.tag.insertTagFromData(sourceData)
                const aliases = functions.util.filterNulls(sourceData.aliases).map((a) => a.alias)
                const implications = functions.util.filterNulls(sourceData.implications).map((i) => i.implication)
                await sql.tag.bulkInsertAliases(tag, aliases)
                await sql.tag.bulkInsertImplications(tag, implications)
                const preservePostIDs = new Set(sourceData.preservePostIDs)
                for (const postID of affectedPosts) {
                    if (!preservePostIDs.has(postID)) await sql.tag.deleteTagMap(postID, [aliasTo])
                    await sql.tag.insertTagMap(postID, [tag])
                }
                await sql.note.renameCharacterNotes(aliasTo, tag, sourceData.characterNoteIDs)
                await sql.tag.insertAliasHistory(username, tag, aliasTo, "undo alias", affectedPosts, sourceData)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/implication/undo", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {historyID} = req.body as {historyID: string}
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const implicationHistory = await sql.tag.implicationHistoryID(historyID)
            if (!implicationHistory) return void res.status(400).send("Bad historyID")
            const tag = implicationHistory.source
            const implication = implicationHistory.target
            const affectedPosts = implicationHistory.affectedPosts || []

            const posts = await sql.search.posts(affectedPosts)
            const username = req.session.username
            await sql.transaction(async () => {
                await sql.tag.bulkDeleteImplications(tag, [implication])
                for (const post of posts) {
                    if (post.tags.includes(implication)) {
                        await sql.tag.deleteTagMap(post.postID, [implication])
                    }
                }
                await sql.tag.insertImplicationHistory(username, tag, implication, "undo implication", affectedPosts)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/implication/redo", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {historyID} = req.body as {historyID: string}
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const implicationHistory = await sql.tag.implicationHistoryID(historyID)
            if (!implicationHistory) return void res.status(400).send("Bad historyID")
            const tag = implicationHistory.source
            const implication = implicationHistory.target
            const affectedPosts = implicationHistory.affectedPosts || []

            const posts = await sql.search.posts(affectedPosts)
            const username = req.session.username
            await sql.transaction(async () => {
                await sql.tag.bulkInsertImplications(tag, [implication])
                for (const post of posts) {
                    if (!post.tags.includes(implication)) {
                        await sql.tag.insertTagMap(post.postID, [implication])
                    }
                }
                await sql.tag.insertImplicationHistory(username, tag, implication, "implication", affectedPosts)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/tag/list/unverified", tagLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let tags = req.query.tags as string[]
            if (typeof tags === "string") tags = [tags]
            if (!tags) tags = []
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            let result = await sql.tag.unverifiedTags(tags.filter(Boolean))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.post("/api/tag/delete/request", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {tag, reason} = req.body as {tag: string, reason: string}
            if (!tag) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            const exists = await sql.tag.tag(tag)
            if (!exists) return void res.status(400).send("Bad tag")
            await sql.request.insertTagDeleteRequest(req.session.username, tag, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/tag/delete/request/list", tagLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.tagDeleteRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/delete/request/fulfill", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {username, tag, accepted} = req.body as TagDeleteRequestFulfillParams
            if (!tag) return void res.status(400).send("Invalid tag")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                await sql.request.deleteTagDeleteRequest(username, tag)
                if (accepted) {
                    let message = `Tag deletion request on ${functions.config.getDomain()}/tag/${encodeURIComponent(tag)} has been approved. Thanks!`
                    await serverFunctions.systemMessage(username, "Notice: Tag deletion request has been approved", message)
                } else {
                    let message = `Tag deletion request on ${functions.config.getDomain()}/tag/${encodeURIComponent(tag)} has been rejected. This tag can stay up. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Tag deletion request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/aliasto/request", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {tag, aliasTo, reason} = req.body as AliasToRequestParams
            if (!tag || !aliasTo) return void res.status(400).send("Bad tag or aliasTo")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const exists = await sql.tag.tag(tag)
            if (!exists) return void res.status(400).send("Bad tag")
            const exists2 = await sql.tag.tag(aliasTo)
            if (!exists2) return void res.status(400).send("Bad aliasTo")
            await sql.request.insertAliasRequest(req.session.username, tag, aliasTo, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/tag/aliasto/request/list", tagLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.aliasRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/aliasto/request/fulfill", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {username, tag, aliasTo, accepted} = req.body as AliasToRequestFulfillParams
            if (!tag) return void res.status(400).send("Invalid tag")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                await sql.request.deleteAliasRequest(username, tag)
                if (accepted) {
                    let message = `Tag alias request on ${tag} -> ${aliasTo} has been approved. Thanks!`
                    await serverFunctions.systemMessage(username, "Notice: Tag alias request has been approved", message)
                } else {
                    let message = `Tag alias request on ${tag} -> ${aliasTo} has been rejected. This tag can continue to be on its own. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Tag alias request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/edit/request", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {tag, key, type, description, image, aliases, implications, pixivTags, danbooruTag, social, twitter, website, 
            fandom, wikipedia, r18, featuredPost, reason} = req.body as TagEditRequestParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!tag) return void res.status(400).send("Bad tag")
            const tagObj = await sql.tag.tag(tag)
            if (!tagObj) return void res.status(400).send("Bad tag")
            if (key === undefined) key = tagObj.tag
            if (type === undefined) type = tagObj.type
            if (description === undefined) description = tagObj.description
            if (aliases === undefined) aliases = functions.util.filterNulls(tagObj.aliases).map((a) => a.alias)
            if (implications === undefined) implications = functions.util.filterNulls(tagObj.implications).map((i) => i.implication)
            if (pixivTags === undefined) pixivTags = tagObj.pixivTags
            if (danbooruTag === undefined) danbooruTag = tagObj.danbooruTag
            if (social === undefined) social = tagObj.social
            if (twitter === undefined) twitter = tagObj.twitter
            if (website === undefined) website = tagObj.website
            if (fandom === undefined) fandom = tagObj.fandom
            if (wikipedia === undefined) wikipedia = tagObj.wikipedia
            if (r18 === undefined) r18 = tagObj.r18 || false
            if (featuredPost === undefined) featuredPost = tagObj.featuredPost?.postID
            let imagePath = tagObj.image
            let imageHash = tagObj.imageHash
            let imageChanged = false
            if (image?.[0]) {
                if (image[0] !== "delete") {
                    const filename = `${tag}.${functions.byte.fileExtension(image as number[])}`
                    imagePath = functions.link.getTagPath(tagObj.type, filename)
                    const buffer = Buffer.from(Object.values(image))
                    await serverFunctions.files.uploadUnverifiedFile(imagePath, buffer)
                    imageHash = serverFunctions.util.md5(buffer)
                } else {
                    imagePath = "delete"
                    imageHash = null
                }
                imageChanged = true
            }
            let featuredObj = null as Post | null
            if (featuredPost) featuredObj = await sql.post.post(featuredPost) ?? null
            const changes = functions.compare.parseTagChanges(tagObj, {tag: key, type, description, aliases, implications, 
            pixivTags, danbooruTag, website, social, twitter, fandom, wikipedia, featuredObj, r18} as unknown as Tag)
            aliases = aliases?.[0] ? aliases : []
            implications = implications?.[0] ? implications : []
            pixivTags = pixivTags?.[0] ? pixivTags : []
            await sql.request.insertTagEditRequest(req.session.username, tag, key, type, description, imagePath, imageHash, aliases, 
            implications, pixivTags, danbooruTag, social, twitter, website, fandom, wikipedia, r18, featuredPost, imageChanged, changes, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/tag/edit/request/list", tagLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.tagEditRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/tag/edit/request/fulfill", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {username, tag, image, accepted} = req.body as TagEditRequestFulfillParams
            if (!tag) return void res.status(400).send("Invalid tag")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            if (image) await serverFunctions.files.deleteUnverifiedFile(image)
            await sql.transaction(async () => {
                await sql.request.deleteTagEditRequest(username, tag)
                if (accepted) {
                    let message = `Tag edit request on ${functions.config.getDomain()}/tag/${encodeURIComponent(tag)} has been approved. Thanks for the contribution!`
                    await serverFunctions.systemMessage(username, "Notice: Tag edit request has been approved", message)
                } else {
                    let message = `Tag edit request on ${functions.config.getDomain()}/tag/${encodeURIComponent(tag)} has been rejected. The original tag details can stay. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Tag edit request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/tag/history", tagLimiter, async (req: Request, res: Response) => {
        try {
            let {tag, historyID, username, query, offset, limit} = req.query as unknown as TagHistoryParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            let result = [] as TagHistory[]
            if (tag && historyID) {
                const history = await sql.history.tagHistoryID(tag, historyID)
                if (history) result = [history]
            } else if (username) {
                result = await sql.history.userTagHistory(username, Number(offset), Number(limit), query)
            } else {
                result = await sql.history.tagHistory(tag, Number(offset), Number(limit), query)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/tag/history/delete", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {tag, historyID} = req.query as {tag: string, historyID: string}
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const tagHistory = await sql.history.tagHistory(tag as string)
            if (tagHistory[0]?.historyID === historyID) {
                return void res.status(400).send("Bad request")
            } else {
                const currentHistory = tagHistory.find((history) => history.historyID === historyID)
                if (!currentHistory) return void res.status(400).send("Bad request")
                if (currentHistory.image?.includes("history/") && !await sql.history.tagImageReferenced(tag, currentHistory.image, historyID)) {
                    await serverFunctions.files.deleteFile(currentHistory.image, false)
                    await serverFunctions.files.deleteIfEmpty(path.dirname(currentHistory.image), false)
                }
                await sql.history.deleteTagHistory(historyID)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/alias/history", tagLimiter, async (req: Request, res: Response) => {
        try {
            let {query, limit, offset} = req.query as unknown as {query?: string, limit?: number, offset?: number}
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const result = await sql.tag.aliasImplicationHistory(Number(offset), Number(limit), query)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/alias/history/delete", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {historyID, type} = req.query as {historyID: string, type: AliasHistoryType}
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            if (type === "alias" || type === "undo alias") {
                await sql.tag.deleteAliasHistory(historyID)
            } else if (type === "implication" || type === "undo implication") {
                await sql.tag.deleteImplicationHistory(historyID)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/tag/massimply", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {wildcard, implyTo} = req.body as {wildcard: string, implyTo: string}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!wildcard || !implyTo) return void res.status(400).send("Bad wildcard or implyTo")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const implyTag = await sql.tag.tag(implyTo)
            if (!implyTag) return void res.status(400).send("Bad implyTo")
            const tags = await sql.tag.wildcardTags(wildcard.replaceAll("*", ""), implyTag.type)

            const username = req.session.username
            await sql.transaction(async () => {
                for (const tag of tags) {
                    const oldImplications = functions.util.filterNulls(tag.implications).map((i) => i.implication)
                    if (oldImplications.includes(implyTag.tag)) continue
                    const toAdd = [implyTag.tag]

                    const posts = await sql.tag.tagPosts(tag.tag)
                    const postIDs = posts.filter((p) => !p.tags.includes(implyTag.tag)).map((p) => p.postID)

                    await sql.tag.bulkInsertImplications(tag.tag, toAdd)

                    for (const implication of toAdd) {
                        await sql.tag.insertImplicationHistory(username, tag.tag, implication, "implication", postIDs, null)
                    }
                    await serverFunctions.tags.updateImplications(posts, toAdd)
                }
            })

            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.put("/api/tag/blocktags", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {tags} = req.body as {tags: string[]}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!tags?.length) return void res.status(400).send("Bad tags")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                for (const tag of tags) {
                    await sql.tag.insertBlockedTag(tag)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.put("/api/tag/unblocktags", csrfProtection, tagUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {tags} = req.body as {tags: string[]}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!tags?.length) return void res.status(400).send("Bad tags")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                for (const tag of tags) {
                    await sql.tag.deleteBlockedTag(tag)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/tag/blockedtags", tagLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.tag.blockedTags()
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/tag/update", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {tag, column, value} = req.body as {tag: string, column: TagUpdateColumns, value: any}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const tagObj = await sql.tag.tag(tag)
            if (!tagObj) return void res.status(400).send("Invalid tag")
            
            let columns: {[key: string]: TagUpdateColumns} = {
                tag: "tag", type: "type", image: "image", imageHash: "imageHash", 
                description: "description", updater: "updater", updatedDate: "updatedDate",
                website: "website", social: "social", twitter: "twitter", fandom: "fandom", 
                wikipedia: "wikipedia", pixivTags: "pixivTags", danbooruTag: "danbooruTag",
                featuredPost: "featuredPost", banned: "banned", hidden: "hidden", r18: "r18"
            }
            
            await sql.tag.updateTag(tag, columns[column], value)
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/tag/insert", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {tag, type, description} = req.body as {tag: string, type: TagType, description: string}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()

            await sql.transaction(async () => {
                await sql.tag.insertTag(tag, type)
                if (description !== undefined) await sql.tag.updateTag(tag, "description", description)
            })
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })
}

export default TagRoutes