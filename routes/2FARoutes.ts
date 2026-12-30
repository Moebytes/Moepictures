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
import {generateSecret, verifyToken} from "node-2fa"

const $2faLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 20,
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const $2FARoutes = (app: Express) => {
    app.post("/api/2fa/create", csrfProtection, $2faLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            if (!req.session.authenticatedAt || Date.now() - req.session.authenticatedAt > 5 * 60 * 1000) {
                return void res.status(403).send("Please log in again before changing 2FA")
            }
            const enabled = !Boolean(user.$2fa)
            if (enabled) {
                const token = await generateSecret({name: "Moepictures", account: functions.util.toProperCase(req.session.username)})
                await sql.transaction(async () => {
                    await sql.token.delete2faToken(user.username)
                    await sql.token.insert2faToken(user.username, token.secret, token.qr)
                })
                res.status(200).json(token.qr)
            } else {
                let ip = serverFunctions.util.ip(req)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                const demote = (user.role === "admin" || user.role === "mod" || user.role.includes("curator"))
                    && !permissions.isOwner(req.session)
                await sql.transaction(async () => {
                    await sql.user.updateUser(user.username, "$2fa", false)
                    await sql.token.delete2faToken(user.username)
                    await sql.user.insertLoginHistory(user.username, "2fa disabled", ip, device, region)

                    if (demote) {
                        await sql.user.updateUser(user.username, "role", "contributor")
                        const message = `You must have 2fa enabled to maintain roles above curator. Your account was auto demoted back to contributor.\n\nEnable 2fa and contact us to consider restoring your role.`
                        await serverFunctions.systemMessage(user.username, `Notice: Your account was demoted due to removing 2fa`, message)
                    }
                })
                req.session.$2fa = false
                if (demote) req.session.role = "contributor"
                res.status(200).send("Success")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/2fa/qr", csrfProtection, $2faLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user || user.$2fa) return void res.status(200).json("")
            const $2FAToken = await sql.token.$2faToken(req.session.username)
            if (!$2FAToken) return void res.status(400).send("User doesn't have 2FA token")
            res.status(200).json($2FAToken.qrcode)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/2fa/enable", csrfProtection, $2faLimiter, async (req: Request, res: Response) => {
        try {
            let {token} = req.body as {token: string}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!token) return void res.status(400).send("Bad token")
            token = token.trim()
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const $2FAToken = await sql.token.$2faToken(user.username)
            if (!$2FAToken) return void res.status(400).send("User doesn't have 2FA token")
            if (user.$2fa) return void res.status(400).send("2FA already enabled")
            const validToken = verifyToken($2FAToken.token, token, 1)
            if (validToken) {
                let ip = serverFunctions.util.ip(req)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                await sql.transaction(async () => {
                    await sql.user.updateUser(user.username, "$2fa", true)
                    await sql.user.insertLoginHistory(user.username, "2fa enabled", ip, device, region)
                })
                req.session.$2fa = true
                res.status(200).send("Success")
            } else {
                res.status(400).send("Bad token")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/2fa", csrfProtection, $2faLimiter, async (req: Request, res: Response) => {
        try {
            let {token} = req.body as {token: string}
            if (!req.session.$2fa || !req.session.email || !token) return void res.status(400).send("2FA isn't enabled")
            if (!req.session.$2faNeeded) return void res.status(400).send("2fa not requested")
            token = token.trim()
            const user = await sql.user.userByEmail(req.session.email)
            if (!user) return void res.status(400).send("Bad email")
            if (req.session.username && req.session.username !== user.username) return void res.status(403).send("Bad username")
            let ip = serverFunctions.util.ip(req)
            const device = functions.util.parseUserAgent(req.headers["user-agent"])
            const region = await serverFunctions.util.ipRegion(ip)
            const $2FAToken = await sql.token.$2faToken(user.username)
            const validToken = user.$2fa && $2FAToken && verifyToken($2FAToken.token, token, 1)
            if (validToken) {
                await serverFunctions.users.login(req, user, ip, {device, region})
                req.session.authenticatedAt = Date.now()
                req.session.$2faNeeded = false
                res.status(200).send("Success")
            } else {
                await sql.user.insertLoginHistory(user.username, "login 2fa failed", ip, device, region)
                res.status(400).send("Bad token")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/2fa/delete", $2faLimiter, async (req: Request, res: Response) => {
        try {
            if (req.session.username) return void res.status(400).send("Bad request")
            req.session.destroy((err) => {
                if (err) throw err
                res.status(200).send("Success")
            })
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })
}

export default $2FARoutes