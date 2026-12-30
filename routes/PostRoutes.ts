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
import multer from "multer"
import sharp from "sharp"
import waifu2x from "waifu2x"
import mediaInfoFactory from "mediainfo.js"
import fs from "fs"
import path from "path"
import {PostSearch, PostFull, PostDeleteRequestFulfillParams, PostHistoryParams, PostCompressParams, PostUpscaleParams,
PostQuickEditParams, PostQuickEditUnverifiedParams, PostHistory, UnverifiedPost, ThumbnailUpdate, PostUpdateColumns,
ImageUpdateColumns, BulkTag, MiniTagGroup} from "../types/Types"

const postLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 300,
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const postUpdateLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 100,
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const modLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 1000,
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const PostRoutes = (app: Express) => {
    app.get("/api/post", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            let result = await sql.post.post(postID)
            if (!result) return void res.status(404).send("Not found")
            if (!permissions.isMod(req.session)) {
                if (result.hidden) return void res.status(404).end()
            }
            if (!req.session.showR18) {
                if (functions.post.isR18(result.rating)) return void res.status(404).end()
            }
            if (result.private) {
                const categories = await serverFunctions.tags.tagCategories(result.tags)
                if (!permissions.canPrivate(req.session, result, categories.artists)) return void res.status(403).end()
            }
            result = serverFunctions.files.appendImageLinks(result)
            if (result?.images.length > 1) {
                result.images = result.images.sort((a, b) => a.order - b.order)
            }
            // @ts-expect-error
            if (req.session.captchaNeeded) delete result.tags
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/posts", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let postIDs = req.query.postIDs as string[]
            if (!Array.isArray(postIDs)) postIDs = [postIDs]
            if (!postIDs?.length) return void res.status(200).json([])
            let result = await sql.search.posts(postIDs.slice(0, 100))
            result = result.map(serverFunctions.files.appendImageLinks)
            if (!permissions.isMod(req.session)) {
                result = result.filter((p) => !p.hidden)
            }
            if (!req.session.showR18) {
                result = result.filter((p) => !functions.post.isR18(p.rating))
            }
            for (let i = result.length - 1; i >= 0; i--) {
                const post = result[i]
                if (post.private) {
                    const categories = await serverFunctions.tags.tagCategories(post.tags)
                    if (!permissions.canPrivate(req.session, post, categories.artists)) result.splice(i, 1)
                }
            }
            if (req.session.captchaNeeded) result = functions.post.stripTags(result)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/tags", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            if (!permissions.isMod(req.session)) {
                if (post.hidden) return void res.status(403).end()
            }
            if (!req.session.showR18) {
                if (functions.post.isR18(post.rating)) return void res.status(403).end()
            }
            if (post.private) {
                const categories = await serverFunctions.tags.tagCategories(post.tags)
                if (!permissions.canPrivate(req.session, post, categories.artists)) return void res.status(403).end()
            }
            let result = await sql.post.postTags(postID)
            result = result.map(serverFunctions.files.appendTagLinks)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })
    
    app.get("/api/post/comments", postLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            if (!permissions.isMod(req.session)) {
                if (post.hidden) return void res.status(403).end()
            }
            if (!req.session.showR18) {
                if (functions.post.isR18(post.rating)) return void res.status(403).end()
            }
            if (post.private) {
                const categories = await serverFunctions.tags.tagCategories(post.tags)
                if (!permissions.canPrivate(req.session, post, categories.artists)) return void res.status(403).end()
            }
            const result = await sql.comment.comments(postID)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/post/deleted", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {query, limit, offset} = req.query as unknown as {query?: string, limit?: number, offset?: number}
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const result = await sql.search.deletedPosts(query, Number(offset), Number(limit))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.delete("/api/post/delete", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID).catch(() => null)
            if (!post) return void res.status(200).send("Doesn't exist")

            if (post.deleted) {
                await serverFunctions.posts.deletePost(post)
                return void res.status(200).send("Success")
            }

            let deletionDate = new Date()
            deletionDate.setDate(deletionDate.getDate() + 30)
            await sql.transaction(async () => {
                await sql.post.updatePost(post.postID, "deleted", true)
                await sql.post.updatePost(post.postID, "deletionDate", deletionDate.toISOString())
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/post/emptybin", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()

            const deletedPosts = await sql.search.deletedPosts()
            for (const post of deletedPosts) {
                if (post.deleted) {
                    await serverFunctions.posts.deletePost(post)
                }
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/undelete", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID).catch(() => null)
            if (!post) return void res.status(200).send("Doesn't exist")

            await sql.transaction(async () => {
                await sql.post.updatePost(post.postID, "deleted", false)
                await sql.post.updatePost(post.postID, "deletionDate", null)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/post/delete/unverified", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const unverified = await sql.post.unverifiedPost(postID)
            if (!unverified) return void res.status(400).send("Bad postID")
            if (unverified.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()
            await serverFunctions.posts.deleteUnverifiedPost(unverified)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/undelete/unverified", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const unverified = await sql.post.unverifiedPost(postID)
            if (!unverified) return void res.status(400).send("Bad postID")

            await sql.transaction(async () => {
                const targetUser = await sql.user.user(unverified.uploader)
                if (targetUser) {
                    const deletedPosts = functions.util.removeItem(targetUser.deletedPosts || [], postID)
                    await sql.user.updateUser(targetUser.username, "deletedPosts", deletedPosts)
                }

                await sql.post.updateUnverifiedPost(unverified.postID, "deleted", false)
                await sql.post.updateUnverifiedPost(unverified.postID, "deletionDate", null)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/takedown", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID).catch(() => null)
            if (!post) return void res.status(404).send("Doesn't exist")
            if (post.hidden) {
                await sql.post.updatePost(postID, "hidden", false)
            } else {
                await sql.post.updatePost(postID, "hidden", true)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/lock", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID).catch(() => null)
            if (!post) return void res.status(404).send("Post doesn't exist")
            if (post.locked) {
                await sql.post.updatePost(postID, "locked", false)
            } else {
                await sql.post.updatePost(postID, "locked", true)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/private", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const post = await sql.post.post(postID).catch(() => null)
            if (!post) return void res.status(404).send("Post doesn't exist")
            const categories = await serverFunctions.tags.tagCategories(post.tags)
            if (!permissions.canPrivate(req.session, post, categories.artists)) return void res.status(403).end()
            if (post.private) {
                await sql.post.updatePost(postID, "private", false)
            } else {
                await sql.post.updatePost(postID, "private", true)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/children", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            let result = await sql.post.childPosts(postID)
            result = result.map((childPost) => {
                childPost.post = serverFunctions.files.appendImageLinks(childPost.post)
                return childPost
            })
            if (!permissions.isMod(req.session)) {
                result = result.filter((r) => !r.post.hidden)
            }
            if (!req.session.showR18) {
                result = result.filter((r) => !functions.post.isR18(r.post.rating))
            }
            for (let i = result.length - 1; i >= 0; i--) {
                const post = result[i].post
                if (post.private) {
                    const tags = await sql.post.postTags(post.postID)
                    const categories = await serverFunctions.tags.tagCategories(tags.map((tag) => tag.tag))
                    if (!permissions.canPrivate(req.session, post, categories.artists)) result.splice(i, 1)
                }
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/parent", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const parent = await sql.post.parent(postID)
            if (!parent) return void res.status(200).json()
            parent.post = serverFunctions.files.appendImageLinks(parent.post)
            if (!permissions.isMod(req.session)) {
                if (parent.post.hidden) return void res.status(403).end()
            }
            if (!req.session.showR18) {
                if (functions.post.isR18(parent.post.rating)) return void res.status(403).end()
            }
            if (parent.post.private) {
                const tags = await sql.post.postTags(parent.post.postID)
                const categories = await serverFunctions.tags.tagCategories(tags.map((tag) => tag.tag))
                if (!permissions.canPrivate(req.session, parent.post, categories.artists)) return void res.status(403).end()
            }
            serverFunctions.sendEncrypted(parent, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/unverified", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            let post = await sql.post.unverifiedPost(postID)
            if (!post) return void res.status(400).send("Invalid postID") 
            if (post.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()
            if (post.images.length > 1) {
                post.images = post.images.sort((a, b) => a.order - b.order)
            }
            serverFunctions.sendEncrypted(post, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/list/unverified", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.search.unverifiedPosts(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/deleted/unverified", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.search.deletedUnverifiedPosts(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/pending", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const result = await sql.search.unverifiedUserPosts(req.session.username)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/rejected", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const result = await sql.search.deletedUnverifiedUserPosts(req.session.username)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post-edits/list/unverified", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.search.unverifiedPostEdits(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/children/unverified", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const posts = await sql.post.unverifiedChildPosts(postID)
            if (!posts.length) return void serverFunctions.sendEncrypted([], req, res)
            if (posts[0]?.post.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()
            serverFunctions.sendEncrypted(posts, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/parent/unverified", postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const post = await sql.post.unverifiedParent(postID)
            if (!post) return void serverFunctions.sendEncrypted(undefined, req, res)
            if (post?.post.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()
            serverFunctions.sendEncrypted(post, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/delete/request", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, reason} = req.body as {postID: string, reason: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Bad postID")
            await sql.request.insertPostDeleteRequest(req.session.username, postID, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/post/delete/request/list", postLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.postDeleteRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/post/delete/request/fulfill", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {username, postID, accepted} = req.body as PostDeleteRequestFulfillParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()

            await sql.transaction(async () => {
                await sql.request.deletePostDeleteRequest(username, postID)
                if (accepted) {
                    let message = `Post deletion request on ${functions.config.getDomain()}/post/${postID} has been approved. Thanks!`
                    await serverFunctions.systemMessage(username, "Notice: Post deletion request has been approved", message)
                } else {
                    let message = `Post deletion request on ${functions.config.getDomain()}/post/${postID} has been rejected. This post can stay up. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Post deletion request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/post/appeal", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, reason} = req.body as {postID: string, reason: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const post = await sql.post.unverifiedPost(postID)
            if (!post) return void res.status(400).send("Bad postID")
            if (post.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).end()
            if (!post.deleted) return void res.status(400).send("Post is still pending")
            if (post.appealed) return void res.status(400).send("Cannot appeal again")

            const username = req.session.username
            await sql.transaction(async () => {
                await sql.post.updateUnverifiedPost(post.postID, "appealed", true)
                await sql.post.updateUnverifiedPost(post.postID, "appealer", username)
                await sql.post.updateUnverifiedPost(post.postID, "appealReason", reason)
                await sql.post.updateUnverifiedPost(post.postID, "deleted", false)
                await sql.post.updateUnverifiedPost(post.postID, "deletionDate", null)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e) 
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/quickedit", csrfProtection, postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {postID, unverified, type, rating, style, source, parentID, artists, characters, 
            series, tags, tagGroups, imageSources, imageLinks, reason, silent} = req.body as PostQuickEditParams

            let sourceEdit = source !== undefined ? true : false
            let tagEdit = tags !== undefined ? true : false
            let parentEdit = parentID !== undefined ? true : false
    
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Bad postID")
            if (parentID && Number.isNaN(Number(parentID))) return void res.status(400).send("Bad parentID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!unverified && !permissions.isContributor(req.session)) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!reason) reason = null

            const post = unverified ? await sql.post.unverifiedPost(postID) : await sql.post.post(postID)
            if (!post) return void res.status(400).send("Bad request")
            if (post.locked && !permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")
            if (unverified) {
                if (post.uploader !== req.session.username && !permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")
            }

            let addedTags = [] as string[]
            let removedTags = [] as string[]
            let addedTagGroups = [] as string[]
            let removedTagGroups = [] as string[]
            if (!tagGroups) tagGroups = []

            if (tagEdit) {
                if (!functions.validation.validType(type)) return void res.status(400).send("Invalid type")
                if (!functions.validation.validRating(rating)) return void res.status(400).send("Invalid rating")
                if (!functions.validation.validStyle(style)) return void res.status(400).send("Invalid style")

                const invalidTags = functions.validation.invalidTags(characters ?? [], series ?? [], tags ?? [])
                if (invalidTags) return void res.status(400).send(invalidTags)
            }

            const username = req.session.username
            await sql.transaction(async () => {
                if (parentEdit) {
                    const updatedDate = new Date().toISOString()

                    if (unverified) {
                        await sql.post.deleteUnverifiedChild(postID)
                        if (parentID) await sql.post.insertUnverifiedChild(postID, parentID)
                        await sql.post.bulkUpdateUnverifiedPost(postID, {
                            parentID: parentID || null,
                            updatedDate,
                            updater: username
                        })
                    } else {
                        await sql.post.deleteChild(postID)
                        if (parentID) await sql.post.insertChild(postID, parentID)
                        await sql.post.bulkUpdatePost(postID, {
                            parentID: parentID || null,
                            updatedDate,
                            updater: username
                        })
                    }
                }
                if (source && sourceEdit) {
                    const updatedDate = new Date().toISOString()

                    let newSlug = functions.post.postSlug(source.title, source.englishTitle)

                    let oldArtTags = serverFunctions.tags.appendArtToolTags([], post.drawingTools)
                    let newArtTags = serverFunctions.tags.appendArtToolTags([], source?.drawingTools)

                    if (unverified) {
                        await sql.post.bulkUpdateUnverifiedPost(postID, {
                            title: source.title ? source.title : null,
                            englishTitle: source.englishTitle ? source.englishTitle : null,
                            artist: source.artist ? source.artist : null,
                            posted: source.posted ? source.posted : null,
                            source: source.source ? source.source : null,
                            commentary: source.commentary ? source.commentary : null,
                            englishCommentary: source.englishCommentary ? source.englishCommentary : null,
                            bookmarks: source.bookmarks ? source.bookmarks : null,
                            buyLink: source.buyLink ? source.buyLink : null,
                            pixivTags: source.pixivTags?.length ? source.pixivTags : null,
                            userProfile: source.userProfile ? source.userProfile : null,
                            drawingTools: source.drawingTools?.length ? source.drawingTools : null,
                            sourceImageCount: source.sourceImageCount ? source.sourceImageCount : null,
                            mirrors: source.mirrors ? functions.post.mirrorsJSON(source.mirrors) : null,
                            slug: newSlug,
                            updatedDate,
                            updater: username
                        })

                        await sql.tag.deleteUnverifiedTagMap(postID, oldArtTags)
                        await sql.tag.insertUnverifiedTagMap(postID, newArtTags)
                    } else {
                        await sql.post.bulkUpdatePost(postID, {
                            title: source.title ? source.title : null,
                            englishTitle: source.englishTitle ? source.englishTitle : null,
                            artist: source.artist ? source.artist : null,
                            posted: source.posted ? source.posted : null,
                            source: source.source ? source.source : null,
                            commentary: source.commentary ? source.commentary : null,
                            englishCommentary: source.englishCommentary ? source.englishCommentary : null,
                            bookmarks: source.bookmarks ? source.bookmarks : null,
                            buyLink: source.buyLink ? source.buyLink : null,
                            pixivTags: source.pixivTags?.length ? source.pixivTags : null,
                            userProfile: source.userProfile ? source.userProfile : null,
                            drawingTools: source.drawingTools?.length ? source.drawingTools : null,
                            sourceImageCount: source.sourceImageCount ? source.sourceImageCount : null,
                            mirrors: source.mirrors ? functions.post.mirrorsJSON(source.mirrors) : null,
                            slug: newSlug,
                            updatedDate,
                            updater: username
                        })
                        await sql.tag.deleteTagMap(postID, oldArtTags)
                        await sql.tag.insertTagMap(postID, newArtTags)
                    }

                    if (!unverified && post.slug && post.slug !== newSlug) {
                        await sql.report.insertRedirect(postID, post.slug)
                    }
                }
                if (tagEdit) {
                    if (!functions.util.cleanArray(artists)[0]) artists = ["unknown-artist"]
                    if (!functions.util.cleanArray(series)[0]) series = characters?.includes("original") ? ["no-series"] : ["unknown-series"]
                    if (!functions.util.cleanArray(characters)[0]) characters = ["unknown-character"]
                    if (!functions.util.cleanArray(tags)[0]) tags = ["needs-tags"]

                    artists = functions.tag.cleanStringTags(artists, "artists")
                    characters = functions.tag.cleanStringTags(characters, "characters")
                    series = functions.tag.cleanStringTags(series, "series")
                    tags = functions.tag.cleanStringTags(tags, "tags")

                    artists = await serverFunctions.tags.applyAliases(artists)
                    characters = await serverFunctions.tags.applyAliases(characters)
                    series = await serverFunctions.tags.applyAliases(series)
                    tags = await serverFunctions.tags.applyAliases(tags)

                    for (let i = 0; i < (tagGroups?.length || 0); i++) {
                        if (tagGroups?.[i]) {
                            tagGroups[i].tags = functions.tag.cleanStringTags(tagGroups[i].tags, "tags")
                        }
                    }

                    let oldR18 = functions.post.isR18(post.rating)
                    let newR18 = functions.post.isR18(rating)
                    let oldType = post.type
                    let newType = type

                    const updatedDate = new Date().toISOString()

                    if (unverified) {
                        await sql.post.bulkUpdateUnverifiedPost(postID, {
                            type,
                            rating,
                            style,
                            updatedDate,
                            updater: username
                        })
                    } else {
                        await sql.post.bulkUpdatePost(postID, {
                            type,
                            rating,
                            style,
                            updatedDate,
                            updater: username
                        })
                    }

                    let oldTagsSet = new Set<string>(post.tags)
                    let newTagsSet = new Set<string>([...artists, ...characters, ...series, ...tags])
                    addedTags = [...newTagsSet].filter((tag) => !oldTagsSet.has(tag)).filter(Boolean)
                    removedTags = [...oldTagsSet].filter((tag) => !newTagsSet.has(tag)).filter(Boolean)

                    let bulkTagUpdate = [] as BulkTag[]
                    let tagObjectMapping = await serverFunctions.tags.tagMap()

                    for (let i = 0; i < artists.length; i++) {
                        if (!artists[i]) continue
                        bulkTagUpdate.push({tag: artists[i], type: "artist", description: "Artist.", image: null, imageHash: null})
                    }

                    for (let i = 0; i < characters.length; i++) {
                        if (!characters[i]) continue
                        bulkTagUpdate.push({tag: characters[i], type: "character", description: "Character.", image: null, imageHash: null})
                    }

                    for (let i = 0; i < series.length; i++) {
                        if (!series[i]) continue
                        bulkTagUpdate.push({tag: series[i], type: "series", description: "Series.", image: null, imageHash: null})
                    }

                    for (let i = 0; i < tags.length; i++) {
                        if (!tags[i]) continue
                        if (addedTags.includes(tags[i])) {
                            bulkTagUpdate.push({tag: tags[i], type: tagObjectMapping[tags[i]]?.type || "tag", description: `${functions.util.toProperCase(tags[i]).replaceAll("-", " ")}.`, image: null, imageHash: null})
                        }
                    }

                    await serverFunctions.tags.applyImplications(addedTags, tagObjectMapping, newTagsSet, bulkTagUpdate)

                    addedTags = functions.util.removeDuplicates(addedTags).filter(Boolean)
                    if (unverified) {
                        await sql.tag.bulkInsertUnverifiedTags(bulkTagUpdate, true)
                        await sql.tag.deleteUnverifiedTagMap(postID, removedTags)
                        await sql.tag.insertUnverifiedTagMap(postID, addedTags)
                        const resultGroups = await serverFunctions.upload.updateTagGroups(postID, {unverified: true, oldTagGroups: post.tagGroups,
                            newTagGroups: tagGroups})
                        addedTagGroups = resultGroups.addedTagGroups
                        removedTagGroups = resultGroups.removedTagGroups
                    } else {
                        await sql.tag.bulkInsertTags(bulkTagUpdate, username, true)
                        await sql.tag.deleteTagMap(postID, removedTags)
                        await sql.tag.insertTagMap(postID, addedTags)
                        const resultGroups = await serverFunctions.upload.updateTagGroups(postID, {oldTagGroups: post.tagGroups, newTagGroups: tagGroups})
                        addedTagGroups = resultGroups.addedTagGroups
                        removedTagGroups = resultGroups.removedTagGroups

                        await serverFunctions.posts.migratePost(post.postID, oldType, newType, oldR18, newR18)
                    }
                }
                if (imageSources !== undefined) {
                    await serverFunctions.posts.applyImageSources(post.postID, imageSources, unverified)
                }
                if (imageLinks !== undefined) {
                    await serverFunctions.posts.applyImageLinks(post.postID, imageLinks, unverified)
                }

                if (unverified) return

                if (permissions.isMod(req.session)) {
                    if (silent) return
                }

                const updated = await sql.post.post(postID) as PostSearch
                const updatedCategories = await serverFunctions.tags.tagCategories(updated.tags)
                updated.artists = updatedCategories.artists.map((a) => a.tag)
                updated.characters = updatedCategories.characters.map((c) => c.tag)
                updated.series = updatedCategories.series.map((s) => s.tag)
                updated.tags = updatedCategories.tags.map((t) => t.tag)
                const sourceMap = functions.post.imageSourceMap(updated)
                const linkMap = functions.post.imageLinkMap(updated)

                const changes = functions.compare.parsePostChanges(post, updated)

                const postHistory = await sql.history.postHistory(postID)
                if (!postHistory.length) {
                    const vanilla = structuredClone(post) as unknown as PostHistory & Omit<PostFull, "upscaledImages">
                    vanilla.date = vanilla.uploadDate
                    const categories = await serverFunctions.tags.tagCategories(vanilla.tags)
                    vanilla.artists = categories.artists.map((a) => a.tag)
                    vanilla.characters = categories.characters.map((c) => c.tag)
                    vanilla.series = categories.series.map((s) => s.tag)
                    vanilla.tags = categories.tags.map((t) => t.tag)
                    let vanillaImages = [] as string[]
                    let vanillaUpscaledImages = [] as string[]
                    for (let i = 0; i < vanilla.images.length; i++) {
                        vanillaImages.push(functions.link.getImagePath(vanilla.images[i].type, postID, vanilla.images[i].order,
                            vanilla.images[i].filename))
                        vanillaUpscaledImages.push(functions.link.getUpscaledImagePath(vanilla.images[i].type, postID,
                            vanilla.images[i].order, vanilla.images[i].upscaledFilename || vanilla.images[i].filename))
                    }
                    await sql.history.insertPostHistory({
                        post: vanilla, username: vanilla.uploader, images: vanillaImages, upscaledImages: vanillaUpscaledImages,
                        artists: vanilla.artists, characters: vanilla.characters, series: vanilla.series, tags: vanilla.tags,
                        addedTags: [], removedTags: [], tagGroups: JSON.stringify(vanilla.tagGroups),
                        addedTagGroups: [], removedTagGroups: [], imageSources: JSON.stringify(functions.post.imageSourceMap(post)), imageLinks: JSON.stringify(functions.post.imageLinkMap(post)),
                        imageChanged: false, changes: null, reason})
                    let images = [] as string[]
                    let upscaledImages = [] as string[]
                    for (let i = 0; i < post.images.length; i++) {
                        images.push(functions.link.getImagePath(post.images[i].type, postID, post.images[i].order, post.images[i].filename))
                        upscaledImages.push(functions.link.getUpscaledImagePath(post.images[i].type, postID, post.images[i].order, post.images[i].upscaledFilename || post.images[i].filename))
                    }
                    await sql.history.insertPostHistory({
                        post: updated, username, images, upscaledImages,
                        artists: updated.artists, characters: updated.characters, series: updated.series, tags: updated.tags,
                        addedTags, removedTags, tagGroups: JSON.stringify(tagGroups),
                        addedTagGroups, removedTagGroups, imageSources: JSON.stringify(sourceMap), imageLinks: JSON.stringify(linkMap),
                        imageChanged: false, changes: changes ? JSON.stringify(changes) : null, reason})
                } else {
                    let images = [] as string[]
                    let upscaledImages = [] as string[]
                    for (let i = 0; i < post.images.length; i++) {
                        images.push(functions.link.getImagePath(post.images[i].type, postID, post.images[i].order, post.images[i].filename))
                        upscaledImages.push(functions.link.getUpscaledImagePath(post.images[i].type, postID, post.images[i].order,
                            post.images[i].upscaledFilename || post.images[i].filename))
                    }
                    await sql.history.insertPostHistory({
                        post: updated, username, images, upscaledImages,
                        artists: updated.artists, characters: updated.characters, series: updated.series, tags: updated.tags,
                        addedTags, removedTags, tagGroups: JSON.stringify(tagGroups),
                        addedTagGroups, removedTagGroups, imageSources: JSON.stringify(sourceMap), imageLinks: JSON.stringify(linkMap),
                        imageChanged: false, changes: changes ? JSON.stringify(changes) : null, reason})
                }
            })

            res.status(200).send("Success")
          } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
          }
    })

    app.put("/api/post/quickedit/unverified", csrfProtection, postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {postID, type, rating, style, source, parentID, artists, characters, 
            series, tags, tagGroups, imageSources, imageLinks, reason} = req.body as PostQuickEditUnverifiedParams

            let sourceEdit = source !== undefined ? true : false
            let tagEdit = tags !== undefined ? true : false
            let parentEdit = parentID !== undefined ? true : false
            let imageSourcesEdit = imageSources !== undefined ? true : false
            let imageLinksEdit = imageLinks !== undefined ? true : false
    
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Bad postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!functions.validation.validType(type)) return void res.status(400).send("Invalid type")
            if (!functions.validation.validRating(rating)) return void res.status(400).send("Invalid rating")
            if (!functions.validation.validStyle(style)) return void res.status(400).send("Invalid style")
            if (!reason) reason = null

            const originalPostID = postID
            const post = await sql.post.post(originalPostID)
            if (!post) return void res.status(400).send("Bad postID")
            if (post.locked && !permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")

            if (!tagEdit) {
                const categories = await serverFunctions.tags.tagCategories(post.tags)
                artists = categories.artists.map((a) => a.tag)
                characters = categories.characters.map((c) => c.tag)
                series = categories.series.map((s) => s.tag)
                tags = categories.tags.map((t) => t.tag)
                type = post.type
                rating = post.rating
                style = post.style
            } 
            if (!source || !sourceEdit) {
                source = {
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
            }
            if (!parentEdit) {
                const parentPost = await sql.post.parent(originalPostID)
                parentID = parentPost?.parentID || null
            }
            if (!imageSourcesEdit) {
                imageSources = functions.post.imageSourceMap(post)
            }
            if (!imageLinksEdit) {
                imageLinks = functions.post.imageLinkMap(post)
            }

            artists = functions.tag.cleanStringTags(artists, "artists")
            characters = functions.tag.cleanStringTags(characters, "characters")
            series = functions.tag.cleanStringTags(series, "series")
            tags = functions.tag.cleanStringTags(tags, "tags")

            for (let i = 0; i < (tagGroups?.length || 0); i++) {
                if (tagGroups?.[i]) {
                    tagGroups[i].tags = functions.tag.cleanStringTags(tagGroups[i].tags, "tags")
                }
            }

            let invalidTags = functions.validation.invalidTags(characters, series, tags)
            if (invalidTags) {
                return void res.status(400).send(invalidTags)
            }
    
            let artistTags = await Promise.all((artists.map((a) => sql.tag.tag(a)))).then((a) => a.filter((a) => a !== undefined))
            let characterTags = await Promise.all((characters.map((c) => sql.tag.tag(c)))).then((c) => c.filter((c) => c !== undefined))
            let seriesTags = await Promise.all((series.map((s) => sql.tag.tag(s)))).then((s) => s.filter((s) => s !== undefined))
            let newTags = await Promise.all((tags.map((t) => sql.tag.tag(t)))).then((t) => t.filter((t) => t !== undefined))

            const username = req.session.username
            await sql.transaction(async () => {
                postID = await sql.post.insertUnverifiedPost()
                if (parentID) {
                    await sql.post.insertUnverifiedChild(postID, parentID)
                }

                let {hasOriginal, hasUpscaled} = await serverFunctions.upload.insertImages(postID, {unverified: true, images: post.images, upscaledImages: post.images,
                characters: characterTags, imgChanged: true, type, rating, source})

                await serverFunctions.upload.updatePost(postID, {unverified: true, artists: artistTags, hasOriginal, hasUpscaled, rating, type, style,
                source, originalID: originalPostID, reason, parentID, updater: username, uploader: post.uploader,
                uploadDate: post.uploadDate})

                let {addedTags, removedTags} = await serverFunctions.upload.insertTags(postID, {unverified: true, tags, artists: artistTags, characters: characterTags,
                series: seriesTags, newTags, username, originalPost: post})

                let {addedTagGroups, removedTagGroups} = await serverFunctions.upload.updateTagGroups(postID, {unverified: true,
                oldTagGroups: post.tagGroups, newTagGroups: tagGroups})

                await serverFunctions.posts.applyImageSources(postID, imageSources, true)
                await serverFunctions.posts.applyImageLinks(postID, imageLinks, true)

                const updated = await sql.post.unverifiedPost(postID) as UnverifiedPost
                const changes = functions.compare.parsePostChanges(post, updated)

                await sql.post.bulkUpdateUnverifiedPost(postID, {
                    uploader: post.uploader,
                    uploadDate: post.uploadDate,
                    updater: username,
                    updatedDate: new Date().toISOString(),
                    addedTags,
                    removedTags,
                    addedTagGroups,
                    removedTagGroups,
                    imageSources: imageSources ? JSON.stringify(imageSources) : null,
                    imageLinks: imageLinks ? JSON.stringify(imageLinks) : null,
                    imageChanged: false,
                    changes
                })
            })
    
            res.status(200).send("Success")
          } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
          }
    })

    app.get("/api/post/history", postLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, historyID, username, query, offset, limit} = req.query as unknown as PostHistoryParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            let result = [] as PostHistory[]
            if (postID && historyID) {
                const history = await sql.history.postHistoryID(postID, historyID)
                if (history) result = [history]
                if (req.session.captchaNeeded) result = functions.post.stripTags(result)
            } else if (username) {
                result = await sql.history.userPostHistory(username, Number(offset), Number(limit), query)
                if (req.session.captchaNeeded) result = functions.post.stripTags(result)
            } else {
                result = await sql.history.postHistory(postID, Number(offset), Number(limit), query)
                if (req.session.captchaNeeded) result = functions.post.stripTags(result)
            }
            for (let i = result.length - 1; i >= 0; i--) {
                const history = result[i]
                const post = await sql.post.post(history.postID)
                if (!await serverFunctions.posts.filterPost(post, req.session) ||
                    (!req.session.showR18 && functions.post.isR18(history.rating))) result.splice(i, 1)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/post/history/delete", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            const historyID = req.query.historyID as string
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const postHistory = await sql.history.postHistory(postID)
            if (postHistory[0]?.historyID === historyID) {
                return void res.status(400).send("Bad historyID")
            } else {
                const currentHistory = postHistory.find((history) => history.historyID === historyID)
                if (!currentHistory) return void res.status(400).send("Bad historyID")
                let r18 = functions.post.isR18(currentHistory.rating)
                for (let i = 0; i < currentHistory.images?.length; i++) {
                    const image = currentHistory.images[i]
                    if (image?.includes("history/") && !await sql.history.postImageReferenced(postID, image, historyID)) {
                        await serverFunctions.files.deleteFile(image, r18)
                    }
                }
                if (currentHistory.images?.[0]) {
                    await serverFunctions.files.deleteIfEmpty(path.dirname(currentHistory.images[0]), r18)
                }
                for (let i = 0; i < currentHistory.upscaledImages?.length; i++) {
                    const upscaledImage = currentHistory.upscaledImages[i]
                    if (upscaledImage?.includes("history/") && !await sql.history.postImageReferenced(postID, upscaledImage, historyID)) {
                        await serverFunctions.files.deleteFile(upscaledImage, r18)
                    }
                }
                if (currentHistory.upscaledImages?.[0]) {
                    await serverFunctions.files.deleteIfEmpty(path.dirname(currentHistory.upscaledImages[0]), r18)
                }
                await sql.history.deletePostHistory(historyID)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/view", csrfProtection, postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isPremium(req.session)) return void res.status(402).send("Premium only")
            let result = await sql.post.post(postID)
            if (!result) return void res.status(400).send("Invalid postID")
            await sql.history.updateSearchHistory(req.session.username, postID)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/compress", csrfProtection, postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {postID, quality, format, maxDimension, maxUpscaledDimension, original, upscaled} = req.body as PostCompressParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            let post = await sql.post.unverifiedPost(postID)
            if (!post) return void res.status(400).send("Invalid postID")

            if (post.type === "video" || post.type === "audio" || post.type === "model" || post.type === "live2d") return void res.status(400).send("Bad request")
            let animated = post.type === "animation"

            for (let i = 0; i < post.images.length; i++) {
                if (original) {
                    const file = functions.link.getImagePath(post.images[i].type, post.postID, post.images[i].order, post.images[i].filename)
                    const buffer = await serverFunctions.files.getUnverifiedFile(file, false)
                    const dirname = path.dirname(file)
                    const basename = path.basename(file, path.extname(file))

                    if (buffer.byteLength) {
                        const meta = await serverFunctions.util.metadata(buffer)
                        let sharpProcess = sharp(buffer, {animated, limitInputPixels: false})
                        if (maxDimension && (meta.width! > Number(maxDimension) || meta.height! > Number(maxDimension))) {
                            sharpProcess = sharpProcess.resize(Number(maxDimension), Number(maxDimension), {fit: "inside"})
                        }
                        let newFile = file
                        let newFilename = post.images[i].filename
                        if (format === "jpg") {
                            newFile = path.join(dirname, `${basename}.jpg`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".jpg"
                            sharpProcess = sharpProcess.jpeg({optimiseScans: true, trellisQuantisation: true, quality: Number(quality)})
                        } else if (format === "png") {
                            newFile = path.join(dirname, `${basename}.png`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".png"
                            sharpProcess = sharpProcess.png({quality: Number(quality)})
                        } else if (format === "gif") {
                            newFile = path.join(dirname, `${basename}.gif`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".gif"
                            sharpProcess = sharpProcess.gif()
                        } else if (format === "webp") {
                            newFile = path.join(dirname, `${basename}.webp`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".webp"
                            sharpProcess = sharpProcess.webp({quality: Number(quality)})
                        } else if (format === "avif") {
                            newFile = path.join(dirname, `${basename}.avif`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".avif"
                            sharpProcess = sharpProcess.avif({quality: Number(quality)})
                        }
                        const newBuffer = await sharpProcess.toBuffer()
                        const {width, height} = await serverFunctions.util.metadata(newBuffer)
                        const updateHashes = post.images[i].type !== "animation"
                        const hash = updateHashes ? await serverFunctions.util.pHash(newBuffer) : null
                        const pixelHash = updateHashes ? await serverFunctions.util.pixelHash(newBuffer) : null
                        await serverFunctions.files.uploadUnverifiedFile(newFile, newBuffer)
                        const {imageID} = post.images[i]
                        await sql.transaction(async () => {
                            await sql.post.updateUnverifiedImage(imageID, "filename", newFilename)
                            await sql.post.updateUnverifiedImage(imageID, "width", width)
                            await sql.post.updateUnverifiedImage(imageID, "height", height)
                            await sql.post.updateUnverifiedImage(imageID, "size", newBuffer.length)
                            if (hash !== null && hash !== undefined) await sql.post.updateUnverifiedImage(imageID, "hash", hash)
                            if (pixelHash !== null && pixelHash !== undefined) await sql.post.updateUnverifiedImage(imageID, "pixelHash", pixelHash)
                        })
                        if (newFile !== file) await serverFunctions.files.deleteUnverifiedFile(file)
                    }
                }

                if (upscaled) {
                    const file = functions.link.getUpscaledImagePath(post.images[i].type, post.postID, post.images[i].order, post.images[i].upscaledFilename || post.images[i].filename)
                    const buffer = await serverFunctions.files.getUnverifiedFile(file, false)
                    const dirname = path.dirname(file)
                    const basename = path.basename(file, path.extname(file))

                    if (buffer.byteLength) {
                        const meta = await serverFunctions.util.metadata(buffer)
                        let sharpProcess = sharp(buffer, {animated, limitInputPixels: false})
                        if (maxUpscaledDimension && (meta.width! > Number(maxUpscaledDimension) || meta.height! > Number(maxUpscaledDimension))) {
                            sharpProcess = sharpProcess.resize(Number(maxUpscaledDimension), Number(maxUpscaledDimension), {fit: "inside"})
                        }
                        let newFile = file
                        let newFilename = post.images[i].upscaledFilename || post.images[i].filename
                        if (format === "jpg") {
                            newFile = path.join(dirname, `${basename}.jpg`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".jpg"
                            sharpProcess = sharpProcess.jpeg({optimiseScans: true, trellisQuantisation: true, quality: Number(quality)})
                        } else if (format === "png") {
                            newFile = path.join(dirname, `${basename}.png`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".png"
                            sharpProcess = sharpProcess.png({quality: Number(quality)})
                        } else if (format === "gif") {
                            newFile = path.join(dirname, `${basename}.gif`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".gif"
                            sharpProcess = sharpProcess.gif()
                        } else if (format === "webp") {
                            newFile = path.join(dirname, `${basename}.webp`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".webp"
                            sharpProcess = sharpProcess.webp({quality: Number(quality)})
                        } else if (format === "avif") {
                            newFile = path.join(dirname, `${basename}.avif`)
                            newFilename = path.basename(newFilename, path.extname(newFilename)) + ".avif"
                            sharpProcess = sharpProcess.avif({quality: Number(quality)})
                        }
                        const newBuffer = await sharpProcess.toBuffer()
                        const {width, height} = await serverFunctions.util.metadata(newBuffer)
                        const updateHashes = post.images[i].type !== "animation" && !post.images[i].filename
                        const hash = updateHashes ? await serverFunctions.util.pHash(newBuffer) : null
                        const pixelHash = updateHashes ? await serverFunctions.util.pixelHash(newBuffer) : null
                        await serverFunctions.files.uploadUnverifiedFile(newFile, newBuffer)
                        const {imageID} = post.images[i]
                        await sql.transaction(async () => {
                            await sql.post.updateUnverifiedImage(imageID, "upscaledFilename", newFilename)
                            await sql.post.updateUnverifiedImage(imageID, "upscaledWidth", width)
                            await sql.post.updateUnverifiedImage(imageID, "upscaledHeight", height)
                            await sql.post.updateUnverifiedImage(imageID, "upscaledSize", newBuffer.length)
                            if (hash !== null && hash !== undefined) await sql.post.updateUnverifiedImage(imageID, "hash", hash)
                            if (pixelHash !== null && pixelHash !== undefined) await sql.post.updateUnverifiedImage(imageID, "pixelHash", pixelHash)
                        })
                        if (newFile !== file) await serverFunctions.files.deleteUnverifiedFile(file)
                    }
                }
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/upscale", csrfProtection, postLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {postID, upscaler, scaleFactor, compressJPG} = req.body as PostUpscaleParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            let post = await sql.post.unverifiedPost(postID)
            if (!post) return void res.status(400).send("Invalid postID")

            if (post.type === "video" || post.type === "audio" || post.type === "model" || post.type === "live2d") return void res.status(400).send("Bad request")

            for (let i = 0; i < post.images.length; i++) {
                const file = functions.link.getImagePath(post.images[i].type, post.postID, post.images[i].order, post.images[i].filename)
                const newFile = functions.link.getUpscaledImagePath(post.images[i].type, post.postID, post.images[i].order, post.images[i].upscaledFilename || post.images[i].filename)
                const buffer = await serverFunctions.files.getUnverifiedFile(file, false)
                const basename = path.basename(file)

                if (buffer.byteLength) {
                    const tempDir = path.join(__dirname, "assets/temp")
                    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, {recursive: true})
                    const tempDest = path.join(tempDir, basename)
                    fs.writeFileSync(tempDest, new Uint8Array(buffer))
                    let isAnimatedWebp = false
                    let isAnimatedPng = false
                    if (functions.file.isWebP(basename)) isAnimatedWebp = functions.file.isAnimatedWebp(new Uint8Array(buffer).buffer)
                    if (functions.file.isPNG(basename)) isAnimatedPng = functions.file.isAnimatedPng(new Uint8Array(buffer).buffer)

                    if (post.type === "image" || post.type === "comic") {
                        await waifu2x.upscaleImage(tempDest, tempDest, {rename: "", upscaler, scale: Number(scaleFactor)})
                    } else if (functions.file.isGIF(basename)) {
                        await waifu2x.upscaleGIF(tempDest, tempDest, {rename: "", upscaler, scale: Number(scaleFactor)})
                    } else if (isAnimatedWebp) {
                        await waifu2x.upscaleAnimatedWebp(tempDest, tempDest, {rename: "", upscaler, scale: Number(scaleFactor)})
                    }
                    let newBuffer = fs.readFileSync(tempDest) as Buffer
                    if (compressJPG) {
                        if (functions.file.isGIF(basename) || isAnimatedWebp || isAnimatedPng) {
                            newBuffer = await sharp(newBuffer, {animated: true, limitInputPixels: false}).webp({quality: 90}).toBuffer()
                        } else {
                            newBuffer = await sharp(newBuffer, {limitInputPixels: false}).jpeg({optimiseScans: true, trellisQuantisation: true, quality: 95}).toBuffer()
                        }
                    }
                    const ext = compressJPG ? (functions.file.isGIF(basename) || isAnimatedWebp || isAnimatedPng ? ".webp" : ".jpg") : path.extname(file)
                    const filename = post.images[i].upscaledFilename || post.images[i].filename
                    const outputFile = path.join(path.dirname(newFile), path.parse(newFile).name + ext)
                    const newFilename = path.parse(filename).name + ext
                    const {width, height} = await serverFunctions.util.metadata(newBuffer)
                    const updateHashes = post.images[i].type !== "animation" && !post.images[i].filename
                    const hash = updateHashes ? await serverFunctions.util.pHash(newBuffer) : null
                    const pixelHash = updateHashes ? await serverFunctions.util.pixelHash(newBuffer) : null
                    await serverFunctions.files.uploadUnverifiedFile(outputFile, newBuffer)
                    const {imageID} = post.images[i]
                    await sql.transaction(async () => {
                        await sql.post.updateUnverifiedImage(imageID, "upscaledFilename", newFilename)
                        await sql.post.updateUnverifiedImage(imageID, "upscaledWidth", width)
                        await sql.post.updateUnverifiedImage(imageID, "upscaledHeight", height)
                        await sql.post.updateUnverifiedImage(imageID, "upscaledSize", newBuffer.length)
                        if (hash !== null && hash !== undefined) await sql.post.updateUnverifiedImage(imageID, "hash", hash)
                        if (pixelHash !== null && pixelHash !== undefined) await sql.post.updateUnverifiedImage(imageID, "pixelHash", pixelHash)
                        await sql.post.updateUnverifiedPost(post.postID, "hasUpscaled", true)
                    })
                    if (outputFile !== newFile) await serverFunctions.files.deleteUnverifiedFile(newFile)
                    fs.unlinkSync(tempDest)
                }
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/redirects", postLimiter, async (req: Request, res: Response) => {
        try {
            let {postID} = req.query as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            let result = await sql.report.redirects(postID)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/post/metadata", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, order} = req.body as {postID: string, order: number}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Bad postID")
            const image = post.images[(order || 1) - 1]
            let filename = req.session.upscaledImages ? image.upscaledFilename || image.filename : image.filename
            const key = functions.link.getImagePath(image.type, image.postID, image.order, filename)
            let upscaled = req.session.upscaledImages as boolean
            let buffer = await serverFunctions.files.getFile(key, upscaled, post.rating === functions.r18(), image.pixelHash)
            if (!buffer.byteLength) buffer = await serverFunctions.files.getFile(key, false, post.rating === functions.r18(), image.pixelHash)
            const mediainfo = await mediaInfoFactory()
            const readChunk = async (chunkSize: number, offset: number) => {
                return new Uint8Array(buffer.subarray(offset, offset + chunkSize))
            }
            let result = {} as any
            if (image.type === "image" || image.type === "comic" || image.type === "animation") {
                const rawInfo = await mediainfo.analyzeData(buffer.byteLength, readChunk)
                let info = rawInfo.media?.track.find((track) => track["@type"] === "Image")
                if (!info) info = rawInfo.media?.track.find((track) => track["@type"] === "Video") as any
                let metadata = await serverFunctions.util.metadata(buffer)
                let format = path.extname(filename).replace(".", "")
                let subsampling = info?.ChromaSubsampling ? `${info?.ColorSpace} ${info?.ChromaSubsampling}` : metadata.chromaSubsampling
                result = {
                    format,
                    width: metadata.width,
                    height: metadata.height,
                    size: metadata.size,
                    colorSpace: metadata.space,
                    colorChannels: metadata.channels,
                    progressive: metadata.isProgressive,
                    alpha: metadata.hasAlpha,
                    dpi: metadata.density,
                    // @ts-expect-error
                    bitdepth: info?.BitDepth || metadata.paletteBitDepth,
                    chromaSubsampling: subsampling,
                    frames: metadata.pages,
                    duration: metadata.delay?.reduce((sum, delay) => sum + delay / 1000, 0)
                }
            } else if (image.type === "audio") {
                const rawInfo = await mediainfo.analyzeData(buffer.byteLength, readChunk)
                const info = rawInfo.media?.track.find((track) => track["@type"] === "Audio")
                let format = path.extname(filename).replace(".", "")
                result = {
                    format,
                    duration: info?.Duration,
                    bitrate: info?.BitRate,
                    audioChannels: info?.Channels,
                    sampleRate: info?.SamplingRate,
                    size: buffer.byteLength
                }
            } else if (image.type === "video") {
                const rawInfo = await mediainfo.analyzeData(buffer.byteLength, readChunk)
                const info = rawInfo.media?.track.find((track) => track["@type"] === "Video")
                let format = path.extname(filename).replace(".", "")
                let subsampling = info?.ChromaSubsampling ? `${info?.ColorSpace} ${info?.ChromaSubsampling}` : undefined
                result = {
                    format,
                    width: info?.Width,
                    height: info?.Height,
                    duration: info?.Duration,
                    framerate: info?.FrameRate,
                    bitrate: info?.BitRate,
                    bitdepth: info?.BitDepth,
                    chromaSubsampling: subsampling,
                    encoder: info?.Encoded_Library_Name,
                    scanType: info?.ScanType,
                    colorMatrix: info?.matrix_coefficients,
                    size: buffer.byteLength
                }
            } else {
                let format = path.extname(filename).replace(".", "")
                if (image.type === "live2d") format = "live2d"
                let width = req.session.upscaledImages ? image.upscaledWidth || image.width : image.width
                let height = req.session.upscaledImages ? image.upscaledHeight || image.height : image.height
                let size = req.session.upscaledImages ? image.upscaledSize || image.size : image.size
                result = {
                    format,
                    width,
                    height,
                    size
                }
            }
            res.status(200).send(result)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/thumbnail", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, thumbnails, unverified} = req.body as {postID: string, thumbnails: ThumbnailUpdate[], unverified?: boolean}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            let post = unverified ? await sql.post.unverifiedPost(postID) : await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            let r18 = functions.post.isR18(post.rating)

            for (const thumb of thumbnails) {
                const image = post.images.find((image) => image.order === thumb.order)
                if (!image) continue
                let buffer = functions.byte.base64ToBuffer(thumb.thumbnail)
                const {thumbBuffer, thumbnailExt} = await serverFunctions.util.processThumbnail(buffer, thumb.thumbnailExt)
                let baseFile = path.basename(image.filename, path.extname(image.filename))
                const thumbnailFilename = `${postID}-${thumb.order}-${baseFile}.${thumbnailExt}`
                let thumbPath = functions.link.getThumbnailImagePath(image.type, thumbnailFilename)
                if (unverified) {
                    if (image.thumbnail) {
                        const oldThumbnail = functions.link.getThumbnailImagePath(image.type, image.thumbnail)
                        await serverFunctions.files.deleteUnverifiedFile(oldThumbnail)
                    }
                    await serverFunctions.files.uploadUnverifiedFile(thumbPath, thumbBuffer)
                    await sql.post.updateUnverifiedImage(image.imageID, "thumbnail", thumbnailFilename)
                } else {
                    if (image.thumbnail) {
                        const oldThumbnail = functions.link.getThumbnailImagePath(image.type, image.thumbnail)
                        await serverFunctions.files.deleteFile(oldThumbnail, r18)
                    }
                    await serverFunctions.files.uploadFile(thumbPath, thumbBuffer, r18)
                    await sql.post.updateImage(image.imageID, "thumbnail", thumbnailFilename)
                }
            }

            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/thumbnail/regenerate", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {postID} = req.body as {postID: string}
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            let post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            let r18 = functions.post.isR18(post.rating)

            for (const image of post.images) {
                // Only support regeneration on images
                if (image.type !== "image" && image.type !== "comic") continue

                const imagePath = functions.link.getImagePath(image.type, image.postID, image.order, image.filename)
                const buffer = await serverFunctions.files.getFile(imagePath, false, r18, image.pixelHash)
                let ext = path.extname(image.filename).replace(".", "")

                const {thumbBuffer, thumbnailExt} = await serverFunctions.util.processThumbnail(buffer, ext)
                let baseFile = path.basename(image.filename, path.extname(image.filename))
                const thumbnailFilename = `${postID}-${image.order}-${baseFile}.${thumbnailExt}`
                let thumbPath = functions.link.getThumbnailImagePath(image.type, thumbnailFilename)
                if (image.thumbnail) {
                    const oldThumbnail = functions.link.getThumbnailImagePath(image.type, image.thumbnail)
                    await serverFunctions.files.deleteFile(oldThumbnail, r18)
                }
                await serverFunctions.files.uploadFile(thumbPath, thumbBuffer, r18)
                await sql.post.updateImage(image.imageID, "thumbnail", thumbnailFilename)
            }

            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/post/sourcefile", postLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            const filekey = req.query.filekey as string
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")

            const r18 = functions.post.isR18(post.rating)
            if (!req.session.username && post.rating !== functions.r13()) return void res.status(403).end()
            if (r18 && !req.session.showR18) return void res.status(404).end()
            if ((post.hidden || post.deleted) && !permissions.isMod(req.session)) return void res.status(404).end()
            if (post.private) {
                const categories = await serverFunctions.tags.tagCategories(post.tags)
                if (!permissions.canPrivate(req.session, post, categories.artists)) return void res.status(403).end()
            }

            const attachment = post.attachments?.find((item) => item.filekey === filekey)
            if (!attachment) return void res.status(404).end()

            const key = functions.link.getSourceFilePath(attachment.filekey)
            const buffer = await serverFunctions.files.getFile(key, false, r18)
            if (!buffer.length) return void res.status(404).end()
            res.set("Cache-Control", "private, no-store")
            res.attachment(attachment.name).type("application/octet-stream").send(buffer)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    const sourceUpload = multer({
        defParamCharset: "utf8",
        limits: {
            fileSize: 200 * 1024 * 1024 + 1,
            fieldSize: 32
        }
    })

    app.post("/api/post/sourcefile", csrfProtection, modLimiter, (req: Request, res: Response, next: NextFunction) => {
        if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
        if (req.session.banned) return void res.status(403).send("You are banned")
        next()
    }, sourceUpload.single("file"), async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const postID = req.body?.postID as string
            let post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            const r18 = functions.post.isR18(post.rating)
            if (!req.file?.size) return void res.status(400).end()

            const {originalname: name, size, buffer} = req.file
            const ext = path.extname(name).toLowerCase()
            const filekey = `${postID}${ext}`
            const attachment = {filekey, name, size}
            const previous = post.attachments?.[0]
            await serverFunctions.files.uploadFile(functions.link.getSourceFilePath(filekey), buffer, r18)
            await sql.post.addSourceFile(postID, attachment)
            if (previous && previous.filekey !== filekey) {
                await serverFunctions.files.deleteFile(functions.link.getSourceFilePath(previous.filekey), r18)
            }
            return void res.status(200).json(attachment)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/post/sourcefile", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const postID = req.query.postID as string
            const filekey = req.query.filekey as string
            let post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            const r18 = functions.post.isR18(post.rating)

            const attachment = post.attachments?.find((item) => item.filekey === filekey)
            if (!attachment) return void res.status(400).send("Attachment not found")

            const key = functions.link.getSourceFilePath(attachment.filekey)
            await serverFunctions.files.deleteFile(key, r18)
            await sql.post.deleteSourceFile(postID, attachment.filekey)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/image/source", csrfProtection, postUpdateLimiter, async (req: Request, res: Response) => {
        try {
            let {imageID, altSource, directLink, unverified, reason} = req.body as {imageID: string, altSource: string, 
                directLink: string, unverified?: boolean, reason?: string}
            if (Number.isNaN(Number(imageID))) return void res.status(400).send("Invalid imageID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            let image = unverified ? await sql.post.unverifiedImage(imageID) : await sql.post.image(imageID)
            if (!image) return void res.status(400).send("Invalid imageID")

            if (unverified) {
                await sql.transaction(async () => {
                    await sql.post.updateUnverifiedImage(image.imageID, "directLink", directLink)
                    await sql.post.updateUnverifiedImage(image.imageID, "altSource", altSource)
                })
            } else {
                const post = await sql.post.post(image.postID)
                if (!post) return void res.status(400).end()

                const username = req.session.username
                await sql.transaction(async () => {
                    await sql.post.updateImage(image.imageID, "directLink", directLink)
                    await sql.post.updateImage(image.imageID, "altSource", altSource)

                    const updated = await sql.post.post(image.postID)
                    const changes = functions.compare.parsePostChanges(post, updated!)

                    const vanilla = structuredClone(post) as unknown as PostHistory & Omit<PostFull, "upscaledImages">
                    vanilla.date = vanilla.uploadDate
                    const categories = await serverFunctions.tags.tagCategories(vanilla.tags)
                    vanilla.artists = categories.artists.map((a) => a.tag)
                    vanilla.characters = categories.characters.map((c) => c.tag)
                    vanilla.series = categories.series.map((s) => s.tag)
                    vanilla.tags = categories.tags.map((t) => t.tag)
                    let vanillaImages = [] as string[]
                    let vanillaUpscaledImages = [] as string[]
                    for (let i = 0; i < vanilla.images.length; i++) {
                        vanillaImages.push(functions.link.getImagePath(vanilla.images[i].type, post.postID, vanilla.images[i].order, vanilla.images[i].filename))
                        vanillaUpscaledImages.push(functions.link.getUpscaledImagePath(vanilla.images[i].type, post.postID, vanilla.images[i].order, vanilla.images[i].upscaledFilename || vanilla.images[i].filename))
                    }
                    const snapshot = {images: vanillaImages, upscaledImages: vanillaUpscaledImages,
                        artists: vanilla.artists, characters: vanilla.characters, series: vanilla.series, tags: vanilla.tags,
                        addedTags: [], removedTags: [], tagGroups: JSON.stringify(vanilla.tagGroups),
                        addedTagGroups: [], removedTagGroups: [], imageChanged: false, reason}
                    if (!await sql.history.postHistory(post.postID, 0, 1).then((rows) => rows.length)) {
                        await sql.history.insertPostHistory({...snapshot, post: vanilla, username: vanilla.uploader, changes: null,
                            imageSources: JSON.stringify(functions.post.imageSourceMap(post)), imageLinks: JSON.stringify(functions.post.imageLinkMap(post))})
                    }
                    await sql.history.insertPostHistory({...snapshot, post: updated!, username, changes: JSON.stringify(changes),
                        imageSources: JSON.stringify(functions.post.imageSourceMap(updated!)), imageLinks: JSON.stringify(functions.post.imageLinkMap(updated!))})
                })
            }
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/update", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, column, value} = req.body as {postID: string, column: PostUpdateColumns, value: any}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
            
            let columns: {[key: string]: PostUpdateColumns} = {
                type: "type", rating: "rating", style: "style",
                parentID: "parentID", posted: "posted", title: "title",
                englishTitle: "englishTitle", artist: "artist", source: "source",
                commentary: "commentary", englishCommentary: "englishCommentary",
                bookmarks: "bookmarks", mirrors: "mirrors", buyLink: "buyLink",
                pixivTags: "pixivTags", hidden: "hidden", locked: "locked",
                private: "private", deleted: "deleted", deletionDate: "deletionDate",
                userProfile: "userProfile", drawingTools: "drawingTools", 
                sourceImageCount: "sourceImageCount", slug: "slug"
            }
            
            await sql.transaction(async () => {
                await sql.post.updatePost(postID, columns[column], value)

                if (column === "title" || column === "englishTitle") {
                    let title = column === "title" ? value : post.title
                    let englishTitle = column === "englishTitle" ? value : post.englishTitle
                    let newSlug = functions.post.postSlug(title, englishTitle)
                    if (post.slug && post.slug !== newSlug) {
                        await sql.post.updatePost(postID, "slug", newSlug)
                        await sql.report.insertRedirect(postID, post.slug)
                    }
                }
            })

            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/image/update", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {imageID, column, value} = req.body as {imageID: string, column: ImageUpdateColumns, value: any}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const image = await sql.post.image(imageID)
            if (!image) return void res.status(400).send("Invalid imageID")

            let columns: {[key: string]: ImageUpdateColumns} = {
                type: "type", order: "order", filename: "filename",
                upscaledFilename: "upscaledFilename", width: "width", 
                height: "height", upscaledWidth: "upscaledWidth",
                upscaledHeight: "upscaledHeight", size: "size",
                upscaledSize: "upscaledSize", duration: "duration",
                thumbnail: "thumbnail", hash: "hash", pixelHash: "pixelHash",
                directLink: "directLink", altSource: "altSource"
            }

            await sql.post.updateImage(imageID, columns[column], value)
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/addtags", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, tags, tagGroups} = req.body as {postID: string, tags?: string[], tagGroups?: MiniTagGroup[]}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
                
            await sql.transaction(async () => {
                if (tags !== undefined) {
                    let tagObjectMapping = await serverFunctions.tags.tagMap(true)
                    tags = await serverFunctions.tags.applyAliases(tags)
                    tags = await serverFunctions.tags.applyImplications(tags, tagObjectMapping)
                    await sql.tag.insertTagMap(postID, tags)
                }
                if (tagGroups !== undefined) {
                    await serverFunctions.upload.updateTagGroups(postID,
                    {oldTagGroups: post.tagGroups, newTagGroups: tagGroups})
                }
            })

            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/post/removetags", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, tags, tagGroups} = req.body as {postID: string, tags?: string[], tagGroups?: MiniTagGroup[]}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid postID")
    
            await sql.transaction(async () => {
                if (tags !== undefined) {
                    tags = await serverFunctions.tags.applyAliases(tags)
                    await sql.tag.deleteTagMap(postID, tags)
                }
                if (tagGroups !== undefined) {
                    await serverFunctions.upload.updateTagGroups(postID,
                    {oldTagGroups: post.tagGroups, newTagGroups: tagGroups})
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })
}

export default PostRoutes
