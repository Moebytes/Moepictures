/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {QueryArrayConfig, QueryConfig} from "pg"
import SQLQuery from "./SQLQuery"
import functions from "../functions/Functions"
import {Tag, MiniTag, BulkTag, TagCount, Implication, Alias, PostTagged, 
AliasHistory, ImplicationHistory, AliasHistorySearch, TagGroup, TagUpdateColumns} from "../types/Types"

export default class SQLTag {
    /** Insert a new tag. */
    public static insertTag = async (tag: string, type?: string, creator?: string) => {
        const now = new Date().toISOString()
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "tags" ("tag", "createDate"${type ? `, "type"` : ""}${creator ? `, "creator"` : ""}) 
            VALUES ($1, $2${type ? `, $3` : ""}${creator ? `, $4` : ""}) ON CONFLICT DO NOTHING RETURNING "tag"`,
            values: [tag, now]
        }
        if (type) query.values?.push(type)
        if (creator) query.values?.push(creator)
        const result = await SQLQuery.run(query)
        return !result.length
    }

    /** Insert a new tag (all populated fields). */
    public static insertTagFromData = async (data: Tag) => {
        const {tag, type, image, imageHash, description, creator, createDate, updater, updatedDate, website, social, 
            twitter, fandom, wikipedia, pixivTags, danbooruTag, banned, hidden, r18, featuredPost} = data
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "tags" ("tag", "type", "image", "imageHash", "description", "creator", "createDate", 
            "updater", "updatedDate", "website", "social", "twitter", "fandom", "wikipedia", "pixivTags", "danbooruTag", "banned", 
            "hidden", "r18", "featuredPost") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20) ON CONFLICT DO NOTHING RETURNING "tag"`,
            values: [tag, type, image, imageHash, description, creator, createDate, updater, updatedDate, website, social, 
            twitter, fandom, wikipedia, pixivTags, danbooruTag, banned, hidden, r18, featuredPost]
        }
        const result = await SQLQuery.run(query)
        return !result.length
    }

    /** Bulk insert new tags. */
    public static bulkInsertTags = async (bulkTags: BulkTag[], creator: string, noImageUpdate?: boolean) => {
        let tagValues = new Set<string>()
        let rawValues = [] as string[]
        let valueArray = [] as string[]
        let i = 1 
        for (let j = 0; j < bulkTags.length; j++) {
            if (!bulkTags[j].tag) continue
            if (tagValues.has(bulkTags[j].tag)) continue
            tagValues.add(bulkTags[j].tag)
            valueArray.push(`($${i}, $${i + 1}, $${i + 2}, $${i + 3}, $${i + 4}, $${i + 5}, $${i + 6}, $${i + 7}, $${i + 8})`)
            rawValues.push(bulkTags[j].tag)
            rawValues.push(bulkTags[j].type)
            rawValues.push(bulkTags[j].description ?? "")
            rawValues.push(bulkTags[j].image ?? "")
            rawValues.push(bulkTags[j].imageHash ?? "")
            rawValues.push(new Date().toISOString())
            rawValues.push(creator)
            rawValues.push(new Date().toISOString())
            rawValues.push(creator)
            i += 9
        }
        if (!valueArray.length) return
        let valueQuery = `VALUES ${valueArray.join(", ")}`
        const query: QueryConfig = {
            text: functions.multiTrim(
                /*sql*/`INSERT INTO "tags" ("tag", "type", "description", "image", "imageHash", "createDate", "creator", 
                "updatedDate", "updater") ${valueQuery} ON CONFLICT ("tag") 
                ${noImageUpdate ? "DO NOTHING" : `DO UPDATE SET "image" = EXCLUDED."image", "imageHash" = EXCLUDED."imageHash"
                WHERE EXCLUDED."image" <> ''`}`
            ),
            values: [...rawValues]
        }
        return SQLQuery.run(query)
    }

    /** Insert a new tag (unverified). */
    public static insertUnverifiedTag = async (tag: string, type?: string) => {
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "unverified tags" ("tag"${type ? `, "type"` : ""}) VALUES ($1${type ? `, $2` : ""}) ON CONFLICT DO NOTHING RETURNING "tag"`,
            values: [tag]
        }
        if (type) query.values?.push(type)
        const result = await SQLQuery.run(query)
        return !result.length
    }

    /** Bulk insert new tags (unverified). */
    public static bulkInsertUnverifiedTags = async (bulkTags: BulkTag[], noImageUpdate?: boolean) => {
        let tagValues = [] as string[]
        let rawValues = [] as string[]
        let valueArray = [] as string[] 
        let i = 1 
        for (let j = 0; j < bulkTags.length; j++) {
            if (!bulkTags[j].tag) continue
            if (tagValues.includes(bulkTags[j].tag)) continue
            tagValues.push(bulkTags[j].tag)
            valueArray.push(`($${i}, $${i + 1}, $${i + 2}, $${i + 3}, $${i + 4})`)
            rawValues.push(bulkTags[j].tag)
            rawValues.push(bulkTags[j].type)
            rawValues.push(bulkTags[j].description ?? "")
            rawValues.push(bulkTags[j].image ?? "")
            rawValues.push(bulkTags[j].imageHash ?? "")
            i += 5
        }
        if (!valueArray.length) return
        let valueQuery = `VALUES ${valueArray.join(", ")}`
        const query: QueryConfig = {
            text: functions.multiTrim(
                /*sql*/`INSERT INTO "unverified tags" ("tag", "type", "description", "image", "imageHash") ${valueQuery} 
                ON CONFLICT ("tag") DO UPDATE SET "type" = EXCLUDED."type"
                ${noImageUpdate ? "" : ", \"image\" = EXCLUDED.\"image\", \"imageHash\" = EXCLUDED.\"imageHash\""}`
            ),
            values: [...rawValues]
        }
        return SQLQuery.run(query)
    }

    /** Update a tag. */
    public static updateTag = async (tag: string, column: TagUpdateColumns, value: string | boolean | string[] | null) => {
        let whitelist = ["tag", "type", "image", "imageHash", "description", "updater", "updatedDate", "website", 
            "social", "twitter", "fandom", "wikipedia", "pixivTags", "danbooruTag", "featuredPost", "banned", "hidden", "r18"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
        text: /*sql*/`UPDATE "tags" SET "${column}" = $1 WHERE "tag" = $2`,
        values: [value, tag]
        }
        await SQLQuery.run(query)
    }
    
    /** Insert a new tag map. */
    public static insertTagMap = async (postID: string, tags: string[]) => {
        await SQLQuery.transaction(async () => {
            if (!tags.length) return

            const tagIDsQuery: QueryConfig = {
                text: `SELECT "tagID" FROM "tags" WHERE "tag" = ANY($1)`,
                values: [tags]
            }
            const tagRows = await SQLQuery.run(tagIDsQuery)
            if (!tagRows.length) return

            let i = 2
            let valueArray = [] as string[]
            const tagIDs: number[] = tagRows.map((row) => row.tagID)

            for (let j = 0; j < tagIDs.length; j++) {
                valueArray.push(`($1, $${i})`)
                i++
            }
            let valueQuery = `VALUES ${valueArray.join(", ")}`
            const query: QueryConfig = {
                text: /*sql*/`INSERT INTO "tag map" ("postID", "tagID") ${valueQuery} ON CONFLICT ("postID", "tagID") DO NOTHING`,
                values: [postID, ...tagIDs]
            }
            await SQLQuery.run(query)
        })
    }

    /** Delete tag map. */
    public static deleteTagMap = async (postID: string, tags: string[]) => {
        await SQLQuery.transaction(async () => {
            if (!tags.length) return

            const tagIdQuery: QueryConfig = {
                text: `SELECT "tagID" FROM "tags" WHERE "tag" = ANY($1)`,
                values: [tags]
            }
            const tagRows = await SQLQuery.run(tagIdQuery)
            if (!tagRows.length) return

            const tagIDs: number[] = tagRows.map((row) => row.tagID)
            const tagPlaceholders = tagIDs.map((value, index) => `$${index + 2}`).join(", ")

            const query: QueryConfig = {
                text: /*sql*/`DELETE FROM "tag map" WHERE "postID" = $1 AND "tagID" IN (${tagPlaceholders})`,
                values: [postID, ...tagIDs]
            }
            await SQLQuery.run(query)
        })
    }

    /** Insert a new tag map (unverified). */
    public static insertUnverifiedTagMap = async (postID: string, tags: string[]) => {
        if (!tags.length) return
        let i = 2
        let valueArray = [] as string[]
        for (let j = 0; j < tags.length; j++) {
            valueArray.push(`($1, $${i})`)
            i++
        }
        let valueQuery = `VALUES ${valueArray.join(", ")}`
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "unverified tag map" ("postID", "tag") ${valueQuery} ON CONFLICT ("postID", "tag") DO NOTHING`,
            values: [postID, ...tags]
        }
        await SQLQuery.run(query)
    }

    /** Delete tag map (unverified). */
    public static deleteUnverifiedTagMap = async (postID: string, tags: string[]) => {
        if (!tags.length) return
        const tagPlaceholders = tags.map((value, index) => `$${index + 2}`).join(", ")
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM "unverified tag map" WHERE "postID" = $1 AND "tag" IN (${tagPlaceholders})`,
            values: [postID, ...tags]
        }
        await SQLQuery.run(query)
    }

    /** Get tags. */
    public static tags = async (tags: string[]) => {
        let whereQuery = tags?.[0] ? `WHERE "tags".tag = ANY ($1)` : ""
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    WITH post_json AS (
                        SELECT posts.*, json_agg(DISTINCT images.*) AS images
                        FROM posts
                        JOIN images ON images."postID" = posts."postID"
                        GROUP BY posts."postID"
                    )
                    SELECT tags.*, 
                    COALESCE(json_agg(DISTINCT aliases.*) FILTER (WHERE aliases.alias IS NOT NULL), '[]'::json) AS aliases,
                    COALESCE(json_agg(DISTINCT implications.*) FILTER (WHERE implications.implication IS NOT NULL), '[]'::json) AS implications,
                    to_json((array_agg(post_json.*))[1]) AS "featuredPost"
                    FROM tags
                    LEFT JOIN post_json ON post_json."postID" = tags."featuredPost"
                    LEFT JOIN aliases ON aliases."tag" = tags."tag"
                    LEFT JOIN implications ON implications."tag" = tags."tag"
                    ${whereQuery}
                    GROUP BY "tags"."tagID"
            `)
        }
        if (tags?.[0]) query.values = [tags]
        const result = await SQLQuery.run(query, `tag/${tags.join("-")}`)
        return result as Promise<Tag[]>
    }



    /** Get aliases. */
    public static aliases = async (aliases: string[]) => {
        let whereQuery = aliases?.[0] ? `WHERE "aliases".alias = ANY ($1)` : ""
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT aliases.*
                    FROM aliases
                    ${whereQuery}
            `)
        }
        if (aliases?.[0]) query.values = [aliases]
        const result = await SQLQuery.run(query, `aliases/${aliases.join("-")}`)
        return result as Promise<Alias[]>
    }

    /** Get unverified tags. */
    public static unverifiedTags = async (tags: string[]) => {
        let whereQuery = tags?.[0] ? `WHERE "unverified tags".tag = ANY ($1)` : ""
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    WITH post_json AS (
                        SELECT posts.*, json_agg(DISTINCT images.*) AS images
                        FROM posts
                        JOIN images ON images."postID" = posts."postID"
                        GROUP BY posts."postID"
                    )
                    SELECT "unverified tags".*,
                    COALESCE(json_agg(DISTINCT "unverified aliases".*) FILTER (WHERE "unverified aliases".alias IS NOT NULL), '[]'::json) AS aliases,
                    COALESCE(json_agg(DISTINCT implications.*) FILTER (WHERE implications.implication IS NOT NULL), '[]'::json) AS implications,
                    to_json((array_agg(post_json.*))[1]) AS "featuredPost"
                    FROM "unverified tags"
                    LEFT JOIN post_json ON post_json."postID" = "unverified tags"."featuredPost"
                    LEFT JOIN "unverified aliases" ON "unverified aliases"."tag" = "unverified tags"."tag"
                    LEFT JOIN implications ON implications."tag" = "unverified tags"."tag"
                    ${whereQuery}
                    GROUP BY "unverified tags"."tagID"
            `)
        }
        if (tags?.[0]) query.values = [tags]
        const result = await SQLQuery.run(query)
        return result as Promise<Tag[]>
    }

    public static existingTags = async (tags: string[]) => {
        if (!tags.length) return [] as string[]
        const rows = await SQLQuery.run({
            text: `SELECT tag FROM tags WHERE tag = ANY($1::text[])`,
            values: [tags]
        })
        return rows.map((row: {tag: string}) => row.tag) as string[]
    }

    /** Get tag. */
    public static tag = async (tag?: string) => {
        if (!tag) return undefined
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    WITH post_json AS (
                        SELECT posts.*, json_agg(DISTINCT images.*) AS images
                        FROM posts
                        JOIN images ON images."postID" = posts."postID"
                        GROUP BY posts."postID"
                    )
                    SELECT tags.*, 
                    COALESCE(json_agg(DISTINCT aliases.*) FILTER (WHERE aliases.alias IS NOT NULL), '[]'::json) AS aliases,
                    COALESCE(json_agg(DISTINCT implications.*) FILTER (WHERE implications.implication IS NOT NULL), '[]'::json) AS implications,
                    to_json((array_agg(post_json.*))[1]) AS "featuredPost"
                    FROM tags
                    LEFT JOIN post_json ON post_json."postID" = tags."featuredPost"
                    LEFT JOIN aliases ON aliases."tag" = tags."tag"
                    LEFT JOIN implications ON implications."tag" = tags."tag"
                    WHERE "tags".tag = $1
                    GROUP BY "tags"."tagID"
            `),
            values: [tag]
        }
        const result = await SQLQuery.run(query, `tag/${tag}`)
        return result[0] as Promise<Tag | undefined>
    }

    /** Get tag counts. */
    public static tagCounts = async (tags: string[]) => {
        let whereQuery = tags?.[0] ? `WHERE "tags".tag = ANY($1)` : ""
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT "tags".tag, 
                    COALESCE(array_length("tag map posts"."posts", 1), 0) AS count,
                    "tags".type, "tags".image, "tags"."imageHash", 
                    "tags"."hidden", "tags"."r18", 
                    "tags"."social", "tags"."twitter", "tags"."website", 
                    "tags"."fandom", "tags"."wikipedia",
                    COALESCE(series_implications."seriesImplications", ARRAY[]::text[]) AS "seriesImplications"
                    FROM tags
                    LEFT JOIN "tag map posts" ON "tag map posts".tag = tags.tag
                    LEFT JOIN (
                        SELECT implications.tag,
                        array_agg(implications.implication ORDER BY implications.implication) AS "seriesImplications"
                        FROM implications
                        JOIN tags AS series ON series.tag = implications.implication
                        WHERE series.type = 'series'
                        GROUP BY implications.tag
                    ) AS series_implications ON series_implications.tag = tags.tag AND tags.type = 'character'
                    ${whereQuery}
                    ORDER BY count DESC
            `)
        }
        if (tags?.[0]) query.values = [tags]
        const result = await SQLQuery.run(query, `tag/count/${tags.join("-")}`)
        return result as Promise<TagCount[]>
    }

    /** Get related tags. */
    public static relatedTags = async (tag: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                SELECT json_agg(DISTINCT implications.tag) AS related FROM implications
                WHERE implications.implication = $1
                GROUP BY implications."implicationID"
            `),
            values: [tag]
        }
        const result = await SQLQuery.run(query, `tag/related${tag}`)
        return result.flatMap((r) => r.related ?? []) as Promise<string[]>
    }

    /** Delete tag. */
    public static deleteTag = async (tag: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM tags WHERE tags."tag" = $1`),
        values: [tag]
        }
        await SQLQuery.run(query)
    }

    /** Delete tag (unverified). */
    public static deleteUnverifiedTag = async (tag: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`DELETE FROM "unverified tags" WHERE "unverified tags"."tag" = $1`),
        values: [tag]
        }
        await SQLQuery.run(query)
    }

    /** Insert aliases. */
    public static bulkInsertAliases = async (tag: string, aliases: string[]) => {
        if (!aliases?.length) return
        const placeholders = aliases.map((_, index) => `($1, $${index + 2})`).join(", ")
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "aliases" ("tag", "alias") VALUES ${placeholders}`,
            values: [tag, ...aliases]
        }
        await SQLQuery.run(query)
    }

    /** Delete aliases. */
    public static bulkDeleteAliases = async (tag: string, aliases: string[]) => {
        if (!aliases?.length) return
        const placeholders = aliases.map((_, index) => `$${index + 2}`).join(", ")
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM "aliases" WHERE "tag" = $1 AND "alias" IN (${placeholders})`,
            values: [tag, ...aliases]
        }
        await SQLQuery.run(query)
    }

    /** Insert a new alias (unverified). */
    public static insertUnverifiedAlias = async (tag: string, alias: string) => {
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "unverified aliases" ("tag", "alias") VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING "tag"`,
            values: [tag, alias]
        }
        const result = await SQLQuery.run(query)
        return !result.length
    }

    /** Get alias. */
    public static alias = async (alias: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT aliases.*
                    FROM aliases
                    WHERE "aliases".alias = $1
            `),
            values: [alias]
        }
        const result = await SQLQuery.run(query, `tag/alias/${alias}`)
        return result[0] as Promise<Alias | undefined>
    }

    /** Bulk insert implications. */
    public static bulkInsertImplications = async (tag: string, implications: string[]) => {
        if (!implications?.length) return
        const placeholders = implications.map((_, index) => `($1, $${index + 2})`).join(", ")
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO implications ("tag", "implication") VALUES ${placeholders}`,
            values: [tag, ...implications]
        }
        await SQLQuery.run(query)
    }

    /** Bulk delete implications. */
    public static bulkDeleteImplications = async (tag: string, implications: string[]) => {
        if (!implications?.length) return
        const placeholders = implications.map((_, index) => `$${index + 2}`).join(", ")
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM implications WHERE "tag" = $1 AND "implication" IN (${placeholders})`,
            values: [tag, ...implications]
        }
        await SQLQuery.run(query)
    }

    /** Get implications. */
    public static implications = async (tag: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT implications.*
                    FROM implications
                    WHERE implications.tag = $1
            `),
            values: [tag]
        }
        const result = await SQLQuery.run(query, `tag/implications/${tag}`)
        return result as Promise<Implication[]>
    }

    /** Rename tag map. */
    public static renameTagMap = async (tag: string, newTag: string) => {
        if (tag === newTag) return
        const query: QueryConfig = {
            text: /*sql*/`
                WITH new_tag AS (
                    INSERT INTO "tags" ("tag")
                    VALUES ($1)
                    ON CONFLICT ("tag") DO NOTHING
                    RETURNING "tagID"
                ),
                old_tag AS (
                    SELECT "tagID" AS "oldTagID" FROM "tags" WHERE "tag" = $2
                ),
                resolved_tag AS (
                    SELECT COALESCE(
                        (SELECT "tagID" FROM new_tag),
                        (SELECT "tagID" FROM "tags" WHERE "tag" = $1)
                    ) AS "newTagID"
                ),
                moved AS (
                    DELETE FROM "tag map"
                    WHERE "tagID" = (SELECT "oldTagID" FROM old_tag)
                    RETURNING "postID"
                )
                INSERT INTO "tag map" ("postID", "tagID")
                SELECT moved."postID", resolved_tag."newTagID"
                FROM moved CROSS JOIN resolved_tag
                ON CONFLICT ("postID", "tagID") DO NOTHING
            `,
            values: [newTag, tag]
        }
        await SQLQuery.run(query)
    }

    /** Get tag posts. */
    public static tagPosts = async (tag: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    WITH post_json AS (
                        SELECT posts.*, json_agg(DISTINCT images.*) AS images, 
                        "tag map tags"."tags"
                        FROM posts
                        JOIN images ON posts."postID" = images."postID"
                        JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"
                        GROUP BY posts."postID", "tag map tags"."tags"
                    )
                    SELECT "tag map tags"."postID",
                    to_json((array_agg(post_json.*))[1]) AS post
                    FROM "tag map tags"
                    JOIN post_json ON post_json."postID" = "tag map tags"."postID"
                    WHERE "tag map tags".tags @> ARRAY[$1]
                    GROUP BY "tag map tags"."postID"
            `),
            values: [tag]
        }
        const result = await SQLQuery.run(query, `/tag/posts/${tag}`)
        return result.map((r) => r.post) as Promise<PostTagged[]>
    }

    /** Get tag from pixiv tag. */
    public static tagFromPixivTag = async (pixivTag: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT tags.*
                    FROM tags
                    WHERE "tags"."pixivTags" @> ARRAY[$1]
            `),
            values: [pixivTag]
        }
        const result = await SQLQuery.run(query, `tag/pixiv-tags/${pixivTag}`)
        return result[0] as Promise<MiniTag | undefined>
    }

    /** Insert alias history */
    public static insertAliasHistory = async (username: string, source: string, target: string, type: string, 
        affectedPosts: string[], sourceData: Tag | string, reason?: string | null) => {
        const now = new Date().toISOString()
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "alias history" ("user", "date", "source", "target", "type", "affectedPosts", "sourceData", 
            "reason") VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING "historyID"`,
            rowMode: "array",
            values: [username, now, source, target, type, affectedPosts, sourceData, reason]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete alias history */
    public static deleteAliasHistory = async (historyID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`DELETE FROM "alias history" WHERE "alias history"."historyID" = $1`),
            values: [historyID]
        }
        await SQLQuery.run(query)
    }

    /** Insert implication history */
    public static insertImplicationHistory = async (username: string, source: string, target: string, type: string, 
        affectedPosts: string[], reason?: string | null) => {
        const now = new Date().toISOString()
        const query: QueryArrayConfig = {
            text: /*sql*/`INSERT INTO "implication history" ("user", "date", "source", "target", "type", "affectedPosts", 
            "reason") VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING "historyID"`,
            rowMode: "array",
            values: [username, now, source, target, type, affectedPosts, reason]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete implication history */
    public static deleteImplicationHistory = async (historyID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`DELETE FROM "implication history" WHERE "implication history"."historyID" = $1`),
            values: [historyID]
        }
        await SQLQuery.run(query)
    }

    /** Get alias history ID */
    public static aliasHistoryID = async (historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT "alias history".*,
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user"
                FROM "alias history"
                LEFT JOIN users ON users."username" = "alias history"."user"
                WHERE "alias history"."historyID" = $1
            `),
            values: [historyID]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<AliasHistory | undefined>
    }

    /** Get implication history ID */
    public static implicationHistoryID = async (historyID: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT "implication history".*,
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user"
                FROM "implication history"
                LEFT JOIN users ON users."username" = "implication history"."user"
                WHERE "implication history"."historyID" = $1
            `),
            values: [historyID]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<ImplicationHistory | undefined>
    }

    /** Get alias/implication history */
    public static aliasImplicationHistory = async (offset?: number, limit?: number, search?: string) => {
        let i = 1
        let values = [] as (string | number)[]
        let searchValue = i
        let searchQuery = ""
        if (search) {
            values.push(search)
            searchQuery = "(" + `"history"."source" ILIKE '%' || $${searchValue} || '%' OR
            "history"."target" ILIKE '%' || $${searchValue} || '%' OR 
            "history"."type" ILIKE '%' || $${searchValue} || '%' ` + ")"
            i++
        }
        let limitValue = i
        if (limit) {
            values.push(limit)
            i++
        }
        if (offset) values.push(offset)
        const whereQueries = [searchQuery].filter(Boolean).join(" AND ")
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                WITH history AS NOT MATERIALIZED (
                    SELECT "historyID", "user", "date", "source", "target",
                    "type", "affectedPosts", "sourceData", "reason"
                    FROM "alias history"
                    UNION ALL
                    SELECT "historyID", "user", "date", "source", "target",
                    "type", "affectedPosts", NULL::jsonb AS "sourceData", "reason"
                    FROM "implication history"
                ),
                history_count AS (
                    SELECT COUNT(*) AS "historyCount" FROM history
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                ),
                history_page AS MATERIALIZED (
                    SELECT history.*
                    FROM history
                    ${whereQueries ? `WHERE ${whereQueries}` : ""}
                    ORDER BY history."date" DESC
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                )
                SELECT "history".*, history_count."historyCount",
                jsonb_build_object(
                    'username', users."username",
                    'role', users."role",
                    'premium', users."premium",
                    'banned', users."banned",
                    'deleted', users."deleted",
                    'imagePost', users."imagePost"
                ) AS "user"
                FROM history_page AS history
                CROSS JOIN history_count
                LEFT JOIN users ON users."username" = "history"."user"
                ORDER BY "history"."date" DESC
            `),
            values: []
        }
        if (values?.[0]) query.values = values
        const result = await SQLQuery.run(query, `tag/alias/history`)
        return result as Promise<AliasHistorySearch[]>
    }

    /** Get tags matching wildcard */
    public static wildcardTags = async (wildcard: string, type: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT tags.*, json_agg(DISTINCT implications.*) AS implications
                FROM tags
                LEFT JOIN implications ON implications."tag" = tags."tag"
                WHERE tags.tag ILIKE '%' || $1 || '%' AND tags.type = $2
                GROUP BY tags."tagID"
            `),
            values: [wildcard, type]
        }
        const result = await SQLQuery.run(query, `tag/wildcard/${wildcard}`)
        return result as Promise<Omit<Tag, "aliases" | "featuredPost">[]>
    }

    /** Insert tag group */
    public static insertTagGroup = async (postID: string, name: string) => {
        const query: QueryArrayConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "tag groups" ("postID", "name") VALUES ($1, $2) 
                ON CONFLICT ("postID", "name") 
                DO UPDATE SET "name" = EXCLUDED."name"  
                RETURNING "groupID"
            `),
            rowMode: "array",
            values: [postID, name]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete tag group */
    public static deleteTagGroup = async (postID: string, name: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                DELETE FROM "tag groups" WHERE "postID" = $1 AND "name" = $2
            `),
            values: [postID, name]
        }
        await SQLQuery.run(query)
    }

    /** Get tag group */
    public static tagGroup = async (postID: string, name: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                SELECT "tag groups".*,
                json_agg(DISTINCT "tags"."tag") AS tags
                FROM "tag groups" 
                LEFT JOIN "tag group map" ON "tag group map"."groupID" = "tag groups"."groupID"
                LEFT JOIN "tag map" ON "tag map"."mapID" = "tag group map"."tagMapID"
                LEFT JOIN "tags" ON "tag map"."tagID" = "tags"."tagID"
                WHERE "tag groups"."postID" = $1 AND "tag groups"."name" = $2
                GROUP BY "tag groups"."groupID"
            `),
            values: [postID, name]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<TagGroup | undefined>
    }

    /** Insert tag group map */
    public static insertTagGroupMap = async (groupID: string, postID: string, tags: string[]) => {
        await SQLQuery.transaction(async () => {
            const values = [] as string[]
            const valueArray = [] as string[]
            if (!tags.length) return

            const tagIDsQuery: QueryConfig = {
                text: `SELECT "tag map"."mapID", "tags"."tag"
                    FROM "tag map"
                    JOIN "tags" ON "tag map"."tagID" = "tags"."tagID"
                    WHERE "tag map"."postID" = $1 AND "tags"."tag" = ANY($2)`,
                values: [postID, tags]
            }

            const tagMapRows = await SQLQuery.run(tagIDsQuery)
            if (!tagMapRows.length) return

            tagMapRows.forEach((row, index) => {
                values.push(groupID, row.mapID)
                valueArray.push(`($${index * 2 + 1}, $${index * 2 + 2})`)
            })

            const query: QueryConfig = {
                text: functions.multiTrim(/*sql*/`
                    INSERT INTO "tag group map" ("groupID", "tagMapID")
                    VALUES ${valueArray.join(", ")}
                    ON CONFLICT DO NOTHING
                `),
                values
            }
            await SQLQuery.run(query)
        })
    }

    /** Delete tag group map */
    public static deleteTagGroupMap = async (groupID: string, postID: string, tags: string[]) => {
        await SQLQuery.transaction(async () => {
            const values = [] as string[]
            const valueArray = [] as string[]
            if (!tags.length) return

            const tagIDsQuery: QueryConfig = {
                text: `SELECT "tag map"."mapID", "tags"."tag"
                    FROM "tag map"
                    JOIN "tags" ON "tag map"."tagID" = "tags"."tagID"
                    WHERE "tag map"."postID" = $1 AND "tags"."tag" = ANY($2)`,
                values: [postID, tags]
            }

            const tagMapRows = await SQLQuery.run(tagIDsQuery)
            if (!tagMapRows.length) return

            const mapIDs = tagMapRows.map((row) => row.mapID)
            const placeholders = mapIDs.map((_, index) => `$${index + 2}`).join(", ")

            const query: QueryConfig = {
                text: functions.multiTrim(/*sql*/`
                    DELETE FROM "tag group map"
                    WHERE "groupID" = $1 AND "tagMapID" IN (${placeholders})
                `),
                values: [groupID, ...mapIDs]
            }
            await SQLQuery.run(query)
        })
    }

    /** Insert unverified tag group */
    public static insertUnverifiedTagGroup = async (postID: string, name: string) => {
        const query: QueryArrayConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "unverified tag groups" ("postID", "name") 
                VALUES ($1, $2) 
                ON CONFLICT ("postID", "name") 
                DO UPDATE SET "name" = EXCLUDED."name"
                RETURNING "groupID"
            `),
            rowMode: "array",
            values: [postID, name]
        }
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0])
    }

    /** Delete unverified tag group */
    public static deleteUnverifiedTagGroup = async (postID: string, name: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                DELETE FROM "unverified tag groups" 
                WHERE "postID" = $1 AND "name" = $2
            `),
            values: [postID, name]
        }
        await SQLQuery.run(query)
    }

    /** Get unverified tag group */
    public static unverifiedTagGroup = async (postID: string, name: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                SELECT "unverified tag groups".*,
                json_agg(DISTINCT "unverified tag map"."tag") AS tags
                FROM "unverified tag groups" 
                LEFT JOIN "unverified tag group map" 
                    ON "unverified tag group map"."groupID" = "unverified tag groups"."groupID"
                LEFT JOIN "unverified tag map" 
                    ON "unverified tag map"."mapID" = "unverified tag group map"."tagMapID"
                WHERE "unverified tag groups"."postID" = $1 AND "unverified tag groups"."name" = $2
                GROUP BY "unverified tag groups"."groupID"
            `),
            values: [postID, name]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<TagGroup | undefined>
    }

    /** Insert unverified tag group map */
    public static insertUnverifiedTagGroupMap = async (groupID: string, postID: string, tags: string[]) => {
        const values = [groupID, postID] as string[]
        const valueArray = [] as string[]
    
        tags.forEach((tag, index) => {
            const offset = index + 3
            values.push(tag)
            valueArray.push(`($1, (SELECT "unverified tag map"."mapID" FROM "unverified tag map" WHERE "unverified tag map"."postID" = $2 AND "unverified tag map".tag = $${offset}))`)
        })
    
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "unverified tag group map" ("groupID", "tagMapID")
                VALUES ${valueArray.join(", ")}
            `),
            values
        }
        await SQLQuery.run(query)
    }

    /** Delete unverified tag group map */
    public static deleteUnverifiedTagGroupMap = async (groupID: string, postID: string, tags: string[]) => {
        const values = [groupID, postID] as string[]
        const valueArray = [] as string[]

        tags.forEach((tag, index) => {
            const offset = index + 3
            values.push(tag)
            valueArray.push(`((SELECT "unverified tag map"."mapID" FROM "unverified tag map" WHERE "unverified tag map"."postID" = $2 AND "unverified tag map".tag = $${offset}))`)
        })

        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                DELETE FROM "unverified tag group map"
                WHERE "groupID" = $1 AND "tagMapID" IN (${valueArray.join(", ")})
            `),
            values
        }
        await SQLQuery.run(query)
    }

    public static deleteEmptyTagGroups = async (postID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                DELETE FROM "tag groups"
                WHERE "tag groups"."postID" = $1
                AND NOT EXISTS (
                    SELECT 1
                    FROM "tag group map"
                    JOIN "tag map" ON "tag map"."mapID" = "tag group map"."tagMapID"
                    WHERE "tag group map"."groupID" = "tag groups"."groupID"
                )
            `),
            values: [postID]
        }
        await SQLQuery.run(query)
    }

    public static deleteUnverifiedEmptyTagGroups = async (postID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                DELETE FROM "unverified tag groups"
                WHERE "unverified tag groups"."postID" = $1
                AND NOT EXISTS (
                    SELECT 1
                    FROM "unverified tag group map"
                    JOIN "unverified tag map" ON "unverified tag map"."mapID" = "unverified tag group map"."tagMapID"
                    WHERE "unverified tag group map"."groupID" = "unverified tag groups"."groupID"
                )
            `),
            values: [postID]
        }
        await SQLQuery.run(query)
    }

    public static tagReplaceMap = async () => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                SELECT json_object_agg(tags."danbooruTag", tags."tag") AS tag_map
                FROM tags
                WHERE tags."danbooruTag" IS NOT NULL
            `)
        }
        const result = await SQLQuery.run(query)
        return (result[0].tag_map ?? {}) as {[key: string]: string}
    }

    public static blockedTags = async () => {
        const query: QueryArrayConfig = {
            text: /*sql*/`SELECT "blocked tags"."tag" FROM "blocked tags"`,
            rowMode: "array"
        }
        const result = await SQLQuery.run(query)
        return result.flat(Infinity) as string[]
    }

    public static insertBlockedTag = async (tag: string) => {
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "blocked tags" ("tag") VALUES ($1) ON CONFLICT ("tag") DO NOTHING`,
            values: [tag]
        }
        await SQLQuery.run(query)
    }

    public static deleteBlockedTag = async (tag: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`DELETE FROM "blocked tags" WHERE "blocked tags"."tag" = $1`),
            values: [tag]
        }
        await SQLQuery.run(query)
    }
}