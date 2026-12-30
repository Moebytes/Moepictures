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
import {Group, GroupHistory, GroupPosts, GroupParams, GroupEditParams, GroupPostDeleteParams,
GroupReorderParams, GroupRemapParams, GroupRemapRequestParams, GroupRequestParams, GroupRequestFulfillParams, GroupDeleteRequestParams,
GroupPostDeleteRequestParams, GroupDeleteRequestFulfillParams, GroupPostDeleteRequestFulfillParams,
GroupEditRequestParams, GroupEditRequestFulfillParams, GroupHistoryParams, PostFull,
GroupUpdateColumns} from "../types/Types"

const groupLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 300,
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

export const addToGroup = async (postIDs: string[], name: string, username: string, date: string, remap = false) => {
    await sql.transaction(async () => {
        const slug = functions.post.generateSlug(name.trim())

        const posts = await sql.search.posts(postIDs.filter(Boolean))
        if (!posts.length) return

        let group = await sql.group.group(slug)
        let groupID = group?.groupID
        if (!groupID) {
            groupID = await sql.group.insertGroup(username, name.trim(), slug, posts[0].rating)
            if (!groupID) {
                // it's an orphan group with no posts, so group.group() failed
                const groups = await sql.group.postlessGroups([name.trim()])
                group = groups.find((g) => g.name === name.trim()) as any
                if (!group) throw new Error("Group not found")
                groupID = group.groupID
                group.posts = [{order: 1, ...posts[0]}]
            }
        }

        if (name.trim().toLowerCase().startsWith("pixiv")) {
            const pixivID = name.match(/\d+/)?.[0]
            if (pixivID && groupID) {
                let desc = `https://www.pixiv.net/artworks/${pixivID}`
                await sql.group.updateGroup(groupID, "description", desc)
            }
        }

        if (name.trim().toLowerCase().startsWith("twitter")) {
            const twitterID = name.match(/\d{10,}/)?.[0]
            if (twitterID && groupID) {
                let desc = `https://twitter.com/i/status/${twitterID}`
                await sql.group.updateGroup(groupID, "description", desc)
            }
        }

        let existingPosts = group?.posts ?? []
        let maxOrder = Math.max(0, ...existingPosts.map((post) => post.order))
        let toAdd = remap ? posts.filter((p) => !existingPosts.some((e) => p.postID === e.postID)) : posts
        let newRating = functions.reduceHighestRating([...existingPosts, ...toAdd])
        await sql.group.updateGroup(groupID, "rating", newRating)

        const toInsert = toAdd.map((post, i) => ({postID: post.postID, order: maxOrder + i + 1}))
        await sql.group.bulkInsertGroupMappings(groupID, toInsert)
        await sql.group.updateGroup(groupID, "updater", username)
        await sql.group.updateGroup(groupID, "updatedDate", date)

        const oldPostIDs = existingPosts.map((p) => p.postID)
        const newPostIDs = [...existingPosts, ...toAdd].map((p) => p.postID)
        const addedPosts = newPostIDs.filter((id) => !oldPostIDs.includes(id))
        const removedPosts = oldPostIDs.filter((id) => !newPostIDs.includes(id))
        let existingOrders = existingPosts.map((p) => ({postID: p.postID, order: p.order}))
        let newPosts = [...existingOrders, ...toInsert]

        const groupHistory = await sql.history.groupHistory(groupID)
        const updated = await sql.group.group(slug) as GroupPosts
        const changes = functions.compare.parseGroupChanges(group, updated)

        if (!groupHistory.length) {
            let vanilla = (group ?? {}) as unknown as GroupHistory
            let vanillaUsername = group?.creator ?? username
            vanilla.date = group?.createDate ?? date
            let vanillaPosts = vanilla.posts?.map((post) => ({postID: post.postID, order: post.order})) ?? []
            await sql.history.insertGroupHistory({username: vanillaUsername, groupID: vanilla.groupID, slug: vanilla.slug, name: vanilla.name, date: vanilla.date,
            rating: vanilla.rating, description: vanilla.description, posts: JSON.stringify(vanillaPosts), orderChanged: false, addedPosts: [], removedPosts: [], changes})
            await sql.history.insertGroupHistory({username, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
            description: updated.description, posts: JSON.stringify(newPosts), orderChanged: true, addedPosts, removedPosts, changes})
        } else {
            await sql.history.insertGroupHistory({username, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
            description: updated.description, posts: JSON.stringify(newPosts), orderChanged: true, addedPosts, removedPosts, changes})
        }
    })
}

const GroupRoutes = (app: Express) => {
    app.post("/api/group", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            let {postIDs, name, username, date, remap} = req.body as GroupParams
            if (!name) return void res.status(400).send("Invalid name")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")

            let targetUser = req.session.username
            if (username && permissions.isMod(req.session)) targetUser = username
            if (!date) date = new Date().toISOString()
            await addToGroup(postIDs, name, targetUser, date, remap)

            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.put("/api/group/edit", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            let {slug, name, description, username, date, silent, reason} = req.body as GroupEditParams
            if (!name) return void res.status(400).send("Invalid name")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!permissions.isContributor(req.session)) return void res.status(403).send("Unauthorized")
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")
            const newSlug = functions.post.generateSlug(name)
            let targetUser = req.session.username
            if (username && permissions.isMod(req.session)) targetUser = username
            if (group.name === name && group.slug === newSlug 
            && group.description === description) return void res.status(200).send("Success")
            await sql.transaction(async () => {
                await sql.group.updateGroupName(group.groupID, targetUser, name, newSlug, description)

                if (permissions.isMod(req.session)) {
                    if (silent) return
                }

                const updated = await sql.group.group(newSlug) as GroupPosts
                const changes = functions.compare.parseGroupChanges(group, updated)
                const groupHistory = await sql.history.groupHistory(group.groupID)
                let posts = group.posts.map((post) => ({postID: post.postID, order: post.order}))
                if (!date) date = new Date().toISOString()
                if (!groupHistory.length) {
                    let vanilla = group as unknown as GroupHistory
                    let vanillaUsername = group.creator ?? targetUser
                    vanilla.date = group.createDate
                    await sql.history.insertGroupHistory({username: vanillaUsername, groupID: vanilla.groupID, slug: vanilla.slug, name: vanilla.name, date: vanilla.date,
                    rating: vanilla.rating, description: vanilla.description, posts: JSON.stringify(posts), orderChanged: false, addedPosts: [], removedPosts: [], changes})
                    await sql.history.insertGroupHistory({username: targetUser, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                    description: updated.description, posts: JSON.stringify(posts), orderChanged: false, addedPosts: [], removedPosts: [], changes, reason})
                } else {
                    await sql.history.insertGroupHistory({username: targetUser, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                    description: updated.description, posts: JSON.stringify(posts), orderChanged: false, addedPosts: [], removedPosts: [], changes, reason})
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.delete("/api/group/delete", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const slug = req.query.slug as string
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).send("Unauthorized")
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")
            await sql.group.deleteGroup(group.groupID)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/group", groupLimiter, async (req: Request, res: Response) => {
        try {
            const name = req.query.name as string
            if (!name) return void res.status(400).send("Invalid name")
            const slug = functions.post.generateSlug(name)
            const group = await sql.group.group(slug) as GroupPosts
            if (!group) return void res.status(400).send("Invalid group")
            group.posts = group.posts.map(serverFunctions.files.appendImageLinks)
            group.posts = group.posts.filter((p) => !p.deleted)
            if (!permissions.isMod(req.session)) {
                group.posts = group.posts.filter((p) => !p.hidden)
            }
            if (!req.session.showR18) {
                if (functions.post.isR18(group.rating)) return void res.status(403).end()
            }
            for (let i = group.posts.length - 1; i >= 0; i--) {
                const post = group.posts[i]
                if (post.private) {
                    const tags = await sql.post.postTags(post.postID)
                    const categories = await serverFunctions.tags.tagCategories(tags.map((tag) => tag.tag))
                    if (!permissions.canPrivate(req.session, post, categories.artists)) group.posts.splice(i, 1)
                }
            }
            serverFunctions.sendEncrypted(group, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/groups", groupLimiter, async (req: Request, res: Response) => {
        try {
            const postID = req.query.postID as string
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            const groups = await sql.group.postGroups(postID)
            let newGroups = [] as GroupPosts[]
            for (let i = 0; i < groups.length; i++) {
                const group = groups[i]
                group.posts = group.posts.map(serverFunctions.files.appendImageLinks)
                group.posts = group.posts.filter((p) => !p.deleted)
                if (!permissions.isMod(req.session)) {
                    group.posts = group.posts.filter((p) => !p.hidden)
                }
                if (!req.session.showR18) {
                    if (functions.post.isR18(group.rating)) continue
                }
                for (let i = group.posts.length - 1; i >= 0; i--) {
                    const post = group.posts[i]
                    if (post.private) {
                        const tags = await sql.post.postTags(post.postID)
                        const categories = await serverFunctions.tags.tagCategories(tags.map((tag) => tag.tag))
                        if (!permissions.canPrivate(req.session, post, categories.artists)) group.posts.splice(i, 1)
                    }
                }
                newGroups.push(group)
            }
            serverFunctions.sendEncrypted(newGroups, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/groups/list", groupLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let slugs = req.query.slugs as string[]
            if (typeof slugs === "string") slugs = [slugs]
            if (!slugs) slugs = []
            let result = await sql.group.groups(slugs.filter(Boolean))
            let newGroups = [] as GroupPosts[]
            for (let i = 0; i < result.length; i++) {
                const group = result[i]
                if (!req.session.showR18) {
                    if (functions.post.isR18(group.rating)) continue
                }
                newGroups.push(group)
            }
            serverFunctions.sendEncrypted(newGroups, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.delete("/api/group/post/delete", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            let {postID, name, username, date} = req.query as unknown as GroupPostDeleteParams
            if (Number.isNaN(Number(postID))) return void res.status(400).send("Invalid postID")
            if (!name) return void res.status(400).send("Invalid name")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!permissions.isContributor(req.session)) return void res.status(403).send("Unauthorized")
            const post = await sql.post.post(postID)
            if (!post) return void res.status(400).send("Invalid post")
            const slug = functions.post.generateSlug(name)
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")
            let filteredPosts = group.posts.filter((p) => p.postID !== post.postID)
            let rating = functions.reduceHighestRating(filteredPosts)
            const sessionUsername = req.session.username
            await sql.transaction(async () => {
                await sql.group.updateGroup(group.groupID, "rating", rating)
                await sql.group.deleteGroupPost(group.groupID, postID)
                if (group.posts.length === 1) {
                    await sql.group.deleteGroup(group.groupID)
                } else {
                    let targetUser = sessionUsername
                    if (username && permissions.isMod(req.session)) targetUser = username

                    const groupHistory = await sql.history.groupHistory(group.groupID)
                    const updated = await sql.group.group(slug) as GroupPosts
                    const changes = functions.compare.parseGroupChanges(group, updated)
                    let posts = updated.posts.map((post) => ({postID: post.postID, order: post.order}))
                    if (!date) date = new Date().toISOString()
                    if (!groupHistory.length) {
                        let vanilla = group as unknown as GroupHistory
                        let vanillaUsername = group.creator ?? targetUser
                        vanilla.date = group.createDate
                        let vanillaPosts = vanilla.posts.map((post) => ({postID: post.postID, order: post.order}))
                        await sql.history.insertGroupHistory({username: vanillaUsername, groupID: vanilla.groupID, slug: vanilla.slug, name: vanilla.name, date: vanilla.date,
                        rating: vanilla.rating, description: vanilla.description, posts: JSON.stringify(vanillaPosts), orderChanged: false, addedPosts: [], removedPosts: [], changes})
                        await sql.history.insertGroupHistory({username: targetUser, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                        description: updated.description, posts: JSON.stringify(posts), orderChanged: false, addedPosts: [], removedPosts: [postID], changes})
                    } else {
                        await sql.history.insertGroupHistory({username: targetUser, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                        description: updated.description, posts: JSON.stringify(posts), orderChanged: false, addedPosts: [], removedPosts: [postID], changes})
                    }
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.put("/api/group/reorder", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {slug, posts, silent} = req.body as GroupReorderParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")
            if (!Array.isArray(posts) || !posts.length) return void res.status(400).send("Invalid posts")
            if (new Set(posts.map((post) => String(post.postID))).size !== posts.length) return void res.status(400).send("Duplicate posts")
            for (let i = 0; i < posts.length; i++) {
                if (Number(posts[i].order) !== i + 1) return void res.status(400).send("Bad post orders")
            }
            const targetPosts = await sql.search.posts(posts.map((post) => post.postID))
            if (targetPosts.length !== posts.length) return void res.status(400).send("Invalid posts")
            let added = [] as typeof posts
            let removed = [] as typeof group.posts
            let changed = [] as typeof posts
            for (let i = 0; i < posts.length; i++) {
                let newPost = posts[i]
                let oldPost = group.posts.find((p) => String(p.postID) === String(newPost.postID))
                if (!oldPost) {
                    added.push(newPost)
                } else {
                    if (Number(oldPost.order) !== Number(newPost.order)) {
                        changed.push(newPost)
                    }
                }
            }
            for (let i = 0; i < group.posts.length; i++) {
                let oldPost = group.posts[i]
                let newPost = posts.find((p) => String(p.postID) === String(oldPost.postID))
                if (!newPost) {
                    removed.push(oldPost)
                }
            }
            let toRemove = [...removed, ...changed]
            let toAdd = [...added, ...changed]
            let addedPosts = added.map((p) => p.postID)
            let removedPosts = removed.map((p) => p.postID)
            if (![...toRemove, ...toAdd].length) return void res.status(200).send("Success")
            const username = req.session.username
            await sql.transaction(async () => {
                await sql.group.bulkDeleteGroupMappings(group.groupID, toRemove)
                await sql.group.bulkInsertGroupMappings(group.groupID, toAdd)
                await sql.group.updateGroup(group.groupID, "rating", functions.reduceHighestRating(targetPosts))
                await sql.group.updateGroup(group.groupID, "updater", username)
                await sql.group.updateGroup(group.groupID, "updatedDate", new Date().toISOString())

                if (permissions.isMod(req.session)) {
                    if (silent) return
                }

                const groupHistory = await sql.history.groupHistory(group.groupID)
                const updated = await sql.group.group(slug) as GroupPosts
                const changes = functions.compare.parseGroupChanges(group, updated)
                const date = new Date().toISOString()
                if (!groupHistory.length) {
                    let vanilla = group as unknown as GroupHistory
                    let vanillaUsername = group.creator ?? username
                    vanilla.date = group.createDate
                    let vanillaPosts = vanilla.posts.map((post) => ({postID: post.postID, order: post.order}))
                    await sql.history.insertGroupHistory({username: vanillaUsername, groupID: vanilla.groupID, slug: vanilla.slug, name: vanilla.name, date: vanilla.date,
                    rating: vanilla.rating, description: vanilla.description, posts: JSON.stringify(vanillaPosts), orderChanged: false, addedPosts: [], removedPosts: [], changes})
                    await sql.history.insertGroupHistory({username, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                    description: updated.description, posts: JSON.stringify(posts), orderChanged: true, addedPosts, removedPosts, changes})
                } else {
                    await sql.history.insertGroupHistory({username, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                    description: updated.description, posts: JSON.stringify(posts), orderChanged: true, addedPosts, removedPosts, changes})
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.put("/api/group/remap", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {slug, postIDs, silent} = req.body as GroupRemapParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            if (!permissions.isContributor(req.session)) return void res.status(403).send("Unauthorized")
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")

            const posts = await sql.search.posts(postIDs)
            let newRating = functions.reduceHighestRating(posts)
            const username = req.session.username
            await sql.transaction(async () => {
                await sql.group.updateGroup(group.groupID, "rating", newRating)

                const newPosts = posts.map((post, i) => ({postID: post.postID, order: i + 1}))
                await sql.group.bulkDeleteGroupMappings(group.groupID, group.posts)
                await sql.group.bulkInsertGroupMappings(group.groupID, newPosts)
                await sql.group.updateGroup(group.groupID, "updater", username)
                await sql.group.updateGroup(group.groupID, "updatedDate", new Date().toISOString())

                if (permissions.isMod(req.session)) {
                    if (silent) return
                }

                const oldPostIDs = group.posts.map((p) => p.postID)
                const newPostIDs = newPosts.map((p) => p.postID)
                const addedPosts = newPostIDs.filter((id) => !oldPostIDs.includes(id))
                const removedPosts = oldPostIDs.filter((id) => !newPostIDs.includes(id))

                const groupHistory = await sql.history.groupHistory(group.groupID)
                const updated = await sql.group.group(slug) as GroupPosts
                const changes = functions.compare.parseGroupChanges(group, updated)
                const date = new Date().toISOString()

                if (!groupHistory.length) {
                    let vanilla = group as unknown as GroupHistory
                    let vanillaUsername = group.creator ?? username
                    vanilla.date = group.createDate
                    let vanillaPosts = vanilla.posts.map((post) => ({postID: post.postID, order: post.order}))
                    await sql.history.insertGroupHistory({username: vanillaUsername, groupID: vanilla.groupID, slug: vanilla.slug, name: vanilla.name, date: vanilla.date,
                    rating: vanilla.rating, description: vanilla.description, posts: JSON.stringify(vanillaPosts), orderChanged: false, addedPosts: [], removedPosts: [], changes})
                    await sql.history.insertGroupHistory({username, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                    description: updated.description, posts: JSON.stringify(newPosts), orderChanged: true, addedPosts, removedPosts, changes})
                } else {
                    await sql.history.insertGroupHistory({username, groupID: updated.groupID, slug: updated.slug, name: updated.name, date, rating: updated.rating,
                    description: updated.description, posts: JSON.stringify(newPosts), orderChanged: true, addedPosts, removedPosts, changes})
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/request", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {postIDs, name, reason} = req.body as GroupRequestParams
            if (!name) return void res.status(400).send("Invalid name")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            
            const posts = await sql.search.posts(postIDs)
            if (!posts.length) return void res.status(400).send("Invalid postIDs")

            const slug = functions.post.generateSlug(name)
            await sql.request.insertGroupRequest(req.session.username, slug, name, postIDs, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/group/request/list", groupLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.groupRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/request/fulfill", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {username, slug, requestID, accepted} = req.body as GroupRequestFulfillParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                await sql.request.deleteGroupRequest(username, requestID)
                if (accepted) {
                    let message = `Group request on ${functions.config.getDomain()}/group/${slug} has been approved. Thanks for the contribution!`
                    await serverFunctions.systemMessage(username, "Notice: Group request has been approved", message)
                } else {
                    let message = `Group request on ${functions.config.getDomain()}/group/${slug} has been rejected. Sorry!`
                    // await serverFunctions.systemMessage(username, "Notice: Group request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/delete/request", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {slug, reason} = req.body as GroupDeleteRequestParams
            if (!slug) return void res.status(400).send("Invalid slug")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")
            await sql.request.insertGroupDeleteRequest(req.session.username, slug, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/post/delete/request", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {removalItems, reason} = req.body as GroupPostDeleteRequestParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            for (const item of removalItems) {
                const group = await sql.group.group(item.slug)
                if (!group) return void res.status(400).send("Invalid group")
            }
            for (const item of removalItems) {
                await sql.request.insertGroupPostDeleteRequest(req.session.username, item.slug, item.postID, reason)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/group/delete/request/list", groupLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.groupDeleteRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/delete/request/fulfill", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {username, slug, accepted} = req.body as GroupDeleteRequestFulfillParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                await sql.request.deleteGroupDeleteRequest(username, slug)
                if (accepted) {
                    let message = `Group deletion request on ${functions.config.getDomain()}/group/${slug} has been approved. Thanks!`
                    await serverFunctions.systemMessage(username, "Notice: Group deletion request has been approved", message)
                } else {
                    let message = `Group deletion request on ${functions.config.getDomain()}/group/${slug} has been rejected. This group can stay up. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Group deletion request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/post/delete/request/fulfill", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {username, slug, postID, accepted} = req.body as GroupPostDeleteRequestFulfillParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                await sql.request.deleteGroupPostDeleteRequest(username, slug, postID)
                if (accepted) {
                    let message = `Group post deletion request on ${functions.config.getDomain()}/group/${slug} has been approved. Thanks!`
                    await serverFunctions.systemMessage(username, "Notice: Group post deletion request has been approved", message)
                } else {
                    let message = `Group post deletion request on ${functions.config.getDomain()}/group/${slug} has been rejected. This post can remain up. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Group post deletion request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/edit/request", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {slug, name, description, reason} = req.body as GroupEditRequestParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.banned) return void res.status(403).send("You are banned")
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid group")
            const changes = functions.compare.parseGroupChanges(group, {name, description, posts: group.posts} as GroupPosts)
            await sql.request.insertGroupEditRequest(req.session.username, slug, name, description, [], [], false, changes, reason)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/group/edit/request/list", groupLimiter, async (req: Request, res: Response) => {
        try {
            let {offset} = req.query as unknown as {offset: number}
            if (!offset) offset = 0
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            const result = await sql.request.groupEditRequests(Number(offset))
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/group/edit/request/fulfill", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {username, slug, accepted} = req.body as GroupEditRequestFulfillParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!username) return void res.status(400).send("Bad username")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            await sql.transaction(async () => {
                await sql.request.deleteGroupEditRequest(username, slug)
                if (accepted) {
                    let message = `Group edit request on ${functions.config.getDomain()}/group/${slug} has been approved. Thanks for the contribution!`
                    await serverFunctions.systemMessage(username, "Notice: Group edit request has been approved", message)
                } else {
                    let message = `Group edit request on ${functions.config.getDomain()}/group/${slug} has been rejected. The original group details can stay. Thanks!`
                    // await serverFunctions.systemMessage(username, "Notice: Group edit request has been rejected", message)
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/group/history", groupLimiter, async (req: Request, res: Response) => {
        try {
            let {slug, historyID, username, query, offset, limit} = req.query as unknown as GroupHistoryParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            let result = [] as GroupHistory[]
            if (slug) {
                const group = await sql.group.group(slug)
                if (!group) return void res.status(400).send("Bad group")
                if (historyID) {
                    const history = await sql.history.groupHistoryID(group.groupID, historyID)
                    if (history) result = [history]
                } else if (username) {
                    result = await sql.history.userGroupHistory(username, Number(offset), Number(limit), query)
                } else {
                    result = await sql.history.groupHistory(group.groupID, Number(offset), Number(limit), query)
                }
            } else if (username) {
                result = await sql.history.userGroupHistory(username, Number(offset), Number(limit), query)
            } else {
                result = await sql.history.groupHistory(undefined, Number(offset), Number(limit), query)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/group/history/delete", csrfProtection, groupLimiter, async (req: Request, res: Response) => {
        try {
            const {slug, historyID} = req.query as {slug: string, historyID: string}
            if (Number.isNaN(Number(historyID))) return void res.status(400).send("Invalid historyID")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!slug) return void res.status(400).send("Bad slug")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const group = await sql.group.group(slug as string)
            if (!group) return void res.status(400).send("Bad group")
            const groupHistory = await sql.history.groupHistory(group.groupID)
            if (!groupHistory.slice(1).some((entry) => entry.historyID === historyID)) {
                return void res.status(400).send("Bad request")
            } else {
                await sql.history.deleteGroupHistory(historyID)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/group/update", csrfProtection, modLimiter, async (req: Request, res: Response) => {
        try {
            let {slug, column, value} = req.body as {slug: string, column: GroupUpdateColumns, value: any}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const group = await sql.group.group(slug)
            if (!group) return void res.status(400).send("Invalid slug")
            
            let columns: {[key: string]: GroupUpdateColumns} = {
                name: "name", slug: "slug", rating: "rating",
                description: "description", updater: "updater",
                updatedDate: "updatedDate"
            }
            
            await sql.group.updateGroup(group.groupID, columns[column], value)
            
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })
}

export default GroupRoutes