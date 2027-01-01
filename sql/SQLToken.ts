/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {QueryArrayConfig, QueryConfig} from "pg"
import SQLQuery from "./SQLQuery"
import functions from "../functions/Functions"
import {EmailToken, $2FAToken, PasswordToken, IPToken, APIKey} from "../types/Types"

export default class SQLToken {
    /** Insert email token. */
    public static insertEmailToken = async (email: string, token: string) => {
        let now = new Date()
        now.setHours(now.getHours() + 24)
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "email tokens" ("email", "token", "expires")
                VALUES ($1, $2, $3)
                ON CONFLICT ("email")
                DO UPDATE SET "token" = $2, "expires" = $3
            `),
            values: [email, token, now.toISOString()]
        }
        await SQLQuery.run(query)
    }

    /** Get email token. */
    public static emailToken = async (token: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "email tokens".*
            FROM "email tokens"
            WHERE "email tokens"."token" = $1
            `),
            values: [token]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<EmailToken | undefined>
    }

    /** Get email token by email. */
    public static emailTokenByEmail = async (email: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "email tokens".*
            FROM "email tokens"
            WHERE "email tokens"."email" = $1
            `),
            values: [email]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<EmailToken | undefined>
    }

    /** Get email tokens. */
    public static emailTokens = async () => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "email tokens".*
            FROM "email tokens"
            `)
        }
        const result = await SQLQuery.run(query)
        return result as Promise<EmailToken[]>
    }

    /** Delete email token. */
    public static deleteEmailToken = async (email: string) => {
        const query: QueryConfig = {
        text: /*sql*/`DELETE FROM "email tokens" WHERE "email tokens"."email" = $1`,
        values: [email]
        }
        await SQLQuery.run(query)
    }

    /** Get 2fa token. */
    public static $2faToken = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "2fa tokens".*
            FROM "2fa tokens"
            WHERE "2fa tokens"."username" = $1
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<$2FAToken | undefined>
    }

    /** Insert 2da token. */
    public static insert2faToken = async (username: string, token: string, qrcode: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "2fa tokens" ("username", "token", "qrcode") 
                VALUES ($1, $2, $3)
                ON CONFLICT ("username")
                DO UPDATE SET "token" = $2, "qrcode" = $3
            `),
            values: [username, token, qrcode]
        }
        await SQLQuery.run(query)
    }

    /** Delete 2fa token. */
    public static delete2faToken = async (username: string) => {
        const query: QueryConfig = {
        text: /*sql*/`DELETE FROM "2fa tokens" WHERE "2fa tokens"."username" = $1`,
        values: [username]
        }
        await SQLQuery.run(query)
    }

    /** Insert password token. */
    public static insertPasswordToken = async (username: string, token: string) => {
        let now = new Date()
        now.setHours(now.getHours() + 24)
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "password tokens" ("username", "token", "expires") 
                VALUES ($1, $2, $3)
                ON CONFLICT ("username")
                DO UPDATE SET "token" = $2, "expires" = $3
            `),
            values: [username, token, now.toISOString()]
        }
        await SQLQuery.run(query)
    }

    /** Get password token. */
    public static passwordToken = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "password tokens".*
            FROM "password tokens"
            WHERE "password tokens"."username" = $1
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<PasswordToken | undefined>
    }

    /** Get password tokens. */
    public static passwordTokens = async () => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "password tokens".*
            FROM "password tokens"
            `)
        }
        const result = await SQLQuery.run(query)
        return result as Promise<PasswordToken[]>
    }

    /** Delete password token. */
    public static deletePasswordToken = async (username: string, token?: string) => {
        const query: QueryConfig = {
        text: /*sql*/`DELETE FROM "password tokens" WHERE username = $1 AND ($2::text IS NULL OR token = $2) RETURNING username`,
        values: [username, token]
        }
        const result = await SQLQuery.run(query)
        return result.length > 0
    }

    /** Insert ip token. */
    public static insertIPToken = async (username: string, token: string, ip: string) => {
        let now = new Date()
        now.setHours(now.getHours() + 24)
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "ip tokens" ("username", "token", "ip", "expires") 
                VALUES ($1, $2, $3, $4)
                ON CONFLICT ("username")
                DO UPDATE SET "token" = $2, "ip" = $3, "expires" = $4
            `),
            values: [username, token, ip, now.toISOString()]
        }
        await SQLQuery.run(query)
    }

    /** Get ip token. */
    public static ipToken = async (token: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "ip tokens".*
            FROM "ip tokens"
            WHERE "ip tokens"."token" = $1
            `),
            values: [token]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<IPToken | undefined>
    }

    /** Get ip token by username. */
    public static ipTokenByUsername = async (username: string) => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
            SELECT "ip tokens".*
            FROM "ip tokens"
            WHERE "ip tokens"."username" = $1
            `),
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<IPToken | undefined>
    }

    /** Delete ip token. */
    public static deleteIPToken = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM "ip tokens" WHERE "ip tokens"."username" = $1`,
            values: [username]
        }
        await SQLQuery.run(query)
    }

    /** Get ip tokens. */
    public static ipTokens = async () => {
        const query: QueryConfig = {
        text: functions.multiTrim(/*sql*/`
                SELECT "ip tokens".*
                FROM "ip tokens"
            `)
        }
        const result = await SQLQuery.run(query)
        return result as Promise<IPToken[]>
    }

    /** Insert app attest key. */
    public static insertAttestKey = async (scope: string, keyID: string, pem: string, receipt: Buffer) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "app attest keys" ("scope", "id", "pem", "receipt")
                VALUES ($1, $2, $3, $4)
                ON CONFLICT DO NOTHING RETURNING "id"
            `),
            values: [scope, keyID, pem, receipt]
        }
        const result = await SQLQuery.run(query)
        return result.length === 1
    }

    /** Get app attest key. */
    public static attestKey = async (scope: string, keyID: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT "pem" FROM "app attest keys" WHERE "scope" = $1 AND "id" = $2`,
            values: [scope, keyID]
        }
        const result = await SQLQuery.run(query)
        return result[0]?.pem as string | undefined
    }

    /** Incremenet attest counter. */
    public static updateAttestCounter = async (scope: string, keyID: string, counter: number) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                UPDATE "app attest keys" SET "counter" = $3
                WHERE "scope" = $1 AND "id" = $2 AND "counter" < $3
                RETURNING "id"
            `),
            values: [scope, keyID, counter]
        }
        const result = await SQLQuery.run(query)
        return result.length === 1
    }

    /** Insert api key. */
    public static insertAPIKey = async (username: string, apiKey: string) => {
        let now = new Date().toISOString()
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "api keys" ("username", "createDate", "key") 
                VALUES ($1, $2, $3)
                ON CONFLICT ("username")
                DO UPDATE SET "createDate" = $2, "key" = $3
            `),
            values: [username, now, apiKey]
        }
        await SQLQuery.run(query)
    }

    /** Delete api key. */
    public static deleteAPIKey = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`DELETE FROM "api keys" WHERE "username" = $1`,
            values: [username]
        }
        await SQLQuery.run(query)
    }

    /** Get api key. */
    public static apiKey = async (apiKey: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT * FROM "api keys" WHERE "api keys"."key" = $1`,
            values: [apiKey]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<APIKey | undefined>
    }

    /** Get api key by username. */
    public static apiKeyByUsername = async (username: string) => {
        const query: QueryConfig = {
            text: /*sql*/`SELECT * FROM "api keys" WHERE "api keys"."username" = $1`,
            values: [username]
        }
        const result = await SQLQuery.run(query)
        return result[0] as Promise<APIKey | undefined>
    }

    /** Insert or update a subscription. */
    public static insertSubscription = async (username: string, accountToken: string,
        subscriptionKey: string, transactionID: string, platform: string, productID: string, expirationDate: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "subscriptions" ("username", "accountToken", "subscriptionKey", "transactionID", "platform", "productID", "expirationDate")
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                ON CONFLICT ("subscriptionKey")
                DO UPDATE SET "username" = $1, "accountToken" = $2, "transactionID" = $4, 
                "platform" = $5, "productID" = $6, "expirationDate" = $7
            `),
            values: [username, accountToken, subscriptionKey, transactionID, platform, productID, expirationDate]
        }
        await SQLQuery.run(query)
    }

    /** Insert subscription event. */
    public static insertSubscriptionEvent = async (messageID: string, subscriptionKey: string, 
        platform: string, event: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                INSERT INTO "subscription events" ("messageID", "subscriptionKey", "platform", "event")
                VALUES ($1, $2, $3, $4)
                ON CONFLICT ("messageID") DO NOTHING
            `),
            values: [messageID, subscriptionKey, platform, event]
        }
        await SQLQuery.run(query)
    }

    /** Check for duplicate subscription event. */
    public static subscriptionEventExists = async (messageID: string) => {
        const query: QueryConfig = {
            text: functions.multiTrim(/*sql*/`
                SELECT *
                FROM "subscription events"
                WHERE "messageID" = $1
            `),
            values: [messageID]
        }
        const result = await SQLQuery.run(query)
        return result.length > 0
    }
}