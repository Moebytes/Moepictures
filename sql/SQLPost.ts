/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {QueryArrayConfig, QueryConfig} from "pg"
import SQLQuery from "./SQLQuery"
import functions from "../functions/Functions"
import {PostAttachment, PostFull, UnverifiedPost, MiniTag, ChildPost, Image, 
PostUpdateColumns, ImageUpdateColumns} from "../types/Types"

export default class SQLPost {
    /** Create a new post. */
    public static insertPost = async () => {
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "posts" VALUES (default) RETURNING "postID"`,
            rowMode: "array"
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Create a new post (unverified). */
    public static insertUnverifiedPost = async () => {
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "unverified posts" VALUES (default) RETURNING "postID"`,
            rowMode: "array"
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Updates a post */
    public static updatePost = async (postID: string, column: PostUpdateColumns, value: string | number | boolean | null) => {
        let whitelist = ["type", "rating", "style", "parentID", "posted", "title", "englishTitle", "artist", "source", 
            "commentary", "englishCommentary", "bookmarks", "mirrors", "buyLink", "pixivTags", "hidden", "locked", "private",
            "deleted", "deletionDate", "userProfile", "drawingTools", "sourceImageCount", "slug"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "posts" SET "${column}" = $1 WHERE "postID" = $2`,
            values: [value, postID]
        }
        await SQLQuery.run(query)
    }

    /** Bulk updates a post */
    public static bulkUpdatePost = async (postID: string, params: {rating?: string, style?: string, parentID?: string | null, 
        title?: string | null, englishTitle?: string | null, artist?: string | null, posted?: string | null, source?: string | null, commentary?: string | null, 
        englishCommentary?: string | null, bookmarks?: number | null, buyLink?: string | null, pixivTags?: string[] | null, userProfile?: string | null, drawingTools?: string[] | null, 
        sourceImageCount?: number | null, mirrors?: string | null, slug?: string, type?: string, uploadDate?: string, uploader?: string, updatedDate?: string, 
        updater?: string, hidden?: boolean, approver?: string, approveDate?: string, hasOriginal?: boolean, hasUpscaled?: boolean}) => {
        const {rating, style, parentID, title, englishTitle, artist, posted, source, commentary, englishCommentary, bookmarks, 
        buyLink, pixivTags, userProfile, drawingTools, sourceImageCount, mirrors, slug, type, uploadDate, uploader, updatedDate, 
        updater, hidden, approver, approveDate, hasOriginal, hasUpscaled} = params
        let setArray = [] as string[]
        let values = [] as (string | string[] | number | boolean | null)[]
        let i = 1 
        if (rating !== undefined) {
            setArray.push(`"rating" = $${i}`)
            values.push(rating)
            i++
        }
        if (style !== undefined) {
            setArray.push(`"style" = $${i}`)
            values.push(style)
            i++
        }
        if (parentID !== undefined) {
            setArray.push(`"parentID" = $${i}`)
            values.push(parentID)
            i++
        }
        if (title !== undefined) {
            setArray.push(`"title" = $${i}`)
            values.push(title)
            i++
        }
        if (englishTitle !== undefined) {
            setArray.push(`"englishTitle" = $${i}`)
            values.push(englishTitle)
            i++
        }
        if (artist !== undefined) {
            setArray.push(`"artist" = $${i}`)
            values.push(artist)
            i++
        }
        if (posted !== undefined) {
            setArray.push(`"posted" = $${i}`)
            values.push(posted)
            i++
        }
        if (source !== undefined) {
            setArray.push(`"source" = $${i}`)
            values.push(source)
            i++
        }
        if (commentary !== undefined) {
            setArray.push(`"commentary" = $${i}`)
            values.push(commentary)
            i++
        }
        if (englishCommentary !== undefined) {
            setArray.push(`"englishCommentary" = $${i}`)
            values.push(englishCommentary)
            i++
        }
        if (bookmarks !== undefined) {
            setArray.push(`"bookmarks" = $${i}`)
            values.push(bookmarks)
            i++
        }
        if (buyLink !== undefined) {
            setArray.push(`"buyLink" = $${i}`)
            values.push(buyLink)
            i++
        }
        if (pixivTags !== undefined) {
            setArray.push(`"pixivTags" = $${i}`)
            values.push(pixivTags)
            i++
        }
        if (userProfile !== undefined) {
            setArray.push(`"userProfile" = $${i}`)
            values.push(userProfile)
            i++
        }
        if (drawingTools !== undefined) {
            setArray.push(`"drawingTools" = $${i}`)
            values.push(drawingTools)
            i++
        }
        if (sourceImageCount !== undefined) {
            setArray.push(`"sourceImageCount" = $${i}`)
            values.push(sourceImageCount)
            i++
        }
        if (mirrors !== undefined) {
            setArray.push(`"mirrors" = $${i}`)
            values.push(mirrors)
            i++
        }
        if (slug !== undefined) {
            setArray.push(`"slug" = $${i}`)
            values.push(slug)
            i++
        }
        if (type !== undefined) {
            setArray.push(`"type" = $${i}`)
            values.push(type)
            i++
        }
        if (uploadDate !== undefined) {
            setArray.push(`"uploadDate" = $${i}`)
            values.push(uploadDate)
            i++
        }
        if (uploader !== undefined) {
            setArray.push(`"uploader" = $${i}`)
            values.push(uploader)
            i++
        }
        if (updatedDate !== undefined) {
            setArray.push(`"updatedDate" = $${i}`)
            values.push(updatedDate)
            i++
        }
        if (updater !== undefined) {
            setArray.push(`"updater" = $${i}`)
            values.push(updater)
            i++
        }
        if (hidden !== undefined) {
            setArray.push(`"hidden" = $${i}`)
            values.push(hidden)
            i++
        }
        if (hasOriginal !== undefined) {
            setArray.push(`"hasOriginal" = $${i}`)
            values.push(hasOriginal)
            i++
        }
        if (hasUpscaled !== undefined) {
            setArray.push(`"hasUpscaled" = $${i}`)
            values.push(hasUpscaled)
            i++
        }
        if (approver !== undefined) {
            setArray.push(`"approver" = $${i}`)
            values.push(approver)
            i++
        }
        if (approveDate !== undefined) {
            setArray.push(`"approveDate" = $${i}`)
            values.push(approveDate)
            i++
        }
        let setQuery = `SET ${setArray.join(", ")}`
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "posts" ${setQuery} WHERE "postID" = $${i}`,
            values: [...values, postID]
        }
        await SQLQuery.run(query)
    }

    /** Bulk updates a post (unverified). */
    public static bulkUpdateUnverifiedPost = async (postID: string, params: {rating?: string, style?: string, parentID?: string | null, 
        title?: string | null, englishTitle?: string | null, artist?: string | null, posted?: string | null, source?: string | null, commentary?: string | null, 
        englishCommentary?: string | null, bookmarks?: number | null, buyLink?: string | null, pixivTags?: string[] | null, userProfile?: string | null, drawingTools?: string[] | null, 
        sourceImageCount?: number | null, mirrors?: string | null, slug?: string, type?: string, uploadDate?: string, uploader?: string, updatedDate?: string, 
        updater?: string, duplicates?: boolean, newTags?: number, originalID?: string | null, reason?: string | null, hidden?: boolean, hasOriginal?: boolean, 
        hasUpscaled?: boolean, isNote?: boolean, addedTags?: string[], removedTags?: string[], addedTagGroups?: string[], removedTagGroups?: string[], 
        imageSources?: string | null, imageLinks?: string | null, imageChanged?: boolean, changes?: any}) => {
        const {rating, style, parentID, title, englishTitle, artist, posted, source, commentary, englishCommentary, bookmarks, buyLink, pixivTags,
        userProfile, drawingTools, sourceImageCount, mirrors, slug, type, uploadDate, uploader, updatedDate, updater, duplicates, originalID, 
        newTags, hidden, hasOriginal, hasUpscaled, isNote, addedTags, removedTags, addedTagGroups, removedTagGroups, imageSources, imageLinks, 
        imageChanged, changes, reason} = params
        let setArray = [] as string[]
        let values = [] as (string | string[] | number | boolean | null)[]
        let i = 1 
        if (rating !== undefined) {
            setArray.push(`"rating" = $${i}`)
            values.push(rating)
            i++
        }
        if (style !== undefined) {
            setArray.push(`"style" = $${i}`)
            values.push(style)
            i++
        }
        if (parentID !== undefined) {
            setArray.push(`"parentID" = $${i}`)
            values.push(parentID)
            i++
        }
        if (title !== undefined) {
            setArray.push(`"title" = $${i}`)
            values.push(title)
            i++
        }
        if (englishTitle !== undefined) {
            setArray.push(`"englishTitle" = $${i}`)
            values.push(englishTitle)
            i++
        }
        if (artist !== undefined) {
            setArray.push(`"artist" = $${i}`)
            values.push(artist)
            i++
        }
        if (posted !== undefined) {
            setArray.push(`"posted" = $${i}`)
            values.push(posted)
            i++
        }
        if (source !== undefined) {
            setArray.push(`"source" = $${i}`)
            values.push(source)
            i++
        }
        if (commentary !== undefined) {
            setArray.push(`"commentary" = $${i}`)
            values.push(commentary)
            i++
        }
        if (englishCommentary !== undefined) {
            setArray.push(`"englishCommentary" = $${i}`)
            values.push(englishCommentary)
            i++
        }
        if (bookmarks !== undefined) {
            setArray.push(`"bookmarks" = $${i}`)
            values.push(bookmarks)
            i++
        }
        if (buyLink !== undefined) {
            setArray.push(`"buyLink" = $${i}`)
            values.push(buyLink)
            i++
        }
        if (pixivTags !== undefined) {
            setArray.push(`"pixivTags" = $${i}`)
            values.push(pixivTags)
            i++
        }
        if (userProfile !== undefined) {
            setArray.push(`"userProfile" = $${i}`)
            values.push(userProfile)
            i++
        }
        if (drawingTools !== undefined) {
            setArray.push(`"drawingTools" = $${i}`)
            values.push(drawingTools)
            i++
        }
        if (sourceImageCount !== undefined) {
            setArray.push(`"sourceImageCount" = $${i}`)
            values.push(sourceImageCount)
            i++
        }
        if (mirrors !== undefined) {
            setArray.push(`"mirrors" = $${i}`)
            values.push(mirrors)
            i++
        }
        if (imageSources !== undefined) {
            setArray.push(`"imageSources" = $${i}`)
            values.push(imageSources)
            i++
        }
        if (imageLinks !== undefined) {
            setArray.push(`"imageLinks" = $${i}`)
            values.push(imageLinks)
            i++
        }
        if (slug !== undefined) {
            setArray.push(`"slug" = $${i}`)
            values.push(slug)
            i++
        }
        if (type !== undefined) {
            setArray.push(`"type" = $${i}`)
            values.push(type)
            i++
        }
        if (uploadDate !== undefined) {
            setArray.push(`"uploadDate" = $${i}`)
            values.push(uploadDate)
            i++
        }
        if (uploader !== undefined) {
            setArray.push(`"uploader" = $${i}`)
            values.push(uploader)
            i++
        }
        if (updatedDate !== undefined) {
            setArray.push(`"updatedDate" = $${i}`)
            values.push(updatedDate)
            i++
        }
        if (updater !== undefined) {
            setArray.push(`"updater" = $${i}`)
            values.push(updater)
            i++
        }
        if (duplicates !== undefined) {
            setArray.push(`"duplicates" = $${i}`)
            values.push(duplicates)
            i++
        }
        if (newTags !== undefined) {
            setArray.push(`"newTags" = $${i}`)
            values.push(newTags)
            i++
        }
        if (originalID !== undefined) {
            setArray.push(`"originalID" = $${i}`)
            values.push(originalID)
            i++
        }
        if (hidden !== undefined) {
            setArray.push(`"hidden" = $${i}`)
            values.push(hidden)
            i++
        }
        if (hasOriginal !== undefined) {
            setArray.push(`"hasOriginal" = $${i}`)
            values.push(hasOriginal)
            i++
        }
        if (hasUpscaled !== undefined) {
            setArray.push(`"hasUpscaled" = $${i}`)
            values.push(hasUpscaled)
            i++
        }
        if (isNote !== undefined) {
            setArray.push(`"isNote" = $${i}`)
            values.push(isNote)
            i++
        }
        if (addedTags !== undefined) {
            setArray.push(`"addedTags" = $${i}`)
            values.push(addedTags)
            i++
        }
        if (removedTags !== undefined) {
            setArray.push(`"removedTags" = $${i}`)
            values.push(removedTags)
            i++
        }
        if (addedTagGroups !== undefined) {
            setArray.push(`"addedTagGroups" = $${i}`)
            values.push(addedTagGroups)
            i++
        }
        if (removedTagGroups !== undefined) {
            setArray.push(`"removedTagGroups" = $${i}`)
            values.push(removedTagGroups)
            i++
        }
        if (imageChanged !== undefined) {
            setArray.push(`"imageChanged" = $${i}`)
            values.push(imageChanged)
            i++
        }
        if (changes !== undefined) {
            setArray.push(`"changes" = $${i}`)
            values.push(changes)
            i++
        }
        if (reason !== undefined) {
            setArray.push(`"reason" = $${i}`)
            values.push(reason)
            i++
        }
        let setQuery = `SET ${setArray.join(", ")}`
        const query: QueryConfig = {
            text: `UPDATE "unverified posts" ${setQuery} WHERE "postID" = $${i}`,
            values: [...values, postID]
        }
        await SQLQuery.run(query)
    }

    /** Updates a post (unverified) */
    public static updateUnverifiedPost = async (postID: string, column: "hasUpscaled" | "deleted" | "deletionDate" |
        "appealed" | "appealer" | "appealReason", value: string | number | boolean | null) => {
        let whitelist = ["hasUpscaled", "deleted", "deletionDate", "appealed", "appealer", "appealReason"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "unverified posts" SET "${column}" = $1 WHERE "postID" = $2`,
            values: [value, postID]
        }
        await SQLQuery.run(query)
    }

    /** Insert a new image. */
    public static insertImage = async (postID: string, filename: string | null, upscaledFilename: string | null, 
        type: string, order: number, hash: string, pixelHash: string, width: number | null, height: number | null, 
        upscaledWidth: number | null, upscaledHeight: number | null, size: number | null, upscaledSize: number | null, 
        duration: number | null, thumbnail: string | null, directLink: string | null, altSource: string | null) => {
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "images" ("postID", "filename", "upscaledFilename", "type", "order", "hash", 
            "pixelHash", "width", "height", "upscaledWidth", "upscaledHeight", "size", "upscaledSize", "duration", 
            "thumbnail", "directLink", "altSource") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING "imageID"`,
            rowMode: "array",
            values: [postID, filename, upscaledFilename, type, order, hash, pixelHash, width, height, upscaledWidth, upscaledHeight, 
            size, upscaledSize, duration, thumbnail, directLink, altSource]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Insert a new image (unverified). */
    public static insertUnverifiedImage = async (postID: string, filename: string | null, upscaledFilename: string | null, 
        type: string, order: number, hash: string, pixelHash: string, width: number | null, height: number | null, 
        upscaledWidth: number | null, upscaledHeight: number | null, size: number | null, upscaledSize: number | null, 
        duration: number | null, thumbnail: string | null, directLink: string | null, altSource: string | null) => {
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "unverified images" ("postID", "filename", "upscaledFilename", "type", "order", "hash", 
            "pixelHash", "width", "height", "upscaledWidth", "upscaledHeight", "size", "upscaledSize", "duration", "thumbnail",
            "directLink", "altSource") 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING "imageID"`,
            rowMode: "array",
            values: [postID, filename, upscaledFilename, type, order, hash, pixelHash, width, height, upscaledWidth, upscaledHeight, 
            size, upscaledSize, duration, thumbnail, directLink, altSource]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Updates an image */
    public static updateImage = async (imageID: string, column: ImageUpdateColumns, value: string | number | boolean | null) => {
        let whitelist = ["type", "order", "filename", "upscaledFilename", "width", "height", "upscaledWidth", 
            "upscaledHeight", "size", "upscaledSize", "duration", "thumbnail", "hash", "pixelHash", "directLink", "altSource"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "images" SET "${column}" = $1 WHERE "imageID" = $2`,
            values: [value, imageID]
        }
        await SQLQuery.run(query)
    }

    /** Updates an image (unverified) */
    public static updateUnverifiedImage = async (imageID: string, column: Exclude<ImageUpdateColumns, "type" | "order" | "duration">,
        value: string | number | boolean | null) => {
        let whitelist = ["filename", "upscaledFilename", "width", "height", "upscaledWidth", "upscaledHeight",
            "size", "upscaledSize", "thumbnail", "hash", "pixelHash", "directLink", "altSource"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "unverified images" SET "${column}" = $1 WHERE "imageID" = $2`,
            values: [value, imageID]
        }
        await SQLQuery.run(query)
    }

    /** Delete an image. */
    public static deleteImage = async (imageID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM images WHERE images."imageID" = $1`),
        values: [imageID]
        }
        await SQLQuery.run(query)
    }

    /** Delete an image (unverified). */
    public static deleteUnverifiedImage = async (imageID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "unverified images" WHERE "unverified images"."imageID" = $1`),
        values: [imageID]
        }
        await SQLQuery.run(query)
    }

    public static addSourceFile = async (postID: string, file: PostAttachment) => {
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "source files" ("postID", filekey, name, size)
                VALUES ($1, $2, $3, $4) ON CONFLICT ("postID") DO UPDATE
                SET filekey = EXCLUDED.filekey, name = EXCLUDED.name, size = EXCLUDED.size`,
            values: [postID, file.filekey, file.name, file.size]
        }
        await SQLQuery.run(query)
    }

    public static deleteSourceFile = async (postID: string, filekey: string) => {
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM "source files" WHERE "postID" = $1 AND filekey = $2`,
            values: [postID, filekey]
        }
        await SQLQuery.run(query)
    }

    /** Get post. */
    public static post = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            WITH tag_groups_json AS (
                SELECT "tag group tags"."name", "tag group tags"."postID", "tag group tags"."tags"
                FROM "tag group tags"
            )
            SELECT posts.*, 
            json_agg(DISTINCT images.*) AS images, 
            json_agg(DISTINCT tags."tag") AS tags,
            COUNT(DISTINCT favorites."username") AS "favoriteCount",
            ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness",
            json_agg(DISTINCT tag_groups_json.*) AS "tagGroups"
            FROM posts
            JOIN images ON posts."postID" = images."postID"
            LEFT JOIN "tag map" ON posts."postID" = "tag map"."postID"
            LEFT JOIN "tags" ON "tag map"."tagID" = tags."tagID"
            LEFT JOIN tag_groups_json ON posts."postID" = tag_groups_json."postID"
            LEFT JOIN "favorites" ON posts."postID" = "favorites"."postID"
            LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
            LEFT JOIN "tag group map" ON "tag map"."mapID" = "tag group map"."tagMapID"
            LEFT JOIN "tag groups" ON "tag group map"."groupID" = "tag groups"."groupID"
            WHERE posts."postID" = $1
            GROUP BY posts."postID"
            `),
            values: [postID]
        }
        const result = await SQLQuery.run(query, `post/${postID}`)
        return result[0] as Promise<PostFull | undefined>
    }

    /** Get post (unverified). */
    public static unverifiedPost = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            WITH tag_groups_json AS (
                SELECT "unverified tag groups".name, "unverified tag groups"."postID",
                jsonb_agg(DISTINCT "unverified tag map".tag) AS tags
                FROM "unverified tag groups"
                JOIN "unverified tag group map" ON "unverified tag group map"."groupID" = "unverified tag groups"."groupID"
                JOIN "unverified tag map" ON "unverified tag map"."mapID" = "unverified tag group map"."tagMapID"
                WHERE "unverified tag groups"."groupID" = "unverified tag group map"."groupID"
                GROUP BY "unverified tag groups"."groupID"
            )
            SELECT "unverified posts".*, 
            json_agg(DISTINCT "unverified images".*) FILTER (WHERE "unverified images"."postID" IS NOT NULL) AS images,
            json_agg(DISTINCT "unverified tag map".tag) FILTER (WHERE "unverified tag map"."postID" IS NOT NULL) AS tags,
            json_agg(DISTINCT tag_groups_json.*) AS "tagGroups"
            FROM "unverified posts"
            LEFT JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            LEFT JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            LEFT JOIN tag_groups_json ON "unverified posts"."postID" = tag_groups_json."postID"
            LEFT JOIN "unverified tag group map" ON "unverified tag map"."mapID" = "unverified tag group map"."tagMapID"
            LEFT JOIN "unverified tag groups" ON "unverified tag group map"."groupID" = "unverified tag groups"."groupID"
            WHERE "unverified posts"."postID" = $1
            GROUP BY "unverified posts"."postID"
            `),
            values: [postID]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<UnverifiedPost | undefined>
    }

    /** Get post tags. */
    public static postTags = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT json_agg(tags.*) AS tags
                FROM "tag map tags"
                JOIN tags ON "tags".tag = ANY("tag map tags".tags)
                WHERE "tag map tags"."postID" = $1
                GROUP BY "tag map tags"."postID"
            `),
            values: [postID]
        }
        const result = await SQLQuery.run(query, `post/tags/${postID}`)
        return (result[0]?.tags || []) as Promise<MiniTag[]>
    }

    /** Delete post. */
    public static deletePost = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM posts WHERE posts."postID" = $1`),
        values: [postID]
        }
        await SQLQuery.run(query)
    }

    /** Delete post (unverified). */
    public static deleteUnverifiedPost = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "unverified posts" WHERE "unverified posts"."postID" = $1`),
        values: [postID]
        }
        await SQLQuery.run(query)
    }

    /** Insert child relation. */
    public static insertChild = async (postID: string, parentID: string) => {
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "child posts" ("postID", "parentID") VALUES ($1, $2) RETURNING "childID"`,
            rowMode: "array",
            values: [postID, parentID]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Insert child relation (unverified). */
    public static insertUnverifiedChild = async (postID: string, parentID: string) => {
        const query: QueryArrayConfig = {
        text: /*sql*/`INSERT INTO "unverified child posts" ("postID", "parentID") VALUES ($1, $2) RETURNING "childID"`,
        rowMode: "array",
        values: [postID, parentID]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete child relation. */
    public static deleteChild = async (postID: string) => {
        const query: QueryConfig = {
        text: /*sql*/`DELETE FROM "child posts" WHERE "child posts"."postID" = $1`,
        values: [postID]
        }
        await SQLQuery.run(query)
    }

    /** Delete child relation (unverified). */
    public static deleteUnverifiedChild = async (postID: string) => {
        const query: QueryConfig = {
        text: /*sql*/`DELETE FROM "unverified child posts" WHERE "unverified child posts"."postID" = $1`,
        values: [postID]
        }
        await SQLQuery.run(query)
    }

    /** Get child posts. */
    public static childPosts = async (parentID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images,
                    ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness"
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
                    GROUP BY posts."postID"
                )
                SELECT "child posts".*, 
                to_json((array_agg(post_json.*))[1]) AS post
                FROM "child posts"
                JOIN post_json ON post_json."postID" = "child posts"."postID"
                WHERE "child posts"."parentID" = $1
                GROUP BY "child posts"."childID"
            `),
        values: [parentID]
        }
        const result = await SQLQuery.run(query, `post/children/${parentID}`)
        return result as Promise<ChildPost[]>
    }

    /** Get child posts (unverified). */
    public static unverifiedChildPosts = async (parentID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images,
                    ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness"
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
                    GROUP BY posts."postID"
                )
                SELECT "unverified child posts".*, 
                to_json((array_agg(post_json.*))[1]) AS post
                FROM "unverified child posts"
                JOIN post_json ON post_json."postID" = "unverified child posts"."postID"
                WHERE "unverified child posts"."parentID" = $1
                GROUP BY "unverified child posts"."childID"
            `),
        values: [parentID]
        }
        const result = await SQLQuery.run(query)
        return result as Promise<ChildPost[]>
    }

    /** Get the parent of a child post. */
    public static parent = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images,
                    ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness"
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
                    GROUP BY posts."postID"
                )
                SELECT "child posts".*, 
                to_json((array_agg(post_json.*))[1]) AS post
                FROM "child posts"
                JOIN post_json ON post_json."postID" = "child posts"."parentID"
                WHERE "child posts"."postID" = $1
                GROUP BY "child posts"."childID"
            `),
        values: [postID]
        }
        const result = await SQLQuery.run(query, `post/parent/${postID}`)
        return result[0] as Promise<ChildPost | undefined>
    }

    /** Get the parent of a child post (unverified). */
    public static unverifiedParent = async (postID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images,
                    ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness"
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
                    GROUP BY posts."postID"
                )
                SELECT "unverified child posts".*, 
                to_json((array_agg(post_json.*))[1]) AS post
                FROM "unverified child posts"
                JOIN post_json ON post_json."postID" = "unverified child posts"."parentID"
                WHERE "unverified child posts"."postID" = $1
                GROUP BY "unverified child posts"."childID"
            `),
        values: [postID]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<ChildPost | undefined>
    }

    /** Get image. */
    public static image = async (imageID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT images.*
            FROM images
            WHERE images."imageID" = $1
            GROUP BY images."imageID"
            `),
            values: [imageID]
        }
        const result = await SQLQuery.run(query, `image/${imageID}`)
        return result[0] as Promise<Image | undefined>
    }

    /** Get image (unverified). */
    public static unverifiedImage = async (imageID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified images".*
            FROM "unverified images"
            WHERE "unverified images"."imageID" = $1
            GROUP BY "unverified images"."imageID"
            `),
            values: [imageID]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<Image | undefined>
    }
}