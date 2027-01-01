/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import express, {Express, Request, RequestHandler, Response} from "express"
import rateLimit from "express-rate-limit"
import serverFunctions from "../server/ServerFunctions"
import {AttestVerifyParams} from "../types/Types"

const attestLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false
})

const AttestRoutes = (app: Express) => {
    serverFunctions.attest.init()

    app.get("/api/attestation/challenge", attestLimiter, async (req: Request, res: Response) => {
        try {
            res.set("Cache-Control", "no-store")
            if (serverFunctions.attest.isVerified(req)) return void serverFunctions.sendEncrypted({verified: true}, req, res)
            const challenge = await serverFunctions.attest.createChallenge(req.sessionID)
            if (!challenge) return void res.status(503).end()
            const siteKey = process.env.TURNSTILE_SITE_KEY
            const projectNumber = process.env.PLAY_INTEGRITY_PROJECT_NUMBER
            serverFunctions.sendEncrypted({challenge, siteKey, projectNumber}, req, res)
        } catch {
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/attestation/verify", attestLimiter, express.json({limit: "32kb"}), async (req: Request, res: Response) => {
        const {challenge, platform, token, ...data} = req.body as AttestVerifyParams
        if (typeof challenge !== "string" || typeof token !== "string" || !token) return void res.status(400).send("Bad challenge or token")
        try {
            if (!await serverFunctions.attest.consumeChallenge(req.sessionID, challenge)) return void res.status(403).send("Invalid challenge")
            let valid = false
            if (platform === "web") valid = await serverFunctions.attest.verifyWeb(challenge, token)
            if (platform === "android") valid = await serverFunctions.attest.verifyAndroid(challenge, token)
            if (platform === "ios") {
                const result = await serverFunctions.attest.verifyApple(challenge, data.keyID, token, data.assertion === true)
                if (result === "unknown-key") return void res.status(409).send("Unknown key")
                valid = result
            }
            if (!valid) return void res.status(403).send("Invalid token")
            req.session.attestedUntil = Date.now() + 24 * 60 * 60 * 1000
            res.status(204).send("Success")
        } catch {
            res.status(400).send("Bad request")
        }
    })

    const api = express.Router()

    const skip: RequestHandler = (req, res, next) => {
        return next(req.method === "HEAD" ? undefined : "router")
    }

    api.get(["/user/verifylogin", "/user/verifyemail", "/user/changeemail"], skip)
    api.post(["/client-key", "/server-key", "/apple/notifications", "/google/notifications"], skip)
    api.use(serverFunctions.attest.protect)

    app.use("/api", api)
    app.post("/storage", serverFunctions.attest.protect)
}

export default AttestRoutes