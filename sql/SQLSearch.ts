/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {QueryArrayConfig, QueryConfig} from "pg"
import SQLQuery from "./SQLQuery"
import functions from "../functions/Functions"
import {DeletedPost, PostSearch, PostFull, UnverifiedPost, TagCategorySearch, TagSearch, GroupSearch, ServerSession, PostRating} from "../types/Types"

export default class SQLSearch {
    public static tagOperators = (tags: string[] = [], i = 1, column = "\"tag map tags\".tags", pageFirst = false) => {
        let andTags = [] as string[]
        let orTags = [] as string[]
        let notTags = [] as string[]
        let notOrTags = [] as string[]
        let starTags = [] as string[]
        tags?.forEach((tag) => {
            if (tag.startsWith("+-")) {
                notOrTags.push(tag.replace("+-", ""))
            } else if (tag.startsWith("+")) {
                orTags.push(tag.replace("+", ""))
            } else if (tag.startsWith("-")) {
                notTags.push(tag.replace("-", ""))
            } else if (tag.startsWith("*")) {
                starTags.push(tag.replace("*", ""))
            } else {
                andTags.push(tag)
            }
        })
        let values = [] as (string | string[] | number | null)[]
        let tagQueryArray = [] as string[]
        if (andTags.length) {
            values.push(andTags)
            tagQueryArray.push(`${column} @> $${i}`)
            i++
        }
        if (orTags.length) {
            values.push(orTags)
            tagQueryArray.push(`${column} && $${i}`)
            i++
        }
        if (notTags.length) {
            values.push(notTags)
            tagQueryArray.push(`NOT ${column} @> $${i}`)
            i++
        }
        if (notOrTags.length) {
            values.push(notOrTags)
            tagQueryArray.push(`NOT ${column} && $${i}`)
            i++
        }
        if (starTags.length) {
            for (const starTag of starTags) {
                values.push(starTag)
                tagQueryArray.push(pageFirst ?
                    `${column} && ARRAY(SELECT tags.tag FROM tags WHERE tags.tag ~* $${i})` :
                    `EXISTS (SELECT 1 FROM unnest(${column}) AS tag WHERE tag ~* $${i})`)
                i++
            }
        }
        return {tagQuery: tagQueryArray.join(" AND "), values, i}
    }

    public static boilerplate = (options: {i?: number, tags?: string[], type?: string, rating?: string, style?: string, sort?: string, offset?: number,
        limit?: number, username?: string, showChildren?: boolean, withTags?: boolean, search?: string, favgroupOrder?: boolean, outerSort?: boolean,
        format?: string, condition?: string, intermLimit?: boolean, session?: ServerSession, pageFirst?: boolean, maxLimit?: number}) => {
        let {i, tags, search, type, rating, style, sort, offset, limit, username, withTags, showChildren,
        favgroupOrder, outerSort, format, condition, intermLimit, session, pageFirst} = options
        if (!i) i = 1
        let typeQuery = ""
        if (type === "image") typeQuery = `posts.type = 'image'`
        if (type === "animation") typeQuery = `posts.type = 'animation'`
        if (type === "video") typeQuery = `posts.type = 'video'`
        if (type === "comic") typeQuery = `posts.type = 'comic'`
        if (type === "audio") typeQuery = `posts.type = 'audio'`
        if (type === "model") typeQuery = `posts.type = 'model'`
        if (type === "live2d") typeQuery = `posts.type = 'live2d'`
        if (type === "mobile") typeQuery = `(posts.type = 'image' OR posts.type = 'comic')`
        if (type === "all" && !username) typeQuery = `(posts.type = 'image' OR posts.type = 'comic')`
        let ratingQuery = ""
        if (rating === "cute") ratingQuery = `posts.rating = 'cute'`
        if (rating === "sexy") ratingQuery = `posts.rating = 'sexy'`
        if (rating === "erotic") ratingQuery = `posts.rating = 'erotic'`
        if (rating === "lewd") ratingQuery = `posts.rating = 'lewd'`
        if (rating === "all") ratingQuery = `(posts.rating = 'cute' OR posts.rating = 'sexy' OR posts.rating = 'erotic')`
        if (rating === "all+l") ratingQuery = ``
        if (rating === "all" && !username) ratingQuery = `posts.rating = 'cute'`
        let styleQuery = ""
        if (style === "2d") styleQuery = `lower(posts.style) = '2d'`
        if (style === "3d") styleQuery = `lower(posts.style) = '3d'`
        if (style === "pixel") styleQuery = `posts.style = 'pixel'`
        if (style === "chibi") styleQuery = `posts.style = 'chibi'`
        if (style === "daki") styleQuery = `posts.style = 'daki'`
        if (style === "sketch") styleQuery = `posts.style = 'sketch'`
        if (style === "lineart") styleQuery = `posts.style = 'lineart'`
        if (style === "promo") styleQuery = `posts.style = 'promo'`
        if (style === "all") styleQuery = `NOT (posts.style = 'promo' OR posts.style = 'sketch' OR posts.style = 'lineart')`
        if (style === "all+s") styleQuery = ``
        let sortQuery = ""
        if (sort === "random") sortQuery = `ORDER BY random()`
        if (!sort || sort === "date") sortQuery = `ORDER BY posts."uploadDate" DESC`
        if (sort === "reverse date") sortQuery = `ORDER BY posts."uploadDate" ASC`
        if (sort === "viewDate") sortQuery = `ORDER BY "history"."viewDate" DESC`
        if (sort === "reverse viewDate") sortQuery = `ORDER BY "history"."viewDate" ASC`
        if (sort === "posted") sortQuery = `ORDER BY posts.posted DESC NULLS LAST`
        if (sort === "reverse posted") sortQuery = `ORDER BY posts.posted ASC NULLS LAST`
        if (sort === "cuteness") sortQuery = `ORDER BY "cuteness" DESC`
        if (sort === "reverse cuteness") sortQuery = `ORDER BY "cuteness" ASC`
        if (sort === "popularity") sortQuery = `ORDER BY "favoriteCount" DESC`
        if (sort === "reverse popularity") sortQuery = `ORDER BY "favoriteCount" ASC`
        if (sort === "variants") sortQuery = `ORDER BY "variantCount" DESC`
        if (sort === "reverse variants") sortQuery = `ORDER BY "variantCount" ASC`
        if (sort === "parent") sortQuery = `ORDER BY "hasChildren" DESC`
        if (sort === "reverse parent") sortQuery = `ORDER BY "hasChildren" ASC`
        if (sort === "child") sortQuery = `ORDER BY posts."parentID" DESC NULLS LAST`
        if (sort === "reverse child") sortQuery = `ORDER BY posts."parentID" ASC NULLS LAST`
        if (sort === "groups") sortQuery = `ORDER BY "isGrouped" DESC`
        if (sort === "reverse groups") sortQuery = `ORDER BY "isGrouped" ASC`
        if (sort === "tagcount") sortQuery = `ORDER BY "tagCount" DESC`
        if (sort === "reverse tagcount") sortQuery = `ORDER BY "tagCount" ASC`
        if (sort === "filesize") sortQuery = `ORDER BY "fileSize" DESC`
        if (sort === "reverse filesize") sortQuery = `ORDER BY "fileSize" ASC`
        if (sort === "aspectRatio") sortQuery = `ORDER BY "aspectRatio" DESC`
        if (sort === "reverse aspectRatio") sortQuery = `ORDER BY "aspectRatio" ASC`
        if (sort === "bookmarks") sortQuery = `ORDER BY posts.bookmarks DESC NULLS LAST`
        if (sort === "reverse bookmarks") sortQuery = `ORDER BY posts.bookmarks ASC NULLS LAST`
        if (sort === "favorites") sortQuery = `ORDER BY favorites."favoriteDate" DESC`
        if (sort === "reverse favorites") sortQuery = `ORDER BY favorites."favoriteDate" ASC`
        if (sort === "hidden") sortQuery = `ORDER BY posts.hidden DESC NULLS LAST`
        if (sort === "reverse hidden") sortQuery = `ORDER BY posts.hidden ASC NULLS LAST`
        if (sort === "locked") sortQuery = `ORDER BY posts.locked DESC NULLS LAST`
        if (sort === "reverse locked") sortQuery = `ORDER BY posts.locked ASC NULLS LAST`
        if (sort === "private") sortQuery = `ORDER BY posts.private DESC NULLS LAST`
        if (sort === "reverse private") sortQuery = `ORDER BY posts.private ASC NULLS LAST`
        let childQuery = showChildren ? "" : `posts."parentID" IS NULL`
        const tagFilter = SQLSearch.tagOperators(tags, i, "\"tag map tags\".tags", pageFirst)
        let {values} = tagFilter
        i = tagFilter.i
        let searchValue = i
        if (search) {
            values.push(search)
            i++
        }
        let countValues = structuredClone(values)
        let userValue = i
        if (username) {
            values.push(username)
            i++
        }
        let favoriteQuery = ""
        if (sort === "favorites" || sort === "reverse favorites") {
            favoriteQuery = `favorites."username" = $${userValue}`
            countValues.push(username ?? null)
        }
        let limitValue = i
        if (limit) {
            if (!Boolean(session?.apiKey)) {
                const maxLimit = options.maxLimit ?? 100
                if (Number(limit) > maxLimit) limit = maxLimit
            }
            values.push(limit)
            i++
        }
        let offsetValue = i
        if (offset) {
            values.push(offset)
            i++
        }
        let formatValue = i
        if (format) {
            values.push(format)
            i++
        }
        let tagQuery = tagFilter.tagQuery
        const whereQueries = [tagQuery, typeQuery, ratingQuery, styleQuery, childQuery, favoriteQuery, condition].filter(Boolean).join(" AND ")
        let includeTags = withTags || tagQuery || sort === "tagcount" || sort === "reverse tagcount"

        let hasFavorites = favoriteQuery || condition?.includes("favorites.")
        let countJSON = functions.multiTrim(/*sql*/`
            WITH post_json AS (
                SELECT posts."postID"
                FROM posts
                ${includeTags ? `JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"` : ""}
                ${hasFavorites ? `LEFT JOIN "favorites" ON posts."postID" = "favorites"."postID"` : ""}
                ${whereQueries ? `WHERE ${whereQueries}` : ""}
                ${!pageFirst ? `GROUP BY posts."postID" ${hasFavorites ? `, favorites."favoriteID"` : ""}` : ""}
            )`)

        const postJSON = pageFirst ? this.pageBoilerplate({whereQueries, includeTags: Boolean(includeTags), favoriteQuery,
            sort, username, userValue, limitValue, offsetValue, limit, offset}) : functions.multiTrim(/*sql*/`
            WITH image_json AS (
                SELECT *
                FROM images
                ${format ? `WHERE images."filename" LIKE '%' || $${formatValue}` : ""}
            ),
            post_json AS (
                SELECT posts.*, json_agg(DISTINCT image_json.*) AS images, 
                ${includeTags ? `"tag map tags"."tags",` : ""}
                ${includeTags ? `array_length("tag map tags"."tags", 1) AS "tagCount",` : ""}
                ${favgroupOrder ? `MIN("favgroup map"."order") AS order,` : ""} 
                MAX(DISTINCT COALESCE(image_json."size", 0) + COALESCE(image_json."upscaledSize", 0)) AS "fileSize",
                MAX(DISTINCT image_json."width")::float / MAX(DISTINCT image_json."height")::float AS "aspectRatio",
                COUNT(DISTINCT image_json."imageID") AS "variantCount",
                COUNT(DISTINCT favorites."username") AS "favoriteCount",
                ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness",
                CASE
                    WHEN COUNT("child posts"."childID") > 0 
                    THEN true ELSE false
                END AS "hasChildren",
                CASE 
                    WHEN COUNT("group map"."groupID") > 0 
                    THEN true ELSE false 
                END AS "isGrouped" 
                ${username ? `,
                CASE 
                    WHEN COUNT(favorites."username") FILTER (WHERE favorites."username" = $${userValue}) > 0 
                    THEN true ELSE false
                END AS favorited,
                MAX(favorites."favoriteDate") FILTER (WHERE favorites."username" = $${userValue}) AS "favoriteDate",
                CASE
                    WHEN COUNT("favgroup map"."favgroupID") FILTER (WHERE "favgroup map"."favgroupID" IN 
                    (SELECT "favgroupID" FROM "favgroups" WHERE "favgroups"."username" = $${userValue})) > 0 
                    THEN true ELSE false
                END AS favgrouped` : ""}
                FROM posts
                JOIN image_json ON posts."postID" = image_json."postID"
                ${includeTags ? `JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"` : ""}
                LEFT JOIN "favorites" ON posts."postID" = "favorites"."postID"
                LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
                LEFT JOIN "child posts" ON posts."postID" = "child posts"."parentID"
                LEFT JOIN "group map" ON posts."postID" = "group map"."postID"
                ${username || favgroupOrder ? `LEFT JOIN "favgroup map" ON posts."postID" = "favgroup map"."postID"` : ""}
                ${whereQueries ? `WHERE ${whereQueries}` : ""}
                GROUP BY posts."postID"
                ${includeTags ? `, "tag map tags"."tags"` : ""}
                ${favoriteQuery ? `, favorites."favoriteID"` : ""}
                ${!outerSort ? sortQuery : ""}
                ${intermLimit ? `${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${offsetValue}` : ""}` : ""}
            )`)

        return {postJSON, countJSON, values, countValues, searchValue, tagQuery, sortQuery, includeTags, limitValue, offsetValue, i, whereQueries}
    }

    /** Only loads requested search page. */
    private static pageBoilerplate = (options: {whereQueries: string, includeTags: boolean, favoriteQuery: string,
        sort?: string, username?: string, userValue: number, limitValue: number, offsetValue: number,
        limit?: number, offset?: number}) => {
        const {whereQueries, includeTags, favoriteQuery, sort, username, userValue, limitValue, offsetValue, limit, offset} = options
        const sortType = sort?.replace("reverse ", "") || "date"
        let rank = ""
        if (sortType === "random") rank = `random()`
        if (sortType === "gaze") rank = `-array_position($1::bigint[], posts."postID")`
        if (sortType === "date") rank = `posts."uploadDate"`
        if (sortType === "posted") rank = `posts.posted`
        if (sortType === "bookmarks") rank = `posts.bookmarks`
        if (sortType === "favorites") rank = `favorites."favoriteDate"`
        if (sortType === "popularity") rank = `(SELECT COUNT(DISTINCT favorites.username) FROM favorites WHERE favorites."postID" = posts."postID")`
        if (sortType === "cuteness") rank = `(SELECT ROUND(AVG(DISTINCT cuteness.cuteness)) FROM cuteness WHERE cuteness."postID" = posts."postID")`
        if (sortType === "variants") rank = `(SELECT COUNT(*) FROM images WHERE images."postID" = posts."postID")`
        if (sortType === "filesize") rank = `(SELECT MAX(COALESCE(images.size, 0) + COALESCE(images."upscaledSize", 0)) FROM images WHERE images."postID" = posts."postID")`
        if (sortType === "aspectRatio") rank = `(SELECT MAX(images.width)::float / MAX(images.height)::float FROM images WHERE images."postID" = posts."postID")`
        if (sortType === "parent") rank = `EXISTS (SELECT 1 FROM "child posts" WHERE "child posts"."parentID" = posts."postID")`
        if (sortType === "child") rank = `posts."parentID"`
        if (sortType === "groups") rank = `EXISTS (SELECT 1 FROM "group map" WHERE "group map"."postID" = posts."postID" AND "group map"."groupID" IS NOT NULL)`
        if (sortType === "tagcount") rank = `array_length("tag map tags".tags, 1)`
        if (sortType === "hidden") rank = `posts.hidden`
        if (sortType === "locked") rank = `posts.locked`
        if (sortType === "private") rank = `posts.private`

        let sortDirection = " DESC"
        if (sort?.startsWith("reverse ")) sortDirection = " ASC"
        if (sortType === "random") sortDirection = ""
        if (sortType === "posted" || sortType === "bookmarks" || sortType === "child" ||
            sortType === "hidden" || sortType === "locked" || sortType === "private") sortDirection += " NULLS LAST"
        const tieDirection = sortDirection.trim().startsWith("ASC") ? "ASC" : "DESC"
        const tagJoin = includeTags ? `JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"` : ""
        const favoritesJoin = favoriteQuery ? `JOIN favorites ON posts."postID" = favorites."postID"` : ""

        return functions.multiTrim(/*sql*/`
            WITH search_page AS MATERIALIZED (
                SELECT posts."postID", ${rank} AS "searchRank"
                FROM posts
                ${tagJoin}
                ${favoritesJoin}
                WHERE ${whereQueries ? `${whereQueries} AND` : ""}
                    EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID")
                ORDER BY "searchRank"${sortDirection}, posts."postID" ${tieDirection}
                ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"}
                ${offset ? `OFFSET $${offsetValue}` : ""}
            ), 
            post_json AS (
                SELECT posts.*, image_data.*, favorite_data.*, cuteness_data.*,
                    ${includeTags ? `"tag map tags".tags, array_length("tag map tags".tags, 1) AS "tagCount",` : ""}
                    EXISTS (SELECT 1 FROM "child posts" WHERE "child posts"."parentID" = posts."postID") AS "hasChildren",
                    EXISTS (SELECT 1 FROM "group map" WHERE "group map"."postID" = posts."postID" AND "group map"."groupID" IS NOT NULL) AS "isGrouped"
                    ${username ? `, EXISTS (
                        SELECT 1 FROM "favgroup map"
                        JOIN favgroups ON favgroups."favgroupID" = "favgroup map"."favgroupID"
                        WHERE "favgroup map"."postID" = posts."postID" AND favgroups.username = $${userValue}
                    ) AS favgrouped` : ""}
                FROM search_page
                JOIN posts ON posts."postID" = search_page."postID"
                ${tagJoin}
                CROSS JOIN LATERAL (
                    SELECT json_agg(images ORDER BY images."order", images."imageID") AS images,
                        MAX(COALESCE(images.size, 0) + COALESCE(images."upscaledSize", 0)) AS "fileSize",
                        MAX(images.width)::float / MAX(images.height)::float AS "aspectRatio",
                        COUNT(*) AS "variantCount"
                    FROM images WHERE images."postID" = posts."postID"
                ) image_data
                CROSS JOIN LATERAL (
                    SELECT COUNT(DISTINCT favorites.username) AS "favoriteCount"
                        ${username ? `,
                        COUNT(*) FILTER (WHERE favorites.username = $${userValue}) > 0 AS favorited,
                        MAX(favorites."favoriteDate") FILTER (WHERE favorites.username = $${userValue}) AS "favoriteDate"` : ""}
                    FROM favorites WHERE favorites."postID" = posts."postID"
                    ${favoriteQuery ? `AND ${favoriteQuery}` : ""}
                ) favorite_data
                CROSS JOIN LATERAL (
                    SELECT ROUND(AVG(DISTINCT cuteness.cuteness)) AS cuteness
                    FROM cuteness WHERE cuteness."postID" = posts."postID"
                ) cuteness_data
                ORDER BY search_page."searchRank"${sortDirection}, posts."postID" ${tieDirection}
            )
        `)
    }

    /** Get result count */
    public static count = async (countJSON: string, countValues: (string | number | string[] | null)[]) => {
        const query: QueryArrayConfig = {
            text: functions.multiTrim(/*sql*/`
                ${countJSON}
                SELECT COUNT(*) AS "postCount"
                FROM post_json
            `),
            rowMode: "array"
            }
        if (countValues?.[0]) query.values = countValues
        const result = await SQLQuery.run(query)
        return String(result.flat(Infinity)[0] ?? 0)
    }

    /** Search posts. */
    public static search = async (tags: string[], type: string, rating: string, style: string, sort: string, offset?: number, 
        limit?: number, withTags?: boolean, showChildren?: boolean, username?: string, session?: ServerSession) => {
        const {postJSON, countJSON, values, countValues} = 
        SQLQuery.search.boilerplate({tags, type, rating, style, sort, offset, 
        limit, username, withTags, showChildren, session, intermLimit: true, pageFirst: true})

        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            ${postJSON}
            SELECT post_json.* FROM post_json
        `)
        }
        if (values?.[0]) query.values = values
        let result = [] as PostSearch[]
        if (sort === "random" || sort === "favorites" || sort === "reverse favorites") {
            result = await SQLQuery.run(query)
        } else {
            result = await SQLQuery.run(query, `search/posts`)
        }
        if (!result.length) return result
        const count = await SQLQuery.search.count(countJSON, countValues)
        result.forEach((r) => r.postCount = count)
        return result
    }

    /** Search pixiv id. */
    public static searchPixivID = async (pixivID: string, type: string, rating: string, style: string, sort: string, 
        offset?: number, limit?: number, withTags?: boolean, showChildren?: boolean, username?: string, tags: string[] = []) => {
        let condition = `(posts."source" LIKE 'https://%pixiv.net/%/' || $1 OR posts."mirrors"::text LIKE 'https://%pixiv.net/%/' || $1)`
        const {postJSON, values, countJSON, countValues} =
        SQLQuery.search.boilerplate({tags, condition, i: 2, type, rating, style, sort, offset,
        limit, username, withTags, showChildren, intermLimit: true})
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                ${postJSON}
                SELECT post_json.*,
                COUNT(*) OVER() AS "postCount"
                FROM post_json
            `),
            values: [pixivID]
        }
        if (values?.[0]) query.values?.push(...values)
        let result = [] as PostSearch[]
        if (sort === "random" || sort === "favorites" || sort === "reverse favorites") {
            result = await SQLQuery.run(query)
        } else {
            result = await SQLQuery.run(query, `search/pixiv-id/${pixivID}`)
        }
        const count = await SQLQuery.search.count(countJSON, [pixivID, ...countValues])
        result.forEach((post) => post.postCount = count)
        return result
    }

    /** Search twitter id. */
    public static searchTwitterID = async (twitterID: string, type: string, rating: string, style: string, sort: string, 
        offset?: number, limit?: number, withTags?: boolean, showChildren?: boolean, username?: string, tags: string[] = []) => {
        let condition = `(posts."source" LIKE 'https://%x.com/%/status/' || $1 OR posts."source" LIKE 'https://%twitter.com/%/status/' || $1 
        OR posts."mirrors"::text LIKE 'https://%x.com/%/status/' || $1 OR posts."mirrors"::text LIKE 'https://%twitter.com/%/status/' || $1)`
        const {postJSON, values, countJSON, countValues} =
        SQLQuery.search.boilerplate({tags, condition, i: 2, type, rating, style, sort, offset,
        limit, username, withTags, showChildren, intermLimit: true})
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                ${postJSON}
                SELECT post_json.*,
                COUNT(*) OVER() AS "postCount"
                FROM post_json
            `),
            values: [twitterID]
        }
        if (values?.[0]) query.values?.push(...values)
        let result = [] as PostSearch[]
        if (sort === "random" || sort === "favorites" || sort === "reverse favorites") {
            result = await SQLQuery.run(query)
        } else {
            result = await SQLQuery.run(query, `search/twitter-id/${twitterID}`)
        }
        const count = await SQLQuery.search.count(countJSON, [twitterID, ...countValues])
        result.forEach((post) => post.postCount = count)
        return result
    }

    /** Search search. */
    public static searchSource = async (source: string, type: string, rating: string, style: string, sort: string, 
        offset?: number, limit?: number, withTags?: boolean, showChildren?: boolean, username?: string, negate?: boolean, tags: string[] = []) => {
        let condition = `(COALESCE(posts."source", '') LIKE '%' || $1 || '%' OR COALESCE(posts."mirrors"::text, '') LIKE '%' || $1 || '%')`
        if (negate) condition = `NOT ${condition}`
        const {postJSON, values, countJSON, countValues} =
        SQLQuery.search.boilerplate({tags, condition, i: 2, type, rating, style, sort, offset,
        limit, username, withTags, showChildren, intermLimit: true})
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                ${postJSON}
                SELECT post_json.*,
                COUNT(*) OVER() AS "postCount"
                FROM post_json
            `),
            values: [source]
        }
        if (values?.[0]) query.values?.push(...values)
        let result = [] as PostSearch[]
        if (sort === "random" || sort === "favorites" || sort === "reverse favorites") {
            result = await SQLQuery.run(query)
        } else {
            result = await SQLQuery.run(query, `search/source/${source}`)
        }
        const count = await SQLQuery.search.count(countJSON, [source, ...countValues])
        result.forEach((r) => r.postCount = count)
        return result
    }

    /** Search format. */
    public static searchFormat = async (format: string, type: string, rating: string, style: string, sort: string, offset?: number,
        limit?: number, withTags?: boolean, showChildren?: boolean, username?: string, negate = false, tags: string[] = []) => {
        let condition = `EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID" AND images.filename LIKE '%' || $1)`
        if (negate) condition = `NOT ${condition}`
        const {postJSON, countJSON, values, countValues} =
        SQLQuery.search.boilerplate({tags, i: 2, condition, format: negate ? undefined : format, type, rating, style, sort, offset,
        limit, username, withTags, showChildren, intermLimit: true})

        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            ${postJSON}
            SELECT post_json.*,
            COUNT(*) OVER() AS "postCount"
            FROM post_json
        `)
        }
        query.values = [format, ...values]
        let result = [] as PostSearch[]
        if (sort === "random" || sort === "favorites" || sort === "reverse favorites") {
            result = await SQLQuery.run(query)
        } else {
            result = await SQLQuery.run(query, `search/format/${format}`)
        }
        const count = await SQLQuery.search.count(countJSON, [format, ...countValues])
        result.forEach((r) => r.postCount = count)
        return result
    }

    public static searchPostIDs = async (postIDs: string[], tags: string[], type: string, rating: string, style: string,
        sort: string, offset?: number, limit?: number, withTags?: boolean, showChildren?: boolean, username?: string, maxLimit = 100) => {
        const {postJSON, countJSON, values, countValues} = SQLSearch.boilerplate({
            i: 2, condition: `posts."postID" = ANY ($1)`, tags, type, rating, style, sort,
            offset, limit, maxLimit, withTags, showChildren, username, intermLimit: true, pageFirst: true
        })
        const query: QueryConfig = {
            text: `${postJSON} SELECT post_json.* FROM post_json`,
            values: [postIDs, ...values]
        }
        const result = await SQLQuery.run(query) as PostSearch[]
        if (!result.length) return result
        const count = await SQLSearch.count(countJSON, [postIDs, ...countValues])
        result.forEach((post) => post.postCount = count)
        return result
    }

    /** Get posts. */
    public static posts = async (postIDs?: string[]) => {
        postIDs = postIDs?.filter((id) => String(id) !== "undefined")
        if (!postIDs?.length) return []
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT posts.*, json_agg(DISTINCT images.*) AS images, 
            COALESCE("tag map tags".tags, '{}') AS tags,
            COUNT(DISTINCT favorites."username") AS "favoriteCount",
            ROUND(AVG(DISTINCT cuteness."cuteness")) AS "cuteness"
            FROM posts
            JOIN images ON posts."postID" = images."postID"
            LEFT JOIN "tag map tags" ON posts."postID" = "tag map tags"."postID"
            LEFT JOIN "favorites" ON posts."postID" = "favorites"."postID"
            LEFT JOIN "cuteness" ON posts."postID" = "cuteness"."postID"
            ${postIDs ? "WHERE posts.\"postID\" = ANY ($1)" : ""}
            GROUP BY posts."postID", "tag map tags".tags
            `)
        }
        if (postIDs) query.values = [postIDs]
        const result = await SQLQuery.run(query, `search/posts/${postIDs.join("-")}`) as PostFull[]
        const order = new Map(postIDs.map((id, i) => [id, i]))
        return result.sort((a, b) => order.get(a.postID)! - order.get(b.postID)!)
    }

    /** Get deleted posts. */
    public static deletedPosts = async (search?: string, offset?: number, limit?: number) => {
        let whereQuery = `posts."deleted" IS TRUE`
        let i = 1
        if (search) {
            whereQuery += `AND (posts.title ILIKE '%' || $${i} || '%' OR posts."englishTitle" ILIKE '%' || $${i} || '%')`
            i++
        }
        let limitValue = i
        if (limit) {
            i++
        }
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH history_page AS MATERIALIZED (
                    SELECT posts.*, COUNT(*) OVER() AS "historyCount"
                    FROM posts
                    WHERE ${whereQuery}
                    AND EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID")
                    ORDER BY posts."postID"
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                )
                SELECT posts.*, image_json.images
                FROM history_page AS posts
                CROSS JOIN LATERAL (
                    SELECT json_agg(images.*) AS images
                    FROM images WHERE images."postID" = posts."postID"
                ) image_json
                ORDER BY posts."postID"
            `),
            values: []
        }
        if (search) query.values?.push(search.toLowerCase())
        if (limit) query.values?.push(limit)
        if (offset) query.values?.push(offset)
        const result = await SQLQuery.run(query, `search/posts/deleted`)
        return result as Promise<DeletedPost[]>
    }

    /** Get posts (unverified). */
    public static unverifiedPosts = async (offset?: number) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified posts".*, json_agg(DISTINCT "unverified images".*) AS images, 
            json_agg(DISTINCT "unverified tag map".tag) AS tags,
            COUNT(*) OVER() AS "postCount"
            FROM "unverified posts"
            JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            WHERE "unverified posts"."originalID" IS NULL AND "unverified posts"."deleted" IS NOT TRUE
            GROUP BY "unverified posts"."postID"
            ORDER BY "unverified posts"."uploadDate" DESC
            LIMIT 100 ${offset ? `OFFSET $1` : ""}
            `)
        }
        if (offset) query.values = [offset]
        const result = await SQLQuery.run(query)
        return result as Promise<UnverifiedPost[]>
    }

    /** Get deleted posts (unverified). */
    public static deletedUnverifiedPosts = async (offset?: number) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified posts".*, json_agg(DISTINCT "unverified images".*) AS images, 
            json_agg(DISTINCT "unverified tag map".tag) AS tags,
            COUNT(*) OVER() AS "postCount"
            FROM "unverified posts"
            JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            WHERE "unverified posts"."deleted" IS TRUE
            GROUP BY "unverified posts"."postID"
            ORDER BY "unverified posts"."uploadDate" DESC
            ${offset ? `LIMIT 100 OFFSET $1` : ""}
            `)
        }
        if (offset) query.values = [offset]
        const result = await SQLQuery.run(query)
        return result as Promise<UnverifiedPost[]>
    }

    /** Get posts by user (unverified). */
    public static unverifiedUserPosts = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified posts".*, json_agg(DISTINCT "unverified images".*) AS images, 
            json_agg(DISTINCT "unverified tag map".tag) AS tags,
            COUNT(*) OVER() AS "postCount"
            FROM "unverified posts"
            JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            WHERE "originalID" IS NULL AND "unverified posts"."uploader" = $1 AND "unverified posts"."deleted" IS NOT TRUE
            GROUP BY "unverified posts"."postID"
            ORDER BY "unverified posts"."uploadDate" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result as Promise<UnverifiedPost[]>
    }

    /** Get deleted posts by user (unverified). */
    public static deletedUnverifiedUserPosts = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified posts".*, json_agg(DISTINCT "unverified images".*) AS images, 
            json_agg(DISTINCT "unverified tag map".tag) AS tags,
            COUNT(*) OVER() AS "postCount"
            FROM "unverified posts"
            JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            WHERE "originalID" IS NULL AND "unverified posts"."uploader" = $1 AND "unverified posts"."deleted" IS TRUE
            GROUP BY "unverified posts"."postID"
            ORDER BY "unverified posts"."uploadDate" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result as Promise<UnverifiedPost[]>
    }

    /** Get post edits (unverified). */
    public static unverifiedPostEdits = async (offset?: number) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified posts".*, json_agg(DISTINCT "unverified images".*) AS images, 
            json_agg(DISTINCT "unverified tag map".tag) AS tags,
            COUNT(*) OVER() AS "postCount"
            FROM "unverified posts"
            JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            WHERE "originalID" IS NOT NULL AND "isNote" IS NOT TRUE
            GROUP BY "unverified posts"."postID"
            ORDER BY "unverified posts"."uploadDate" DESC
            LIMIT 100 ${offset ? `OFFSET $1` : ""}
            `)
        }
        if (offset) query.values = [offset]
        const result = await SQLQuery.run(query)
        return result as Promise<UnverifiedPost[]>
    }

    /** Get post edits by user (unverified). */
    public static unverifiedUserPostEdits = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "unverified posts".*, json_agg(DISTINCT "unverified images".*) AS images, 
            json_agg(DISTINCT "unverified tag map".tag) AS tags,
            COUNT(*) OVER() AS "postCount"
            FROM "unverified posts"
            JOIN "unverified images" ON "unverified posts"."postID" = "unverified images"."postID"
            JOIN "unverified tag map" ON "unverified posts"."postID" = "unverified tag map"."postID"
            WHERE "originalID" IS NOT NULL AND "isNote" IS NOT TRUE AND "unverified posts"."updater" = $1
            GROUP BY "unverified posts"."postID"
            ORDER BY "unverified posts"."uploadDate" DESC
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result as Promise<UnverifiedPost[]>
    }

    /** Tag category search */
    public static tagCategory = async (category: string, sort: string, search?: string, limit?: number, offset?: number,
        session?: ServerSession, rating?: PostRating) => {
        let i = 1
        const values = [] as (string | number)[]
        if (category === "artists") {
            values.push("artist")
            i++
        }
        if (category === "characters") {
            values.push("character")
            i++
        }
        if (category === "series") {
            values.push("series")
            i++
        }

        const whereQueries = [`tags.type = $1`]
        if (category === "artists") whereQueries.push(`tags.tag <> 'unknown-artist'`)
        if (category === "characters") whereQueries.push(`tags.tag NOT IN ('original', 'unknown-character')`)
        if (category === "series") whereQueries.push(`tags.tag NOT IN ('no-series', 'unknown-series')`)
        if (search) {
            whereQueries.push(`lower(tags.tag) LIKE $${i} || '%'`)
            values.push(search.toLowerCase())
            i++
        }
        const whereQuery = `WHERE ${whereQueries.join(" AND ")}`
        const limitValue = i
        if (limit !== undefined) {
            values.push(Math.min(Number(limit), 25))
            i++
        }
        const offsetValue = i
        if (offset !== undefined) {
            values.push(Number(offset))
            i++
        }

        const postQueries = [`posts.style NOT IN ('sketch', 'lineart')`, `posts.deleted IS NOT TRUE`]
        if (!session?.showR18) postQueries.push(`posts.rating != 'lewd'`)
        if (!session?.username) {
            postQueries.push(`posts.rating = 'cute'`)
        } else if (rating) {
            postQueries.push(functions.post.isR18(rating) ? `posts.rating = 'lewd'` : `posts.rating != 'lewd'`)
        }

        let sortQuery = ""
        if (sort === "random") sortQuery = `ORDER BY random()`
        if (sort === "cuteness") sortQuery = `ORDER BY "cuteness" DESC`
        if (sort === "reverse cuteness") sortQuery = `ORDER BY "cuteness" ASC`
        if (sort === "posts") sortQuery = `ORDER BY "postCount" DESC`
        if (sort === "reverse posts") sortQuery = `ORDER BY "postCount" ASC`
        if (sort === "alphabetic") sortQuery = `ORDER BY tags.tag ASC`
        if (sort === "reverse alphabetic") sortQuery = `ORDER BY tags.tag DESC`
        const sortCuteness = sort.includes("cuteness")
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH ${sortCuteness ? `post_scores AS (
                    SELECT tags."tagID", posts."postID", ROUND(AVG(cuteness.cuteness)) AS cuteness
                    FROM tags
                    JOIN "tag map" ON "tag map"."tagID" = tags."tagID"
                    JOIN posts ON posts."postID" = "tag map"."postID"
                    JOIN cuteness ON cuteness."postID" = posts."postID"
                    ${whereQuery} AND posts.style NOT IN ('sketch', 'lineart') AND posts.deleted IS NOT TRUE
                    GROUP BY tags."tagID", posts."postID"
                ),
                category_scores AS (
                    SELECT post_scores."tagID", ROUND(AVG(post_scores.cuteness)) AS cuteness
                    FROM post_scores
                    GROUP BY post_scores."tagID"
                ),` : ""}
                category_tags AS (
                    SELECT tags.*, COALESCE(array_length("tag map posts".posts, 1), 0) AS "postCount",
                        ${sortCuteness ? `category_scores.cuteness` : `NULL::numeric AS cuteness`}
                    FROM tags
                    LEFT JOIN "tag map posts" ON "tag map posts".tag = tags.tag
                    ${sortCuteness ? `LEFT JOIN category_scores ON category_scores."tagID" = tags."tagID"` : ""}
                    ${whereQuery}
                ),
                selected_tags AS MATERIALIZED (
                    SELECT tags.*, COUNT(*) OVER() AS "tagCount", ROW_NUMBER() OVER(${sortQuery}) AS "sortOrder"
                    FROM category_tags tags
                    ${sortQuery}
                    ${limit !== undefined ? `LIMIT $${limitValue}` : "LIMIT 25"}
                    ${offset !== undefined ? `OFFSET $${offsetValue}` : ""}
                )
                SELECT tags."tagID", tags.tag, tags.type, tags.image, tags."imageHash",
                    tags.website, tags.social, tags.twitter, tags.fandom, tags.wikipedia,
                    tags."postCount", tags."tagCount", COALESCE(tags.cuteness, previews.cuteness) AS cuteness,
                    COALESCE(previews.posts, '[]'::json) AS posts
                FROM selected_tags tags
                LEFT JOIN LATERAL (
                    WITH preview AS (
                        SELECT posts.* FROM "tag map"
                        JOIN posts ON posts."postID" = "tag map"."postID"
                        WHERE "tag map"."tagID" = tags."tagID" AND ${postQueries.join(" AND ")}
                            AND EXISTS (SELECT 1 FROM images WHERE images."postID" = posts."postID")
                        ORDER BY "tag map"."postID" DESC
                        LIMIT 100
                    ),
                    image_json AS (
                        SELECT images."postID", json_agg(images ORDER BY images."order", images."imageID") AS images
                        FROM images
                        JOIN preview ON preview."postID" = images."postID"
                        GROUP BY images."postID"
                    ),
                    post_scores AS (
                        SELECT cuteness."postID", ROUND(AVG(cuteness.cuteness)) AS cuteness
                        FROM cuteness
                        JOIN preview ON preview."postID" = cuteness."postID"
                        GROUP BY cuteness."postID"
                    ),
                    post_json AS (
                        SELECT preview.*, image_json.images, post_scores.cuteness
                        FROM preview
                        JOIN image_json ON image_json."postID" = preview."postID"
                        LEFT JOIN post_scores ON post_scores."postID" = preview."postID"
                    )
                    SELECT json_agg(post_json ORDER BY post_json."postID" DESC) AS posts,
                        ROUND(AVG(post_json.cuteness)) AS cuteness
                    FROM post_json
                ) previews ON TRUE
                ORDER BY tags."sortOrder"
            `),
            values
        }
        return SQLQuery.run(query, "search/tagCategory") as Promise<TagCategorySearch[]>
    }

    /** Tag search */
    public static tagSearch = async (search: string, sort: string, type?: string, limit?: number, offset?: number, 
        session?: ServerSession) => {
        let whereArray = [] as string[]
        let values = [] as (string | number)[]
        let i = 1
        if (search) {
            whereArray.push(`(lower(tags.tag) LIKE '%' || $${i} || '%'
            OR EXISTS (SELECT 1 FROM aliases WHERE aliases.tag = "tags".tag 
            AND lower(aliases.alias) LIKE '%' || $1 || '%')
            OR EXISTS (SELECT 1 FROM implications WHERE implications.tag = "tags".tag
            AND lower(implications.implication) LIKE '%' || $1 || '%'))`)
            values.push(search.toLowerCase())
            i++
        }
        if (type === "all") type = undefined
        if (type) {
            if (type === "tags") {
                whereArray.push(`(tags.type = 'appearance' OR tags.type = 'outfit' OR 
                tags.type = 'accessory' OR tags.type = 'scenery' OR tags.type = 'action' 
                OR tags.type = 'tag')`)
            } else {
                whereArray.push(`tags.type = $${i}`)
                values.push(type)
                i++
            }
        }
        let limitValue = i
        if (limit) {
            if (!Boolean(session?.apiKey)) {
                if (Number(limit) > 200) limit = 200
            }
            values.push(limit)
            i++
        }
        let whereQuery = whereArray.length ? `WHERE ${whereArray.join(" AND ")}` : ""
        let sortQuery = ""
        if (sort === "random") sortQuery = `ORDER BY random()`
        if (sort === "date") sortQuery = `ORDER BY tags."updatedDate" DESC`
        if (sort === "reverse date") sortQuery = `ORDER BY tags."updatedDate" ASC`
        if (sort === "alphabetic") sortQuery = `ORDER BY tags.tag ASC`
        if (sort === "reverse alphabetic") sortQuery = `ORDER BY tags.tag DESC`
        if (sort === "posts") sortQuery = `ORDER BY "postCount" DESC`
        if (sort === "reverse posts") sortQuery = `ORDER BY "postCount" ASC`
        if (sort === "image") sortQuery = `ORDER BY "variantCount" DESC`
        if (sort === "reverse image") sortQuery = `ORDER BY "variantCount" ASC`
        if (sort === "aliases") sortQuery = `ORDER BY "aliasCount" DESC`
        if (sort === "reverse aliases") sortQuery = `ORDER BY "aliasCount" ASC`
        if (sort === "length") sortQuery = `ORDER BY LENGTH(tags.tag) ASC`
        if (sort === "reverse length") sortQuery = `ORDER BY LENGTH(tags.tag) DESC`
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    WITH paged_tags AS MATERIALIZED (
                        SELECT tags.*, COUNT(*) OVER() AS "tagCount",
                        COALESCE(array_length("tag map posts"."posts", 1), 0) AS "postCount",
                        CASE WHEN tags."image" IS NULL THEN 0 ELSE 1 END::bigint AS "variantCount",
                        (SELECT COUNT(DISTINCT aliases.alias) FROM aliases WHERE aliases.tag = tags.tag) AS "aliasCount"
                        FROM tags
                        LEFT JOIN "tag map posts" ON "tag map posts"."tag" = tags."tag"
                        ${whereQuery}
                        ${sortQuery}
                        ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                    )
                    SELECT tags.*, alias_json.aliases, implication_json.implications
                    FROM paged_tags AS tags
                    CROSS JOIN LATERAL (
                        SELECT COALESCE(json_agg(aliases.*) FILTER (WHERE aliases.alias IS NOT NULL), '[]'::json) AS aliases
                        FROM aliases WHERE aliases.tag = tags.tag
                    ) alias_json
                    CROSS JOIN LATERAL (
                        SELECT COALESCE(json_agg(implications.*) FILTER (WHERE implications.implication IS NOT NULL), '[]'::json) AS implications
                        FROM implications WHERE implications.tag = tags.tag
                    ) implication_json
                    ${sortQuery}
            `)
        }
        if (offset) values.push(offset)
        if (values?.[0]) query.values = values
        if (sort === "random") {
            return SQLQuery.run(query) as Promise<TagSearch[]>
        } else {
            return SQLQuery.run(query, `search/tags`) as Promise<TagSearch[]>
        }
    }

    /** Tag social search */
    public static tagSocialSearch = async (social: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT tags.*, 
                    COALESCE(json_agg(DISTINCT aliases.*) FILTER (WHERE aliases.alias IS NOT NULL), '[]'::json) AS aliases,
                    COALESCE(json_agg(DISTINCT implications.*) FILTER (WHERE implications.implication IS NOT NULL), '[]'::json) AS implications,
                    COUNT(*) OVER() AS "tagCount",
                    COUNT("tag map posts".posts) AS "postCount", 
                    COUNT(DISTINCT tags."image") AS "variantCount", 
                    COUNT(DISTINCT aliases."alias") AS "aliasCount"
                    FROM tags
                    LEFT JOIN aliases ON aliases."tag" = tags."tag"
                    LEFT JOIN implications ON implications."tag" = tags."tag"
                    JOIN "tag map posts" ON "tag map posts"."tag" = tags."tag"
                    AND (tags.social LIKE '%' || $1 || '%' OR tags.twitter LIKE '%' || $1 || '%'
                    OR tags.website LIKE '%' || $1 || '%' OR tags.fandom LIKE '%' || $1 || '%'
                    OR tags.wikipedia LIKE '%' || $1 || '%')
                    GROUP BY "tags"."tagID"
            `),
            values: [social]
        }
        return SQLQuery.run(query, `search/tags/social`) as Promise<TagSearch[]>
    }

    /** Group search. */
    public static groupSearch = async (search: string, sort: string, rating: string, limit?: number, 
        offset?: number, username?: string, session?: ServerSession, titleSearch = search) => {
        let ratingQuery = ""
        if (rating === "cute") ratingQuery = `groups.rating = 'cute'`
        if (rating === "sexy") ratingQuery = `groups.rating = 'sexy'`
        if (rating === "erotic") ratingQuery = `groups.rating = 'erotic'`
        if (rating === "lewd") ratingQuery = `groups.rating = 'lewd'`
        if (rating === "all") ratingQuery = `(groups.rating = 'cute' OR groups.rating = 'sexy' OR groups.rating = 'erotic')`
        if (rating === "all" && !username) ratingQuery = `groups.rating = 'cute'`
        const tags = search.trim().split(/\s+/g).filter(Boolean)
        const tagFilter = SQLSearch.tagOperators(tags, 1, "group_tags.tags")
        let searchQuery = tagFilter.tagQuery
        let {values, i} = tagFilter
        if (titleSearch.trim()) {
            values.push(titleSearch.trim().toLowerCase())
            searchQuery = `(${searchQuery ? `${searchQuery} OR ` : ""}lower(groups."name") LIKE '%' || $${i} || '%')`
            i++
        }
        let limitValue = i
        if (limit) {
            if (!Boolean(session?.apiKey)) {
                if (Number(limit) > 100) limit = 100
            }
            values.push(limit)
            i++
        }
        if (offset) values.push(offset)
        let sortQuery = ""
        if (sort === "random") sortQuery = `ORDER BY random()`
        if (sort === "date") sortQuery = `ORDER BY groups."createDate" DESC`
        if (sort === "reverse date") sortQuery = `ORDER BY groups."createDate" ASC`
        if (sort === "posts") sortQuery = `ORDER BY "postCount" DESC`
        if (sort === "reverse posts") sortQuery = `ORDER BY "postCount" ASC`
        const whereQueries = [ratingQuery, searchQuery].filter(Boolean).join(" AND ")
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH paged_groups AS MATERIALIZED (
                    SELECT groups.*, COUNT(*) OVER() AS "groupCount", COUNT(*) AS "postCount"
                    FROM groups
                    JOIN "group map" ON "group map"."groupID" = groups."groupID"
                    ${tags.length ? `CROSS JOIN LATERAL (
                        SELECT COALESCE(array_agg(DISTINCT tag), ARRAY[]::text[]) AS tags
                        FROM "group map" AS group_posts
                        JOIN "tag map tags" ON "tag map tags"."postID" = group_posts."postID"
                        CROSS JOIN LATERAL unnest("tag map tags".tags) AS tag
                        WHERE group_posts."groupID" = groups."groupID"
                    ) AS group_tags` : ""}
                    WHERE EXISTS (SELECT 1 FROM images WHERE images."postID" = "group map"."postID")
                    ${whereQueries ? `AND ${whereQueries}` : ""}
                    GROUP BY groups."groupID"
                    ${sortQuery}
                    ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${i}` : ""}
                )
                SELECT groups.*, group_json.posts
                FROM paged_groups AS groups
                CROSS JOIN LATERAL (
                    WITH image_json AS (
                        SELECT images."postID", json_agg(images.*) AS images
                        FROM images
                        JOIN "group map" ON "group map"."postID" = images."postID"
                        WHERE "group map"."groupID" = groups."groupID"
                        GROUP BY images."postID"
                    ),
                    post_json AS (
                        SELECT posts.*, "group map"."order", image_json.images
                        FROM "group map"
                        JOIN posts ON posts."postID" = "group map"."postID"
                        JOIN image_json ON image_json."postID" = posts."postID"
                        WHERE "group map"."groupID" = groups."groupID"
                    )
                    SELECT json_agg(post_json.* ORDER BY post_json."order" ASC) AS posts
                    FROM post_json
                ) group_json
                ${sortQuery}
            `),
            values: []
        }
        if (values?.[0]) query.values = values
        const result = await SQLQuery.run(query)
        return result as Promise<GroupSearch[]>
    }
}
