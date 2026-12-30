/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {QueryArrayConfig, QueryConfig} from "pg"
import SQLQuery from "./SQLQuery"
import functions from "../functions/Functions"
import {Group, GroupPosts, GroupPost, PostSearchOrdered, GroupUpdateColumns} from "../types/Types"

export default class SQLGroup {
    /** Get group. */
    public static group = async (slug: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, "group map"."order", json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    JOIN "group map" ON "group map"."postID" = posts."postID"
                    GROUP BY posts."postID", "group map"."order"
                )
                SELECT groups.*, json_agg(post_json.* ORDER BY post_json."order" ASC) AS posts,
                COUNT(DISTINCT post_json."postID") AS "postCount"
                FROM "group map"
                JOIN groups ON groups."groupID" = "group map"."groupID"
                JOIN post_json ON post_json."postID" = "group map"."postID"
                WHERE groups."slug" = $1
                GROUP BY groups."groupID"
            `),
            values: [slug]
        }
        const result = await SQLQuery.run(query, "group/group")
        return result[0] as Promise<GroupPosts | undefined>
    }

    /** Get groups. */
    public static groups = async (slugs: string[]) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, "group map"."order", json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    JOIN "group map" ON "group map"."postID" = posts."postID"
                    GROUP BY posts."postID", "group map"."order"
                )
                SELECT groups.*, json_agg(post_json.* ORDER BY post_json."order" ASC) AS posts,
                COUNT(DISTINCT post_json."postID") AS "postCount"
                FROM "group map"
                JOIN groups ON groups."groupID" = "group map"."groupID"
                JOIN post_json ON post_json."postID" = "group map"."postID"
                WHERE groups."slug" = ANY($1)
                GROUP BY groups."groupID"
            `),
            values: [slugs]
        }
        const result = await SQLQuery.run(query, "group/groups")
        return result as Promise<GroupPosts[]>
    }

    /** Get post groups. */
    public static postGroups = async (postID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                WITH post_json AS (
                    SELECT posts.*, "group map"."order", json_agg(DISTINCT images.*) AS images
                    FROM posts
                    JOIN images ON images."postID" = posts."postID"
                    JOIN "group map" ON "group map"."postID" = posts."postID"
                    GROUP BY posts."postID", "group map"."order"
                )
                SELECT groups.*, json_agg(post_json.* ORDER BY post_json."order" ASC) AS posts,
                COUNT(DISTINCT post_json."postID") AS "postCount"
                FROM "group map"
                JOIN groups ON groups."groupID" = "group map"."groupID"
                JOIN post_json ON post_json."postID" = "group map"."postID"
                WHERE "group map"."groupID" IN (
                    SELECT "group map"."groupID" FROM "group map" WHERE "group map"."postID" = $1
                )
                GROUP BY groups."groupID"
            `),
            values: [postID]
        }
        const result = await SQLQuery.run(query, "group/postGroups")
        return result as Promise<GroupPosts[]>
    }

    /** Get groups with no post. */
    public static postlessGroups = async (names: string[]) => {
        let whereQuery = names?.[0] ? `WHERE groups."name" = ANY ($1)` : ""
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                    SELECT groups.*
                    FROM groups
                    ${whereQuery}
                    GROUP BY groups."groupID"
            `)
        }
        if (names?.[0]) query.values = [names]
        const result = await SQLQuery.run(query, `group/${names.join("-")}`)
        return result as Promise<Group[]>
    }

    /** Insert group. */
    public static insertGroup = async (creator: string, name: string, slug: string, rating: string) => {
        const now = new Date().toISOString()
        const query: QueryArrayConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO groups ("name", "slug", "rating", "creator", "createDate", "updater", "updatedDate")
                VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT ("name") DO NOTHING RETURNING "groupID"
            `),
            rowMode: "array",
            values: [name, slug, rating, creator, now, creator, now]
        }
        const result = await SQLQuery.run(query)
        return result[0]?.[0] as string | undefined
    }

    /** Update group name and description. */
    public static updateGroupName = async (groupID: string, updater: string, name: string, slug: string, description: string) => {
        const now = new Date().toISOString()
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                UPDATE groups SET "name" = $1, "slug" = $2, "description" = $3, "updater" = $4, "updatedDate" = $5 WHERE "groupID" = $6
            `),
            values: [name, slug, description, updater, now, groupID]
        }
        await SQLQuery.run(query)
    }

    /** Update group. */
    public static updateGroup = async (groupID: string, column: GroupUpdateColumns, value: string | boolean) => {
        let whitelist = ["name", "slug", "rating", "description", "updater", "updatedDate"]
        if (!whitelist.includes(column)) {
            return Promise.reject(`Invalid column: ${column}`)
        }
        const query: QueryConfig = {
            text: /*sql*/`UPDATE groups SET "${column}" = $1 WHERE "groupID" = $2`,
            values: [value, groupID]
        }
        await SQLQuery.run(query)
    }

    /** Delete group. */
    public static deleteGroup = async (groupID: string) => {
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM groups WHERE groups."groupID" = $1`,
            values: [groupID]
        }
        await SQLQuery.run(query)
    }

    /** Get group post. */
    public static groupPost = async (groupID: string, postID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                SELECT * FROM "group map"
                WHERE "group map"."groupID" = $1 AND "group map"."postID" = $2
                GROUP BY "group map"."mapID"
            `),
            values: [groupID, postID]
        }
        const result = await SQLQuery.run(query, "group/groupPost")
        return result[0] as Promise<GroupPost | undefined>
    }

    /** Insert group post. */
    public static insertGroupPost = async (groupID: string, postID: string, order: number) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "group map" ("groupID", "postID", "order") VALUES ($1, $2, $3)
            `),
            values: [groupID, postID, order]
        }
        await SQLQuery.run(query)
    }

    /** Update group post. */
    public static updateGroupPost = async (groupID: string, postID: string, order: number) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                UPDATE "group map" SET "order" = $1 WHERE "groupID" = $2 AND "postID" = $3
            `),
            values: [order, groupID, postID]
        }
        await SQLQuery.run(query)
    }

    /** Delete group post. */
    public static deleteGroupPost = async (groupID: string, postID: string) => {
        await SQLQuery.transaction(async () => {
            const orderQuery: QueryArrayConfig = {
                text: /*sql*/`SELECT "group map"."order" FROM "group map" WHERE "group map"."groupID" = $1 AND "group map"."postID" = $2`,
                rowMode: "array",
                values: [groupID, postID]
            }
            const result = await SQLQuery.run(orderQuery)
            const deleteOrder = result[0]?.[0]
            if (!deleteOrder) return

            const deleteQuery: QueryConfig = {
                text: /*sql*/`DELETE FROM "group map" WHERE "group map"."groupID" = $1 AND "group map"."postID" = $2`,
                values: [groupID, postID]
            }
            await SQLQuery.run(deleteQuery)

            const decrementQuery: QueryConfig = {
                text: /*sql*/`UPDATE "group map" SET "order" = "order" - 1 WHERE "groupID" = $1 AND "order" > $2`,
                values: [groupID, deleteOrder]
            }
            await SQLQuery.run(decrementQuery)
        })
    }

    /** Bulk insert group mappings. */
    public static bulkInsertGroupMappings = async (groupID: string, posts: {postID: string, order: number}[]) => {
        if (!posts.length) return
        let rawValues = [] as (string | number)[]
        let valueArray = [] as string[] 
        let i = 1 
        for (let j = 0; j < posts.length; j++) {
            valueArray.push(`($${i}, $${i + 1}, $${i + 2})`)
            rawValues.push(groupID)
            rawValues.push(posts[j].postID)
            rawValues.push(posts[j].order)
            i += 3
        }
        let valueQuery = `VALUES ${valueArray.join(", ")}`
        const query: QueryConfig = {
            text: /*sql*/`INSERT INTO "group map" ("groupID", "postID", "order") ${valueQuery} ON CONFLICT ("groupID", "postID") DO NOTHING`,
            values: [...rawValues]
        }
        await SQLQuery.run(query)
    }

    /** Bulk delete group mappings. */
    public static bulkDeleteGroupMappings = async (groupID: string, posts: {postID: string}[]) => {
        if (!posts.length) return
        const rawValues = [groupID, ...posts.map((post) => post.postID)]
        const valueQuery = posts.map((post, i) => `$${i + 2}`).join(", ")
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM "group map" WHERE "groupID" = $1 AND "postID" IN (${valueQuery})`,
            values: [...rawValues]
        }
        await SQLQuery.run(query)
    }

    /** Search group. */
    public static searchGroup = async (groupID: string, limit?: number, offset?: number, type?: string, rating?: string, 
        style?: string, sort?: string, showChildren?: boolean, sessionUsername?: string, tags: string[] = []) => {
        const {postJSON, values, limitValue, offsetValue} = 
        SQLQuery.search.boilerplate({tags, i: 2, type, rating, style, sort, offset, limit, showChildren, username: sessionUsername})

        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                ${postJSON}
                SELECT "group map".*, 
                COUNT(*) OVER() AS "postCount",
                post_json.* AS post
                FROM "group map"
                JOIN post_json ON post_json."postID" = "group map"."postID"
                WHERE "group map"."groupID" = $1
                ${limit ? `LIMIT $${limitValue}` : "LIMIT 100"} ${offset ? `OFFSET $${offsetValue}` : ""}
            `),
            values: [groupID]
        }
        if (values?.[0]) query.values?.push(...values)
        const result = await SQLQuery.run(query, "group/searchGroup")
        return result as Promise<PostSearchOrdered[]>
    }
}