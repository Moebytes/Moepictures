/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {QueryArrayConfig, QueryConfig} from "pg"
import SQLQuery from "./SQLQuery"
import functions from "../functions/Functions"
import {TagHistory, PostHistory, NoteHistory, GroupHistory, SearchHistory, PostFull} from "../types/Types"

export default class SQLHistory {
    /** Insert tag history */
    public static insertTagHistory = async (options: {username: string, tag: string, key: string, type: string, image: string | null, 
        imageHash: string | null, description: string, aliases: string[], implications: string[], pixivTags: string[], danbooruTag: string | null, 
        website: string | null, social: string | null, twitter: string | null, fandom: string | null, wikipedia: string | null, r18: boolean | null, 
        featuredPost: string | undefined | null, imageChanged: boolean, changes: unknown, reason?: string | null}) => {
        const {username, tag, key, type, image, imageHash, description, aliases, implications, pixivTags, danbooruTag, website, social, 
        twitter, fandom, wikipedia, r18, featuredPost, imageChanged, changes, reason} = options
        const now = new Date().toISOString()
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "tag history" ("tag", "user", "date", "key", "type", "image", "imageHash", "description", 
            "aliases", "implications", "pixivTags", "danbooruTag", "website", "social", "twitter", "fandom", "wikipedia", "r18", "featuredPost", "imageChanged", 
            "changes", "reason") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22) 
            RETURNING "historyID"`,
            rowMode: "array",
            values: [tag, username, now, key, type, image, imageHash, description, aliases, implications, pixivTags, danbooruTag, 
            website, social, twitter, fandom, wikipedia, r18, featuredPost, imageChanged, changes, reason]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete tag history */
    public static deleteTagHistory = async (historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "tag history" WHERE "tag history"."historyID" = $1`),
        values: [historyID]
        }
        await SQLQuery.run(query)
    }

    /** Update tag history */
    public static updateTagHistory = async (historyID: string, column: "image", value: string | number | boolean | null) => {
        let whitelist = ["image"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "tag history" SET "${column}" = $1 WHERE "historyID" = $2`,
            values: [value, historyID]
        }
        await SQLQuery.run(query)
    }

    /** Get tag history */
    public static tagHistory = async (tag?: string, offset?: number, limit?: number, search?: string, username?: string) => {
        let i = 1
        let values = [] as (string | number)[]
        let searchValue = i
        let searchQuery = ""
        if (search) {
            values.push(search)
            searchQuery = "(" + `"tag history"."changes"::text ILIKE '%' || $${searchValue} || '%' 
            ${search.toLowerCase().includes("image updated") ? `OR "tag history"."imageChanged" = true` : ""}` + ")"
            i++
        }
        let tagValue = i
        let tagQuery = ""
        if (tag) {
            values.push(tag)
            tagQuery = `"tag history"."tag" = $${tagValue}`
            i++
        }
        let userQuery = ""
        if (username !== undefined) {
            values.push(username)
            userQuery = `"tag history"."user" = $${i++}`
        }
        let limitValue = i
        if (limit) {
            if (Number(limit) > 100) limit = 100
            values.push(limit)
            i++
        }
        if (offset) values.push(offset)
        const whereQueries = [searchQuery, tagQuery, userQuery].filter(Boolean).join(" AND ")
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "tag history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                ),
                history_page AS MATERIALIZED (
                    SELECT "tag history".*
                    FROM "tag history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                    ORDER BY "tag history"."date" DESC, "tag history"."historyID" DESC
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                ),
                post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    WHERE posts."postID" IN (SELECT "featuredPost" FROM history_page)
                    GROUP BY posts."postID"
                )
                SELECT "tag history".*, history_count."historyCount",
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user",
                to_json(post_json.*) AS "featuredPost"
                FROM history_page AS "tag history"
                CROSS JOIN history_count
                LEFT JOIN users ON users."username" = "tag history"."user"
                LEFT JOIN post_json ON post_json."postID" = "tag history"."featuredPost"
                ORDER BY "tag history"."date" DESC, "tag history"."historyID" DESC
            `),
            values: []
        }
        query.values = values
        const result = await SQLQuery.run(query, `history/tag${tag ? `/${tag}` : ""}`)
        return result as Promise<TagHistory[]>
    }

    /** Get tag history ID */
    public static tagHistoryID = async (tag: string, historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH matching_history AS MATERIALIZED (
                    SELECT * FROM "tag history" WHERE "tag history"."tag" = $1 AND "tag history"."historyID" = $2
                ),
                post_json AS (
                        SELECT posts.*, json_agg(DISTINCT images.*) AS images
                        FROM posts
                        JOIN images ON images."postID" = posts."postID"
                        WHERE posts."postID" IN (SELECT "featuredPost" FROM matching_history)
                        GROUP BY posts."postID"
                )
                SELECT "tag history".*,
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user",
                to_json(post_json.*) AS "featuredPost",
                COUNT(*) OVER() AS "historyCount"
                FROM matching_history AS "tag history"
                LEFT JOIN users ON users."username" = "tag history"."user"
                LEFT JOIN post_json ON post_json."postID" = "tag history"."featuredPost"
            `),
            values: [tag, historyID]
        }
        const result = await SQLQuery.run(query, `history/tag/${tag}`)
        return result[0] as Promise<TagHistory | undefined>
    }

    /** Get user tag history. */
    public static userTagHistory = async (username: string, offset?: number, limit?: number, search?: string) => {
        if (offset !== undefined || limit !== undefined || search) {
            return SQLHistory.tagHistory(undefined, offset, limit, search, username)
        }
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "tag history" WHERE "user" = $1
                ), 
                user_data AS MATERIALIZED (
                    SELECT jsonb_build_object(
                        'username', users."username",
                        'role', users."role",
                        'premium', users."premium",
                        'banned', users."banned",
                        'deleted', users."deleted",
                        'imagePost', users."imagePost"
                    ) AS "user"
                    FROM users WHERE users."username" = $1
                ), 
                matching_history AS MATERIALIZED (
                    SELECT * FROM "tag history" WHERE "user" = $1
                ), 
                post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    WHERE posts."postID" IN (SELECT "featuredPost" FROM matching_history)
                    GROUP BY posts."postID"
                )
                SELECT "tag history".*, user_data."user", history_count."historyCount",
                to_json(post_json.*) AS "featuredPost"
                FROM matching_history AS "tag history"
                CROSS JOIN history_count
                CROSS JOIN user_data
                LEFT JOIN post_json ON post_json."postID" = "tag history"."featuredPost"
                WHERE "tag history"."user" = $1
                ORDER BY "tag history"."date" DESC, "tag history"."historyID" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/tag/user/${username}`)
        return result as Promise<TagHistory[]>
    }

    /** Count user tag history. */
    public static userTagHistoryCount = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT COUNT(*) AS "historyCount" FROM "tag history" WHERE "user" = $1`,
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/tag/user/${username}`)
        return Number(result[0]?.historyCount || 0)
    }

    /** Insert post history */
    public static insertPostHistory = async (options: {post: PostFull | PostHistory, username: string, images: string[], upscaledImages: string[],
        artists: string[], characters: string[], series: string[], tags: string[], addedTags: string[], removedTags: string[], 
        tagGroups: string, addedTagGroups: string[], removedTagGroups: string[], imageSources: string | null, 
        imageLinks: string | null, imageChanged: boolean, changes: string | null, reason?: string | null}) => {
        let {username, images, upscaledImages, artists, characters, series, tags, addedTags, removedTags, 
        tagGroups, addedTagGroups, removedTagGroups, imageSources, imageLinks, imageChanged, changes, reason} = options

        let {postID, uploader, updater, uploadDate, updatedDate, type, rating, style, parentID, title, 
        englishTitle, posted, artist, source, commentary, englishCommentary, bookmarks, buyLink, pixivTags, userProfile, 
        drawingTools, sourceImageCount, mirrors, hasOriginal, hasUpscaled, slug} = options.post

        let mirrorStr = mirrors ? JSON.stringify(mirrors) : null
        const now = new Date().toISOString()

        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "post history" ("postID", "user", "date", "images", "upscaledImages", "uploader", "updater", "uploadDate", 
            "updatedDate", "type", "rating", "style", "parentID", "title", "englishTitle", "posted", "artist", "source", "commentary", 
            "englishCommentary", "bookmarks", "buyLink", "pixivTags", "userProfile", "drawingTools", "sourceImageCount", "mirrors", "slug", 
            "hasOriginal", "hasUpscaled", "artists", "characters", "series", "tags", "addedTags", "removedTags", "tagGroups", "addedTagGroups", 
            "removedTagGroups", "imageSources", "imageLinks", "imageChanged", "changes", "reason") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 
            $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, 
            $36, $37, $38, $39, $40, $41, $42, $43, $44) RETURNING "historyID"`,
            rowMode: "array",
            values: [postID, username, now, images, upscaledImages, uploader, updater, uploadDate, updatedDate, type, rating, style, parentID, 
            title, englishTitle, posted, artist, source, commentary, englishCommentary, bookmarks, buyLink, pixivTags, userProfile, drawingTools, sourceImageCount, 
            mirrorStr, slug, hasOriginal, hasUpscaled, artists, characters, series, tags, addedTags, removedTags, tagGroups, addedTagGroups, removedTagGroups, 
            imageSources, imageLinks, imageChanged, changes, reason]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete post history */
    public static deletePostHistory = async (historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "post history" WHERE "post history"."historyID" = $1`),
        values: [historyID]
        }
        await SQLQuery.run(query)
    }

    /** Update post history */
    public static updatePostHistory = async (historyID: string, column: "images", value: string | number | boolean | string[]) => {
        let whitelist = ["images"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE "post history" SET "${column}" = $1 WHERE "historyID" = $2`,
            values: [value, historyID]
        }
        await SQLQuery.run(query)
    }

    /** Update post image history record */
    public static archivePostImages = async (postID: string, images: string[], upscaledImages: string[]) => {
        await SQLQuery.run({
            text: /*sql*/`UPDATE "post history" SET images = $2, "upscaledImages" = $3
                WHERE "postID" = $1 AND COALESCE(NULLIF(images[1], ''), "upscaledImages"[1]) NOT LIKE 'history/post/%'`,
            values: [postID, images, upscaledImages]
        })
    }

    /** Update tag image history record */
    public static archiveTagImage = async (tag: string, image: string) => {
        await SQLQuery.run({
            text: /*sql*/`UPDATE "tag history" SET image = $2
                WHERE tag = $1 AND image <> '' AND image NOT LIKE 'history/tag/%'`,
            values: [tag, image]
        })
    }

    /** Check if the post image is referenced by any history record */
    public static postImageReferenced = async (postID: string, image: string, historyID: string) => {
        const result = await SQLQuery.run({
            text: /*sql*/`SELECT 1 FROM "post history" WHERE "postID" = $1
                AND ($2 = ANY(images) OR $2 = ANY("upscaledImages")) AND "historyID" <> $3 LIMIT 1`,
            values: [postID, image, historyID]
        })
        return Boolean(result.length)
    }

    /** Check if the tag image is referenced by any history record */
    public static tagImageReferenced = async (tag: string, image: string, historyID: string) => {
        const result = await SQLQuery.run({
            text: /*sql*/`SELECT 1 FROM "tag history" WHERE tag = $1 AND image = $2 AND "historyID" <> $3 LIMIT 1`,
            values: [tag, image, historyID]
        })
        return Boolean(result.length)
    }

    /** Get post history */
    public static postHistory = async (postID?: string | number, offset?: number, limit?: number, search?: string, username?: string) => {
        let i = 1
        let values = [] as (string | number)[]
        let searchValue = i
        let searchQuery = ""
        if (search) {
            values.push(search)
            searchQuery = "(" + `array_to_string("post history"."addedTags", ' ') ILIKE '%' || $${searchValue} || '%' 
            OR array_to_string("post history"."removedTags", ' ') ILIKE '%' || $${searchValue} || '%' OR
            "post history"."changes"::text ILIKE '%' || $${searchValue} || '%' 
            ${search.toLowerCase().includes("image updated") ? `OR "post history"."imageChanged" = true` : ""}` + ")"
            i++
        }
        let postValue = i
        let postQuery = ""
        if (postID) {
            values.push(postID)
            postQuery =`"post history"."postID" = $${postValue}`
            i++
        }
        let userQuery = ""
        if (username) {
            values.push(username)
            userQuery = `"post history"."user" = $${i++}`
        }
        let limitValue = i
        if (limit) {
            if (Number(limit) > 100) limit = 100
            values.push(limit)
            i++
        }
        if (offset) values.push(offset)
        const whereQueries = [searchQuery, postQuery, userQuery].filter(Boolean).join(" AND ")
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "post history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                ),
                history_page AS MATERIALIZED (
                    SELECT "post history".*
                    FROM "post history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                    ORDER BY "post history"."date" DESC, "post history"."historyID" DESC
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                )
                SELECT "post history".*, history_count."historyCount",
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium", 
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user",
                posts.locked, posts.hidden, posts.private, 
                posts.approver, posts."approveDate", posts.deleted, posts."deletionDate"
                FROM history_page AS "post history"
                CROSS JOIN history_count
                LEFT JOIN users ON users."username" = "post history"."user"
                LEFT JOIN posts ON posts."postID" = "post history"."postID"
                ORDER BY "post history"."date" DESC, "post history"."historyID" DESC
            `),
            values: []
        }
        query.values = values
        const result = await SQLQuery.run(query, `history/post${postID ? `/${postID}` : ""}`)
        return result as Promise<PostHistory[]>
    }

    /** Get post history */
    public static postHistoryID = async (postID: string | number, historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT "post history".*,
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium", 
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user",
                posts.locked, posts.hidden, posts.private, 
                posts.approver, posts."approveDate", posts.deleted, posts."deletionDate"
                FROM "post history"
                LEFT JOIN users ON users."username" = "post history"."user"
                LEFT JOIN posts ON posts."postID" = "post history"."postID"
                WHERE "post history"."postID" = $1 AND "post history"."historyID" = $2
            `),
            values: [postID, historyID]
        }
        const result = await SQLQuery.run(query, `history/post/${postID}`)
        return result[0] as Promise<PostHistory | undefined>
    }

    /** Get user post history. */
    public static userPostHistory = async (username: string, offset?: number, limit?: number, search?: string) => {
        if (offset !== undefined || limit !== undefined || search) {
            return SQLHistory.postHistory(undefined, offset, limit, search, username)
        }
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "post history" WHERE "user" = $1
                ),
                user_data AS MATERIALIZED (
                    SELECT jsonb_build_object(
                        'username', users."username",
                        'role', users."role",
                        'premium', users."premium",
                        'banned', users."banned",
                        'deleted', users."deleted",
                        'imagePost', users."imagePost"
                    ) AS "user"
                    FROM users WHERE users."username" = $1
                )
                SELECT "post history".*, user_data."user",
                posts.locked, posts.hidden, posts.private,
                posts.approver, posts."approveDate", posts.deleted, posts."deletionDate",
                history_count."historyCount"
                FROM "post history"
                CROSS JOIN history_count
                CROSS JOIN user_data
                LEFT JOIN posts ON posts."postID" = "post history"."postID"
                WHERE "post history"."user" = $1
                ORDER BY "post history"."date" DESC, "post history"."historyID" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/post/user/${username}`)
        return result as Promise<PostHistory[]>
    }

    /** Count user post history. */
    public static userPostHistoryCount = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT COUNT(*) AS "historyCount" FROM "post history" WHERE "user" = $1`,
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/post/user/${username}`)
        return Number(result[0]?.historyCount || 0)
    }

    /** Insert note history */
    public static insertNoteHistory = async (options: {postID: string, order: number, updater: string, notes: string, styleChanged: boolean,
        addedEntries: string[], removedEntries: string[], reason?: string | null}) => {
        const {postID, order, updater, notes, styleChanged, addedEntries, removedEntries, reason} = options
        const now = new Date().toISOString()
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "note history" ("postID", "order", "updater", "updatedDate", "notes", "styleChanged", "addedEntries", 
            "removedEntries", "reason") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING "historyID"`,
            rowMode: "array",
            values: [postID, order, updater, now, notes, styleChanged, addedEntries, removedEntries, reason]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete note history */
    public static deleteNoteHistory = async (historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "note history" WHERE "note history"."historyID" = $1`),
        values: [historyID]
        }
        await SQLQuery.run(query)
    }

    /** Get note history */
    public static noteHistory = async (postID?: string, order?: number, offset?: number, limit?: number, search?: string, username?: string) => {
        let i = 1
        let values = [] as (string | number)[]
        let searchValue = i
        let searchQuery = ""
        if (search) {
            values.push(search)
            searchQuery = "(" + `array_to_string("note history"."addedEntries", ' ') ILIKE '%' || $${searchValue} || '%' 
            OR array_to_string("note history"."removedEntries", ' ') ILIKE '%' || $${searchValue} || '%'` + ")"
            i++
        }
        let postValue = i
        let postQuery = ""
        if (postID) {
            values.push(postID)
            postQuery = `"note history"."postID" = $${postValue}`
            i++
        }
        let orderValue = i
        let orderQuery = ""
        if (order) {
            values.push(order)
            orderQuery = `"note history"."order" = $${orderValue}`
            i++
        }
        let userQuery = ""
        if (username !== undefined) {
            values.push(username)
            userQuery = `"note history"."updater" = $${i++}`
        }
        let limitValue = i
        if (limit) {
            values.push(limit)
            i++
        }
        if (offset) values.push(offset)
        const whereQueries = [searchQuery, postQuery, orderQuery, userQuery].filter(Boolean).join(" AND ")
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "note history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                    ${whereQueries ? "AND" : "WHERE"} EXISTS (SELECT 1 FROM images WHERE images."postID" = "note history"."postID")
                ),
                history_page AS MATERIALIZED (
                    SELECT "note history".*
                    FROM "note history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                    ${whereQueries ? "AND" : "WHERE"} EXISTS (SELECT 1 FROM images WHERE images."postID" = "note history"."postID")
                    ORDER BY "note history"."updatedDate" DESC, "note history"."historyID" DESC
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                ),
                post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    WHERE posts."postID" IN (SELECT "postID" FROM history_page)
                    GROUP BY posts."postID"
                )
                SELECT "note history".*, history_count."historyCount",
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium", 
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "updater",
                to_json(post_json.*) AS post
                FROM history_page AS "note history"
                CROSS JOIN history_count
                LEFT JOIN "users" ON users."username" = "note history"."updater"
                JOIN post_json ON post_json."postID" = "note history"."postID"
                ORDER BY "note history"."updatedDate" DESC, "note history"."historyID" DESC
        `),
        values: []
        }
        query.values = values
        const result = await SQLQuery.run(query)
        return result as Promise<NoteHistory[]>
    }

    /** Get note history id */
    public static noteHistoryID = async (postID?: string, historyID?: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH matching_history AS MATERIALIZED (
                    SELECT * FROM "note history" WHERE "note history"."postID" = $1 AND "note history"."historyID" = $2
                ),
                post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    WHERE posts."postID" IN (SELECT "postID" FROM matching_history)
                    GROUP BY posts."postID"
                )
                SELECT "note history".*,
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "updater",
                COUNT(*) OVER() AS "historyCount",
                to_json(post_json.*) AS post
                FROM matching_history AS "note history"
                LEFT JOIN "users" ON users."username" = "note history"."updater"
                JOIN post_json ON post_json."postID" = "note history"."postID"
            `),
            values: [postID, historyID]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<NoteHistory | undefined>
    }

    /** Get user note history. */
    public static userNoteHistory = async (username: string, offset?: number, limit?: number, search?: string) => {
        if (offset !== undefined || limit !== undefined || search) {
            return SQLHistory.noteHistory(undefined, undefined, offset, limit === undefined ? undefined : Math.min(limit, 100), search, username)
        }
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "note history" WHERE "updater" = $1 AND EXISTS (SELECT 1 FROM images WHERE images."postID" = "note history"."postID")
                ), 
                user_data AS MATERIALIZED (
                    SELECT jsonb_build_object(
                        'username', users."username",
                        'role', users."role",
                        'premium', users."premium",
                        'banned', users."banned",
                        'deleted', users."deleted",
                        'imagePost', users."imagePost"
                    ) AS "updater"
                    FROM users WHERE users."username" = $1
                ), 
                matching_history AS MATERIALIZED (
                    SELECT * FROM "note history" WHERE "updater" = $1 AND EXISTS (SELECT 1 FROM images WHERE images."postID" = "note history"."postID")
                ), 
                post_json AS (
                    SELECT posts.*, json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    WHERE posts."postID" IN (SELECT "postID" FROM matching_history)
                    GROUP BY posts."postID"
                )
                SELECT "note history".*, user_data."updater", history_count."historyCount",
                to_json(post_json.*) AS post
                FROM matching_history AS "note history"
                CROSS JOIN history_count
                CROSS JOIN user_data
                JOIN post_json ON post_json."postID" = "note history"."postID"
                WHERE "note history"."updater" = $1
                ORDER BY "note history"."updatedDate" DESC, "note history"."historyID" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/note/user/${username}`)
        return result as Promise<NoteHistory[]>
    }

    /** Count user note history. */
    public static userNoteHistoryCount = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT COUNT(*) AS "historyCount" FROM "note history" WHERE "updater" = $1 AND EXISTS (SELECT 1 FROM images WHERE images."postID" = "note history"."postID")`,
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/note/user/${username}`)
        return Number(result[0]?.historyCount || 0)
    }

    /** Insert group history */
    public static insertGroupHistory = async (options: {username: string, groupID: string, slug: string, name: string, date: string, 
        rating: string, description: string, posts: string, addedPosts: string[], removedPosts: string[], orderChanged: boolean,
        changes: unknown, reason?: string | null}) => {
        const {username, groupID, slug, name, date, rating, description, posts, addedPosts, removedPosts, orderChanged, changes, 
        reason} = options
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "group history" ("groupID", "user", "date", "slug", "name", "rating", "description", "posts", 
            "addedPosts", "removedPosts", "orderChanged", "changes", "reason") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 
            $12, $13) RETURNING "historyID"`,
            rowMode: "array",
            values: [groupID, username, date, slug, name, rating, description, posts, addedPosts, removedPosts, orderChanged, 
            changes, reason]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete group history */
    public static deleteGroupHistory = async (historyID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`DELETE FROM "group history" WHERE "group history"."historyID" = $1`),
            values: [historyID]
        }
        await SQLQuery.run(query)
    }

    /** Get group history */
    public static groupHistory = async (groupID?: string, offset?: number, limit?: number, search?: string, username?: string) => {
        let i = 1
        let values = [] as (string | number)[]
        let searchValue = i
        let searchQuery = ""
        if (search) {
            values.push(search)
            searchQuery = "(" + `array_to_string("group history"."addedPosts", ' ') ILIKE '%' || $${searchValue} || '%' 
            OR array_to_string("group history"."removedPosts", ' ') ILIKE '%' || $${searchValue} || '%' OR
            "group history"."changes"::text ILIKE '%' || $${searchValue} || '%' 
            ${search.toLowerCase().includes("order updated") ? `OR "group history"."orderChanged" = true` : ""}` + ")"
            i++
        }
        let groupValue = i
        let groupQuery = ""
        if (groupID) {
            values.push(groupID)
            groupQuery = `"group history"."groupID" = $${groupValue}`
            i++
        }
        let userQuery = ""
        if (username !== undefined) {
            values.push(username)
            userQuery = `"group history"."user" = $${i++}`
        }
        let limitValue = i
        if (limit) {
            if (Number(limit) > 100) limit = 100
            values.push(limit)
            i++
        }
        if (offset) values.push(offset)
        const whereQueries = [searchQuery, groupQuery, userQuery].filter(Boolean).join(" AND ")
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "group history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                ),
                history_page AS MATERIALIZED (
                    SELECT "group history".*
                    FROM "group history"
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                    ORDER BY "group history"."date" DESC, "group history"."historyID" DESC
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                )
                SELECT "group history".*, history_count."historyCount",
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user"
                FROM history_page AS "group history"
                CROSS JOIN history_count
                LEFT JOIN users ON users."username" = "group history"."user"
                ORDER BY "group history"."date" DESC, "group history"."historyID" DESC
            `),
            values: []
        }
        query.values = values
        const result = await SQLQuery.run(query, `history/group${groupID ? `/${groupID}` : ""}`)
        return result as Promise<GroupHistory[]>
    }

    /** Get group history ID */
    public static groupHistoryID = async (groupID: string, historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT "group history".*,
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium", 
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user"
                FROM "group history"
                LEFT JOIN users ON users."username" = "group history"."user"
                WHERE "group history"."groupID" = $1 AND "group history"."historyID" = $2
            `),
            values: [groupID, historyID]
        }
        const result = await SQLQuery.run(query, `history/group/${groupID}`)
        return result[0] as Promise<GroupHistory | undefined>
    }

    /** Get user group history. */
    public static userGroupHistory = async (username: string, offset?: number, limit?: number, search?: string) => {
        if (offset !== undefined || limit !== undefined || search) {
            return SQLHistory.groupHistory(undefined, offset, limit, search, username)
        }
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM "group history" WHERE "user" = $1
                ), 
                user_data AS MATERIALIZED (
                    SELECT jsonb_build_object(
                        'username', users."username",
                        'role', users."role",
                        'premium', users."premium",
                        'banned', users."banned",
                        'deleted', users."deleted",
                        'imagePost', users."imagePost"
                    ) AS "user"
                    FROM users WHERE users."username" = $1
                )
                SELECT "group history".*, user_data."user", history_count."historyCount"
                FROM "group history"
                CROSS JOIN history_count
                CROSS JOIN user_data
                WHERE "group history"."user" = $1
                ORDER BY "group history"."date" DESC, "group history"."historyID" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/group/user/${username}`)
        return result as Promise<GroupHistory[]>
    }

    /** Count user group history. */
    public static userGroupHistoryCount = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT COUNT(*) AS "historyCount" FROM "group history" WHERE "user" = $1`,
            values: [username]
        }
        const result = await SQLQuery.run(query, `history/group/user/${username}`)
        return Number(result[0]?.historyCount || 0)
    }

    /** Update search history view date */
    public static updateSearchHistory = async (username: string, postID: string) => {
        const now = new Date().toISOString()
        const query: QueryConfig = {
            text: /*sql*/`
                INSERT INTO "history" ("username", "postID", "viewDate") 
                VALUES ($1, $2, $3)
                ON CONFLICT ("username", "postID") 
                DO UPDATE SET "viewDate" = $3
            `,
            values: [username, postID, now]
        }
        await SQLQuery.run(query)
    }

    /** Delete search history */
    public static deleteSearchHistory = async (postID: string, username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "history" WHERE "history"."postID" = $1 AND "history"."username" = $2`),
        values: [postID, username]
        }
        await SQLQuery.run(query)
    }

    /** Delete user search history */
    public static deleteAllSearchHistory = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "history" WHERE "history"."username" = $1`),
        values: [username]
        }
        await SQLQuery.run(query)
    }

    /** Get user search history */
    public static userSearchHistory = async (username: string, limit?: number, offset?: number, search?: string, type?: string, 
        rating?: string, style?: string, sort?: string, showChildren?: boolean, sessionUsername?: string, tags: string[] = []) => {
        if (!sort || sort === "date") sort = "viewDate"
        if (sort === "reverse date") sort = "reverse viewDate"
        const historyDateSort = sort === "viewDate" || sort === "reverse viewDate"

        const options = {i: 2, tags, search, type, rating, style, sort, offset, limit, showChildren,
            username: sessionUsername, outerSort: true}

        const historyCondition = `EXISTS (SELECT 1 FROM history WHERE history."postID" = posts."postID" AND history.username = $1)`
        const initial = SQLQuery.search.boilerplate(options)

        const textCondition = search ? `(${["title", "englishTitle", "artist", "source", "mirrors"].map((field) =>
            `posts."${field}"${field === "mirrors" ? "::text" : ""} ILIKE '%' || $${initial.searchValue} || '%'`).join(" OR ")})` : ""

        const {postJSON, countJSON, values, searchValue, sortQuery, limitValue, offsetValue, whereQueries, includeTags} =
            SQLQuery.search.boilerplate({...options, pageFirst: !historyDateSort,
                condition: historyDateSort ? undefined : [historyCondition, textCondition,
                    `EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID")`].filter(Boolean).join(" AND ")})

        const postTable = historyDateSort ? "posts" : "post_json"
        const searchQuery = search ? `AND (${["title", "englishTitle", "artist", "source", "mirrors"].map((field) =>
            `${postTable}."${field}"${field === "mirrors" ? "::text" : ""} ILIKE '%' || $${searchValue} || '%'`).join(" OR ")})` : ""

        const pagination = `${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${offsetValue}` : ""}`
        let historyQuery = postJSON

        if (historyDateSort) {
            const filteredPostJSON = SQLQuery.search.boilerplate({...options, pageFirst: true, sort: "date", offset: undefined,
                condition: `posts."postID" IN (SELECT "postID" FROM history_page)`}).postJSON
                
            historyQuery = functions.multiTrim(/*sql*/`
                WITH history_count AS (
                    SELECT COUNT(*) AS "historyCount"
                    FROM history
                    JOIN posts ON posts."postID" = history."postID"
                    ${includeTags ? `JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"` : ""}
                    WHERE history.username = $1
                    ${whereQueries ? `AND ${whereQueries}` : ""}
                    ${searchQuery}
                    AND EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID")
                ),
                history_page AS MATERIALIZED (
                    SELECT history.*
                    FROM history
                    JOIN posts ON posts."postID" = history."postID"
                    ${includeTags ? `JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"` : ""}
                    WHERE history.username = $1
                    ${whereQueries ? `AND ${whereQueries}` : ""}
                    ${searchQuery}
                    AND EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID")
                    ${sortQuery}
                    ${pagination}
                ),
                ${filteredPostJSON.replace(/^WITH\s+/, "")}
            `)
        }
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                ${historyQuery}
                SELECT history.*,
                ${historyDateSort ? `history_count."historyCount",` :
                    `( ${countJSON} SELECT COUNT(*) FROM post_json ) AS "historyCount",`}
                to_json(post_json.*) AS post
                FROM ${historyDateSort ? "history_page" : "history"} AS history
                JOIN post_json ON post_json."postID" = history."postID"
                ${historyDateSort ? `CROSS JOIN history_count ${sortQuery}` : `
                    WHERE history.username = $1
                    ${sortQuery.replace(/posts\./g, "post_json.").replace(/favorites\./g, "post_json.")}
                `}
            `),
            values: [username, ...values]
        }
        return SQLQuery.run(query) as Promise<SearchHistory[]>
    }
}