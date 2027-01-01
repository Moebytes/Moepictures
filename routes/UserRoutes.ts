/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {Express, NextFunction, Request, Response} from "express"
import rateLimit from "express-rate-limit"
import slowDown from "express-slow-down"
import sql from "../sql/SQLQuery"
import bcrypt from "bcrypt"
import crypto from "crypto"
import functions from "../functions/Functions"
import enLocale from "../assets/locales/en.json"
import moepictures from "../assets/images/moepictures.jpg"
import serverFunctions, {csrfProtection, keyGenerator, handler} from "../server/ServerFunctions"
import permissions from "../structures/Permissions"
import path from "path"
import {SignupParams, LoginParams, UserPfpParams, SaveSearchParams, SaveSearchEditParams, 
ChangeUsernameParams, SearchHistoryParams, ChangePasswordParams, ChangeEmailParams, VerifyEmailParams, 
ForgotPasswordParams, ResetPasswordParams, UserFavoritesParams, PostSearch, Favgroup, CommentSearch, 
BanParams, UserRole, EditCounts, UserCommentsParams, User, ForumPostSearchParams, ThemeSettingParams,
SyncGazeParams} from "../types/Types"

const signupLimiter = rateLimit({
	windowMs: 10 * 60 * 1000,
	max: 5,
	message: "Too many accounts created, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const loginLimiter = rateLimit({
	windowMs: 5 * 60 * 1000,
	max: 10,
	message: "Too many login attempts, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const loginSpeedLimiter = slowDown({
    windowMs: 60 * 1000,
    delayAfter: 1,
    delayMs: (used, req) => {
        const delayAfter = req.slowDown.limit
        return (used - delayAfter) * 200
    }
})

const sessionLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 500,
	message: "Too many requests, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const gazeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator
})

const userLimiter = rateLimit({
	windowMs: 60 * 1000,
	max: 300,
	message: "Too many requests, try again later.",
	standardHeaders: true,
	legacyHeaders: false,
    keyGenerator,
    handler
})

const UserRoutes = (app: Express) => {
    app.get("/api/user", sessionLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            const username = req.query.username as string
            if (!username) return void res.status(200).json(null)
            let user = await sql.user.user(username.trim().toLowerCase())
            if (!user) return void res.status(200).json(null)

            delete user.ips
            delete user.$2fa
            delete user.email
            delete user.emailVerified
            delete user.accountToken
            delete user.cookieConsent
            delete user.password
            delete user.showRelated
            delete user.showTooltips
            delete user.showTagTooltips
            delete user.downloadPixivID
            delete user.autosearchInterval
            delete user.showTagBanner
            delete user.upscaledImages
            delete user.forceNoteBubbles
            delete user.liveAnimationPreview
            delete user.liveModelPreview
            delete user.savedSearches
            delete user.themeSettings
            delete user.gazeHistory
            delete user.gazeUpdatedAt
            delete user.blacklist
            delete user.premiumExpiration
            delete user.showR18
            if (!permissions.isMod(req.session)) {
                delete user.deletedPosts
            }
            serverFunctions.sendEncrypted(user, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })
    
    app.post("/api/user/signup", csrfProtection, signupLimiter, async (req: Request, res: Response) => {
        try {
            let {username, email, password, captchaResponse} = req.body as SignupParams
            if (!username || !email || !password || !captchaResponse) return void res.status(400).send("Bad username, email, password, or captchaResponse.")
            username = username.trim().toLowerCase()
            email = email.trim()
            password = password.trim()
            const badUsername = functions.validation.validateUsername(username, enLocale)
            const badEmail = functions.validation.validateEmail(email, enLocale)
            const badPassword = functions.validation.validatePassword(username, password, enLocale)
            if (badUsername || badEmail || badPassword) return void res.status(400).send("Bad username, password, or email.")
            let ip = serverFunctions.util.ip(req)
            if (!serverFunctions.verifyCaptcha(req, captchaResponse)) return void res.status(400).send("Bad captchaResponse")
            let bannedIp = await sql.report.activeBannedIP(ip)
            if (bannedIp) return void res.status(400).send("IP banned")
            try {
                const passwordHash = await bcrypt.hash(password, 13)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                const token = process.env.EMAIL_VERIFICATION === "yes" ? crypto.randomBytes(32).toString("hex") : null
                await sql.transaction(async () => {
                    const userID = await sql.user.insertUser(username, email, crypto.randomUUID())
                    await sql.user.updateUser(username, "joinDate", new Date().toISOString())
                    await sql.user.updateUser(username, "publicFavorites", true)
                    await sql.user.updateUser(username, "publicTagFavorites", true)
                    await sql.user.updateUser(username, "showRelated", true)
                    await sql.user.updateUser(username, "showTooltips", true)
                    await sql.user.updateUser(username, "showTagTooltips", true)
                    await sql.user.updateUser(username, "showTagBanner", true)
                    await sql.user.updateUser(username, "downloadPixivID", false)
                    await sql.user.updateUser(username, "autosearchInterval", 3000)
                    await sql.user.updateUser(username, "upscaledImages", false)
                    await sql.user.updateUser(username, "forceNoteBubbles", false)
                    await sql.user.updateUser(username, "liveAnimationPreview", false)
                    await sql.user.updateUser(username, "liveModelPreview", false)
                    await sql.user.updateUser(username, "showR18", false)
                    await sql.user.updateUser(username, "savedSearches", "{}")
                    await sql.user.updateUser(username, "themeSettings", "{}")
                    await sql.user.updateUser(username, "blacklist", "")
                    await sql.user.updateUser(username, "postCount", 0)
                    await sql.user.updateUser(username, "emailVerified", false)
                    await sql.user.updateUser(username, "cookieConsent", req.session.cookieConsent)
                    await sql.user.updateUser(username, "$2fa", false)
                    await sql.user.updateUser(username, "bio", "This user has not written anything.")
                    await sql.user.updateUser(username, "role", "user")
                    await sql.user.updateUser(username, "ips", [ip])
                    await sql.user.updateUser(username, "password", passwordHash)

                    if (token) {
                        const hashToken = crypto.createHash("sha256").update(token).digest("hex")
                        await sql.token.insertEmailToken(email, hashToken)
                    } else {
                        await sql.user.updateUser(username, "emailVerified", true)
                    }

                    if (Number(userID) === 1) {
                        // First created user will be admin
                        await sql.user.updateUser(username, "role", "admin")
                        // Make the bot account with the same password
                        await sql.user.insertUser("moepictures", process.env.EMAIL_ADDRESS || "changethis@email.com", crypto.randomUUID())
                        await sql.user.updateUser("moepictures", "joinDate", new Date().toISOString())
                        await sql.user.updateUser("moepictures", "role", "system")
                        await sql.user.updateUser("moepictures", "bio", "This is a bot account!")
                        await sql.user.updateUser("moepictures", "emailVerified", true)
                        await sql.user.updateUser("moepictures", "password", passwordHash)
                        const filename = "moepictures.jpg"
                        let imagePath = functions.link.getTagPath("pfp", filename)
                        const buffer = await serverFunctions.util.localImageBuffer(moepictures)
                        const hash = serverFunctions.util.md5(buffer)
                        await serverFunctions.files.uploadFile(imagePath, buffer, false)
                        await sql.user.updateUser("moepictures", "image", filename)
                        await sql.user.updateUser("moepictures", "imageHash", hash)
                    }

                    await sql.user.insertLoginHistory(username, "account created", ip, device, region)
                })
                if (token) {
                    const user = functions.util.toProperCase(username)
                    const link = `${functions.config.getDomain()}/api/user/verifyemail?token=${token}`
                    await serverFunctions.email(email, "Moepictures Email Address Verification", functions.jsx.verifyEmailJSX(user, link))
                }
                res.status(200).send("Success")
            } catch {
                res.status(400).send("Username or email taken")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/login", csrfProtection, loginLimiter, loginSpeedLimiter, async (req: Request, res: Response) => {
        try {
            let {username, password, captchaResponse} = req.body as LoginParams
            if (!username || !password || !captchaResponse) return void res.status(400).send("Bad username, password, or captchaResponse")
            username = username.trim().toLowerCase()
            if (req.session.username && req.session.username !== username) return void res.status(403).send("Bad username")
            password = password.trim()
            if (!serverFunctions.verifyCaptcha(req, captchaResponse)) return void res.status(400).send("Bad captchaResponse")
            const user = await sql.user.user(username)
            if (!user) return void res.status(400).send("Bad request")
            let ip = serverFunctions.util.ip(req)
            const device = functions.util.parseUserAgent(req.headers["user-agent"])
            const region = await serverFunctions.util.ipRegion(ip)
            const matches = await bcrypt.compare(password, user.password!)
            if (matches) {
                if (user.ips?.length && user.username !== process.env.TESTER_NAME) {
                    if (!user.ips.includes(ip)) {
                        const tokenData = await sql.token.ipTokenByUsername(user.username)
                        if (tokenData && ip === tokenData.ip && new Date() <= new Date(tokenData.expires)) {
                            return void res.status(403).send("new IP login location")
                        }
                        const token = crypto.randomBytes(32).toString("hex")
                        const hashToken = crypto.createHash("sha256").update(token).digest("hex")
                        await sql.token.insertIPToken(user.username, hashToken, ip)
                        const username = functions.util.toProperCase(user.username)
                        const link = `${functions.config.getDomain()}/api/user/verifylogin?token=${token}`
                        await serverFunctions.email(user.email!, "Moepictures New Login Location", functions.jsx.verifyLoginJSX(username, link, ip, region))
                        return void res.status(403).send("new IP login location")
                    }
                }
                if (user.$2fa) {
                    req.session.$2fa = user.$2fa
                    req.session.email = user.email
                    req.session.$2faNeeded = true
                    return void res.status(200).send("2fa")
                }
                await serverFunctions.users.login(req, user, ip, {device, region})
                req.session.$2faNeeded = false
                req.session.authenticatedAt = Date.now()
                res.status(200).send("Success")
            } else {
                await sql.user.insertLoginHistory(user.username, "login failed", ip, device, region)
                res.status(400).send("Bad request")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/logout", userLimiter, async (req: Request, res: Response) => {
        try {
            req.session.destroy((err) => {
                if (err) throw err
                res.status(200).send("Success")
            })
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/logout-sessions", userLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const sessionUsername = req.session.username
            await sql.transaction(async () => {
                await sql.user.destroyOtherSessions(sessionUsername, req.sessionID)
                let ip = serverFunctions.util.ip(req)
                await sql.user.updateUser(sessionUsername, "ips", [ip])
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/session", sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (req.session.username) {
                const user = await sql.user.user(req.session.username) as User
                req.session.$2fa = user.$2fa
                req.session.banned = user.banned
                req.session.email = user.email
                req.session.emailVerified = user.emailVerified
                req.session.accountToken = user.accountToken
                req.session.cookieConsent = user.cookieConsent
                req.session.image = user.image
                req.session.imageHash = user.imageHash
                req.session.imagePost = user.imagePost
                req.session.bio = user.bio
                req.session.joinDate = user.joinDate
                req.session.publicFavorites = user.publicFavorites
                req.session.publicTagFavorites = user.publicTagFavorites
                req.session.role = user.role
                req.session.showRelated = user.showRelated
                req.session.showTooltips = user.showTooltips
                req.session.showTagTooltips = user.showTagTooltips
                req.session.showTagBanner = user.showTagBanner
                req.session.downloadPixivID = user.downloadPixivID
                req.session.autosearchInterval = user.autosearchInterval
                req.session.postCount = user.postCount
                req.session.deletedPosts = user.deletedPosts
                req.session.upscaledImages = user.upscaledImages
                req.session.forceNoteBubbles = user.forceNoteBubbles
                req.session.liveAnimationPreview = user.liveAnimationPreview
                req.session.liveModelPreview = user.liveModelPreview
                req.session.savedSearches = user.savedSearches
                req.session.themeSettings = user.themeSettings
                req.session.gazeHistory = user.gazeHistory
                req.session.blacklist = user.blacklist
                req.session.showR18 = user.showR18
                req.session.premium = user.premium
                req.session.premiumExpiration = user.premiumExpiration
                req.session.banExpiration = user.banExpiration
                req.session.lastNameChange = user.lastNameChange
                req.session.deleted = user.deleted

                if (user.premium && user.premiumExpiration) {
                    if (new Date(user.premiumExpiration) < new Date()) {
                        await sql.user.updateUser(req.session.username, "premium", false)
                    }
                }

                if (user.banned && user.banExpiration) {
                    const activeBan = await sql.report.activeBan(req.session.username)
                    if (activeBan && new Date(user.banExpiration) < new Date()) {
                        await sql.transaction(async () => {
                            await sql.report.updateBan(activeBan.banID, "active", false)
                            await sql.user.updateUser(user.username, "banned", false)
                            await sql.user.updateUser(user.username, "banExpiration", null)
                            const message = `Hello, the duration of your ban ended and it has been lifted. Please have good behavior from now on, as future bans may be permanent.`
                            await serverFunctions.systemMessage(user.username, "Notice: Your ban period has ended", message)
                        })
                    }
                }
            }
            serverFunctions.generateCSRF(req)

            const session = structuredClone(req.session)
            delete session.previousCaptchaAnswer
            delete session.captchaAnswer
            delete session.authenticatedAt
            delete session.csrfSecret
            delete session.attestedUntil
            delete session.ips

            serverFunctions.sendEncrypted(session, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/pfp", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {bytes, postID} = req.body as UserPfpParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const result = functions.byte.bufferFileType(bytes)?.[0]
            const jpg = result?.mime === "image/jpeg"
            const png = result?.mime === "image/png"
            const webp = result?.mime === "image/webp"
            const avif = result?.mime === "image/avif"
            const gif = result?.mime === "image/gif"
            if (gif || webp || avif) {
                if (!permissions.isPremium(req.session)) return void res.status(402).send("Premium only")
            }
            if (jpg || png || gif || webp || avif) {
                if (!await serverFunctions.util.isAnime(bytes)) return void res.status(400).send("Not anime")
                if (req.session.image) {
                    let oldImagePath = functions.link.getTagPath("pfp", req.session.image)
                    await serverFunctions.files.deleteFile(oldImagePath, false).catch(() => null)
                }
                if (jpg) result.extension = "jpg"
                const filename = `${req.session.username}.${result.extension}`
                let imagePath = functions.link.getTagPath("pfp", filename)
                const buffer = Buffer.from(Object.values(bytes) as any)
                const hash = serverFunctions.util.md5(buffer)
                await serverFunctions.files.uploadFile(imagePath, buffer, false)
                const sessionUsername = req.session.username
                await sql.transaction(async () => {
                    await sql.user.updateUser(sessionUsername, "image", filename)
                    await sql.user.updateUser(sessionUsername, "imageHash", hash)
                    if (postID) await sql.user.updateUser(sessionUsername, "imagePost", postID)
                })
                req.session.image = filename
                req.session.imageHash = hash
                if (postID) req.session.imagePost = postID
                res.status(201).send("Success")
            } else {
                res.status(400).send("Bad request")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/user/pfp", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.image) {
                let oldImagePath = functions.link.getTagPath("pfp", req.session.image)
                await serverFunctions.files.deleteFile(oldImagePath, false).catch(() => null)
            }
            const sessionUsername = req.session.username
            await sql.transaction(async () => {
                await sql.user.updateUser(sessionUsername, "image", null)
                await sql.user.updateUser(sessionUsername, "imageHash", null)
                await sql.user.updateUser(sessionUsername, "imagePost", null)
            })
            req.session.image = null
            req.session.imageHash = null
            req.session.imagePost = null
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/favoritesprivacy", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newPrivacy = !Boolean(user.publicFavorites)
            req.session.publicFavorites = newPrivacy 
            await sql.user.updateUser(req.session.username, "publicFavorites", newPrivacy)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/tagfavoritesprivacy", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newPrivacy = !Boolean(user.publicTagFavorites)
            req.session.publicTagFavorites = newPrivacy 
            await sql.user.updateUser(req.session.username, "publicTagFavorites", newPrivacy)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/showrelated", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newRelated = !Boolean(user.showRelated)
            req.session.showRelated = newRelated 
            await sql.user.updateUser(req.session.username, "showRelated", newRelated)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/showtooltips", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newTooltips = !Boolean(user.showTooltips)
            req.session.showTooltips = newTooltips 
            await sql.user.updateUser(req.session.username, "showTooltips", newTooltips)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/showtagtooltips", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newTagTooltips = !Boolean(user.showTagTooltips)
            req.session.showTagTooltips = newTagTooltips 
            await sql.user.updateUser(req.session.username, "showTagTooltips", newTagTooltips)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/showtagbanner", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newTagBanner = !Boolean(user.showTagBanner)
            req.session.showTagBanner = newTagBanner 
            await sql.user.updateUser(req.session.username, "showTagBanner", newTagBanner)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/downloadpixivid", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newDownloadPixivID = !Boolean(user.downloadPixivID)
            req.session.downloadPixivID = newDownloadPixivID 
            await sql.user.updateUser(req.session.username, "downloadPixivID", newDownloadPixivID)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/autosearchinterval", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {interval} = req.body as {interval: number}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (Number.isNaN(Number(interval))) return void res.status(400).send("Bad interval")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            let newInterval = Math.floor(Number(interval) * 1000)
            if (newInterval < 1000) newInterval = 1000
            req.session.autosearchInterval = newInterval 
            await sql.user.updateUser(req.session.username, "autosearchInterval", newInterval)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/upscaledimages", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {reset} = req.body as {reset?: boolean}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            if (reset) {
                await sql.user.updateUser(req.session.username, "upscaledImages", false)
                return void res.status(200).send("Success")
            }
            if (!permissions.isPremium(req.session)) return void res.status(402).send("Premium only")
            const newUpscaledImages = !Boolean(user.upscaledImages)
            req.session.upscaledImages = newUpscaledImages 
            await sql.user.updateUser(req.session.username, "upscaledImages", newUpscaledImages)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/forcenotebubbles", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newForceNoteBubbles = !Boolean(user.forceNoteBubbles)
            req.session.forceNoteBubbles = newForceNoteBubbles 
            await sql.user.updateUser(req.session.username, "forceNoteBubbles", newForceNoteBubbles)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/livemodelpreview", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newLiveModelPreview = !Boolean(user.liveModelPreview)
            req.session.liveModelPreview = newLiveModelPreview 
            await sql.user.updateUser(req.session.username, "liveModelPreview", newLiveModelPreview)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/liveanimationpreview", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const newLiveAnimationPreview = !Boolean(user.liveAnimationPreview)
            req.session.liveAnimationPreview = newLiveAnimationPreview 
            await sql.user.updateUser(req.session.username, "liveAnimationPreview", newLiveAnimationPreview)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/savesearch", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {name, tags} = req.body as SaveSearchParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isPremium(req.session)) return void res.status(402).send("Premium only")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            let savedSearches = Object.create(null)
            Object.assign(savedSearches, user.savedSearches)
            savedSearches[name] = tags
            req.session.savedSearches = savedSearches 
            await sql.user.updateUser(req.session.username, "savedSearches", JSON.stringify(savedSearches))
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/user/savesearch", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {name, key, tags} = req.body as SaveSearchEditParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            let savedSearches = Object.create(null)
            Object.assign(savedSearches, user.savedSearches)
            if (savedSearches[name] === undefined) return void res.status(400).send("Bad name")
            delete savedSearches[name]
            savedSearches[key] = tags
            req.session.savedSearches = savedSearches 
            await sql.user.updateUser(req.session.username, "savedSearches", JSON.stringify(savedSearches))
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/user/savesearch/delete", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {name, all} = req.query as unknown as {name?: string, all?: boolean}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            if (all) {
                await sql.user.updateUser(req.session.username, "savedSearches", null)
                return void res.status(200).send("Success")
            }
            if (!name) return void res.status(400).send("Bad name")
            let savedSearches = Object.create(null)
            Object.assign(savedSearches, user.savedSearches)
            delete savedSearches[name]
            req.session.savedSearches = savedSearches 
            await sql.user.updateUser(req.session.username, "savedSearches", JSON.stringify(savedSearches))
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/themesettings", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {theme, hue, saturation, lightness} = req.body as ThemeSettingParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            if (theme !== "light" && theme !== "dark") return void res.status(400).send("Invalid theme")
            if (!Number.isInteger(hue) || !Number.isInteger(saturation) || !Number.isInteger(lightness)) {
                return void res.status(400).send("Invalid values")
            }
            let themeSettings = Object.create(null)
            themeSettings["theme"] = theme
            themeSettings["hue"] = hue
            themeSettings["saturation"] = saturation
            themeSettings["lightness"] = lightness
            await sql.user.updateUser(req.session.username, "themeSettings", JSON.stringify(themeSettings))
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.put("/api/user/syncgaze", csrfProtection, gazeLimiter, async (req: Request, res: Response) => {
        try {
            const {history, clear = false} = req.body as SyncGazeParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isPremium(req.session)) return void res.status(402).send("Premium only")
            if (!Array.isArray(history) || history.length > 2000) {
                return void res.status(400).send("Invalid gaze history")
            }
            const synced = history.length || clear
                ? await sql.user.syncGaze(req.session.username, history, clear)
                : await sql.user.gazeHistory(req.session.username)

            if (!synced) return void res.status(400).send("Bad username")
            res.json({history: synced})
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/blacklist", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {blacklist} = req.body as {blacklist: string}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            req.session.blacklist = blacklist
            await sql.user.updateUser(req.session.username, "blacklist", blacklist)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/r18", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {r18} = req.body as {r18?: boolean}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            if (!permissions.isOwner(req.session)) return void res.status(403).end()
            const newR18 = r18 !== undefined ? r18 : !Boolean(user.showR18)
            req.session.showR18 = newR18
            await sql.user.updateUser(req.session.username, "showR18", newR18)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/changeusername", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            let {newUsername, captchaResponse} = req.body as ChangeUsernameParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!serverFunctions.verifyCaptcha(req, captchaResponse)) return void res.status(400).send("Bad captchaResponse")
            if (!permissions.isPremium(req.session)) return void res.status(402).send("Premium only")
            newUsername = newUsername.trim().toLowerCase()
            const badUsername = functions.validation.validateUsername(newUsername, enLocale)
            if (badUsername) return void res.status(400).send("Bad username")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")

            if (!permissions.isAdmin(req.session) && user.lastNameChange) {
                let timeDiff = new Date().getTime() - new Date(user.lastNameChange).getTime()
                if (timeDiff < 7 * 24 * 60 * 60 * 1000) {
                    return void res.status(429).send("Changing username too frequently")
                }
            }
            const lastNameChange = new Date().toISOString()
            let ip = serverFunctions.util.ip(req)
            const device = functions.util.parseUserAgent(req.headers["user-agent"])
            const region = await serverFunctions.util.ipRegion(ip)
            const newFilename = user.image ? `${newUsername}${path.extname(user.image)}` : null
            await sql.transaction(async () => {
                await sql.user.updateUser(user.username, "lastNameChange", lastNameChange)
                await sql.user.updateUser(user.username, "username", newUsername)
                if (user.image && newFilename) {
                    let oldImagePath = functions.link.getTagPath("pfp", user.image)
                    let newImagePath = functions.link.getTagPath("pfp", newFilename)
                    await serverFunctions.files.renameFile(oldImagePath, newImagePath, false, false)
                    await sql.user.updateUser(newUsername, "image", newFilename)
                }
                await sql.user.insertLoginHistory(newUsername, "username changed", ip, device, region)
            })
            req.session.username = newUsername
            req.session.lastNameChange = lastNameChange
            if (newFilename) req.session.image = newFilename
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/changepassword", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            let {oldPassword, newPassword} = req.body as ChangePasswordParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!oldPassword || !newPassword) return void res.status(400).send("Bad oldPassword or newPassword")
            oldPassword = oldPassword.trim()
            newPassword = newPassword.trim()
            const badPassword = functions.validation.validatePassword(req.session.username, newPassword, enLocale)
            if (badPassword) return void res.status(400).send("Bad newPassword")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const matches = await bcrypt.compare(oldPassword, user.password!)
            if (matches) {
                const newHash = await bcrypt.hash(newPassword, 13)
                let ip = serverFunctions.util.ip(req)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                await sql.transaction(async () => {
                    await sql.user.updateUser(user.username, "password", newHash)
                    await sql.user.destroyOtherSessions(user.username, req.sessionID)
                    await sql.user.insertLoginHistory(user.username, "password changed", ip, device, region)
                })
                const username = functions.util.toProperCase(req.session.username)
                const link = `${functions.config.getDomain()}/forgot-password`
                await serverFunctions.email(user.email!, "Moepictures Password Changed", functions.jsx.changedPasswordJSX(username, link))
                return void res.status(200).send("Success")
            } else {
                return void res.status(400).send("Bad oldPassword")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/verifylogin", userLimiter, async (req: Request, res: Response) => {
        try {
            let token = req.query.token as string
            if (!token) return void res.status(400).send("Bad token")
            const hashToken = crypto.createHash("sha256").update(token.trim()).digest("hex")
            const tokenData = await sql.token.ipToken(hashToken)
            if (!tokenData) return void res.status(400).send("Bad token")
            const expireDate = new Date(tokenData.expires)
            const user = await sql.user.user(tokenData.username)
            if (user && new Date() <= expireDate) {
                const ips = functions.util.appendAndLimit(tokenData.ip, user.ips, 10)
                await sql.transaction(async () => {
                    await sql.user.updateUser(user.username, "ips", ips)
                    await sql.token.deleteIPToken(tokenData.username)
                })
                req.session.ips = ips
                res.status(200).redirect("/verify-login-success")
            } else {
                await sql.token.deleteIPToken(tokenData.username)
                res.status(400).send("Token expired")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/changeemail", userLimiter, async (req: Request, res: Response) => {
        try {
            let token = req.query.token as string
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!token) return void res.status(400).send("Bad token")
            const hashToken = crypto.createHash("sha256").update(`change-email:${req.session.username}:${token.trim()}`).digest("hex")
            const tokenData = await sql.token.emailToken(hashToken)
            if (!tokenData) return void res.status(400).send("Bad token")
            const expireDate = new Date(tokenData.expires)
            if (new Date() <= expireDate) {
                let ip = serverFunctions.util.ip(req)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                const sessionUsername = req.session.username
                await sql.transaction(async () => {
                    await sql.user.updateUser(sessionUsername, "email", tokenData.email)
                    await sql.token.deleteEmailToken(tokenData.email)
                    await sql.user.insertLoginHistory(sessionUsername, "email changed", ip, device, region)
                })
                req.session.email = tokenData.email
                res.status(200).redirect("/change-email-success")
            } else {
                await sql.token.deleteEmailToken(tokenData.email)
                res.status(400).send("Token expired")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/changeemail", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            let {newEmail, captchaResponse} = req.body as ChangeEmailParams
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!serverFunctions.verifyCaptcha(req, captchaResponse)) return void res.status(400).send("Bad captchaResponse")
            const badEmail = functions.validation.validateEmail(newEmail, enLocale)
            if (badEmail) return void res.status(400).send("Bad newEmail")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            const tokenData = await sql.token.emailTokenByEmail(newEmail)
            if (tokenData && new Date() <= new Date(tokenData.expires)) {
                res.status(400).send("Email already sent")
            }
            const token = crypto.randomBytes(32).toString("hex")
            const hashToken = crypto.createHash("sha256").update(`change-email:${req.session.username}:${token}`).digest("hex")
            await sql.token.insertEmailToken(newEmail, hashToken)
            const username = functions.util.toProperCase(req.session.username)
            const link = `${functions.config.getDomain()}/api/user/changeemail?token=${token}`
            await serverFunctions.email(newEmail, "Moepictures Email Address Change", functions.jsx.changeEmailJSX(username, link))
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/verifyemail", userLimiter, async (req: Request, res: Response) => {
        try {
            let token = req.query.token as string
            if (!token) return void res.status(400).send("Bad token")
            const hashToken = crypto.createHash("sha256").update(token.trim()).digest("hex")
            const tokenData = await sql.token.emailToken(hashToken)
            if (!tokenData) return void res.status(400).send("Bad token")
            const expireDate = new Date(tokenData.expires)
            const user = await sql.user.userByEmail(tokenData.email)
            if (user && new Date() <= expireDate) {
                let ip = serverFunctions.util.ip(req)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                await sql.transaction(async () => {
                    await sql.user.updateUser(user.username, "email", tokenData.email)
                    await sql.user.updateUser(user.username, "emailVerified", true)
                    await sql.token.deleteEmailToken(tokenData.email)
                    let message = `Welcome to Moepictures ${user.username}!\n\nHope you enjoy your stay (ﾉ^_^)ﾉ*:･ﾟ✧`
                    await serverFunctions.systemMessage(user.username, "Welcome to Moepictures!", message)
                    await sql.user.insertLoginHistory(user.username, "email verified", ip, device, region)
                })
                serverFunctions.notifications.pushMessage(user.username, "email verified")
                if (req.session.username === user.username) {
                    req.session.email = tokenData.email
                    req.session.emailVerified = true
                }
                res.status(200).redirect("/verify-email-success")
            } else {
                await sql.token.deleteEmailToken(tokenData.email)
                res.status(400).send("Token expired")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/verifyemail", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            let {email, captchaResponse} = req.body as VerifyEmailParams
            if (!req.session.username) return void res.status(403).send("Unauthorized")
            if (!serverFunctions.verifyCaptcha(req, captchaResponse)) return void res.status(400).send("Bad captchaResponse")
            const badEmail = functions.validation.validateEmail(email, enLocale)
            if (badEmail) return void res.status(400).send("Bad email")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            if (user.emailVerified) return void res.status(403).send("Email already verified")
            const tokenData = await sql.token.emailTokenByEmail(email)
            if (tokenData && new Date() <= new Date(tokenData.expires)) {
                res.status(400).send("Email already sent")
            }
            const token = crypto.randomBytes(32).toString("hex")
            const hashToken = crypto.createHash("sha256").update(token).digest("hex")
            await sql.transaction(async () => {
                await sql.token.insertEmailToken(email, hashToken)
                await sql.user.updateUser(user.username, "email", email)
            })
            const username = functions.util.toProperCase(req.session.username)
            const link = `${functions.config.getDomain()}/api/user/verifyemail?token=${token}`
            await serverFunctions.email(email, "Moepictures Email Address Verification", functions.jsx.verifyEmailJSX(username, link))
            req.session.email = email
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/changebio", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            let {bio} = req.body as {bio: string}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!bio) return void res.status(400).send("Bad bio")
            bio = bio.trim()
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")
            await sql.user.updateUser(req.session.username, "bio", bio)
            req.session.bio = bio
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/forgotpassword", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {email, captchaResponse} = req.body as ForgotPasswordParams
            if (!serverFunctions.verifyCaptcha(req, captchaResponse)) return void res.status(400).send("Bad captchaResponse")
            if (!email) {
                await functions.timeout(2000) 
                return void res.status(200).send("Success")
            }
            const user = await sql.user.userByEmail(email.trim())
            if (!user) {
                await functions.timeout(2000) 
                return void res.status(200).send("Success")
            }
            const tokenData = await sql.token.passwordToken(user.username)
            if (tokenData && new Date() <= new Date(tokenData.expires)) {
                res.status(200).send("Success")
            }
            const token = crypto.randomBytes(32).toString("hex")
            const hashToken =  await bcrypt.hash(token, 13)
            let ip = serverFunctions.util.ip(req)
            const device = functions.util.parseUserAgent(req.headers["user-agent"])
            const region = await serverFunctions.util.ipRegion(ip)
            await sql.transaction(async () => {
                await sql.token.insertPasswordToken(user.username, hashToken)
                await sql.user.insertLoginHistory(user.username, "password reset request", ip, device, region)
            })
            const username = functions.util.toProperCase(user.username)
            const link = `${functions.config.getDomain()}/reset-password?token=${token}&username=${user.username}`
            await serverFunctions.email(user.email!, "Moepictures Password Reset", functions.jsx.resetPasswordJSX(username, link))
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(200).send("Success")
        }
    })

    app.post("/api/user/resetpassword", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {username, password, token} = req.body as ResetPasswordParams
            if (!username || !token || !password) return void res.status(400).send("Bad username, token, or password")
            const badPassword = functions.validation.validatePassword(username, password, enLocale)
            if (badPassword) return void res.status(400).send("Bad password")
            const tokenData = await sql.token.passwordToken(username)
            if (!tokenData) return void res.status(400).send("Bad token")
            const matches = await bcrypt.compare(token, tokenData.token)
            if (!matches) return void res.status(400).send("Bad password")
            const expireDate = new Date(tokenData.expires)
            if (new Date() <= expireDate) {
                let ip = serverFunctions.util.ip(req)
                const device = functions.util.parseUserAgent(req.headers["user-agent"])
                const region = await serverFunctions.util.ipRegion(ip)
                const passwordHash = await bcrypt.hash(password, 13)
                const reset = await sql.transaction(async () => {
                    if (!await sql.token.deletePasswordToken(username, tokenData.token)) return false
                    await sql.user.updateUser(username, "password", passwordHash)
                    await sql.user.destroyOtherSessions(username, req.session.username === username ? req.sessionID : "")
                    await sql.user.insertLoginHistory(username, "password reset", ip, device, region)
                    return true
                })
                if (!reset) return void res.status(400).send("Bad token")
                res.status(200).send("Success")
            } else {
                await sql.token.deletePasswordToken(username, tokenData.token)
                res.status(400).send("Token expired")
            }
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/user/delete", csrfProtection, userLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.session.username) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")

            await sql.transaction(async () => {
                await sql.token.deleteEmailToken(user.email!)
                await sql.token.deletePasswordToken(user.username)
                await sql.token.deleteIPToken(user.username)
                await sql.token.deleteAPIKey(user.username)
                let deletionDate = new Date()
                deletionDate.setDate(deletionDate.getDate() + 90)
                await sql.user.updateUser(user.username, "deleted", true)
                await sql.user.updateUser(user.username, "deletionDate", deletionDate.toISOString())
            })
            req.session.destroy((err) => {
                if (err) throw err
                res.status(200).send("Success")
            })
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.put("/api/user/undelete", csrfProtection, userLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.session.username) return void res.status(403).send("Unauthorized")
            const user = await sql.user.user(req.session.username)
            if (!user) return void res.status(400).send("Bad username")

            await sql.transaction(async () => {
                await sql.user.updateUser(user.username, "deleted", false)
                await sql.user.updateUser(user.username, "deletionDate", null)
            })
            req.session.deleted = false
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/favorites", sessionLimiter, async (req: Request, res: Response) => {
        try {
            let {username, rating, offset, limit} = req.query as unknown as UserFavoritesParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            let favorites = [] as PostSearch[]
            if (username) {
                const user = await sql.user.user(username as string)
                if (!user || !user.publicFavorites) return void res.status(200).send([])
                favorites = await sql.favorite.favorites(username, Number(limit), Number(offset), "all", rating, "all+s", "date", true, req.session.username)
            } else {
                if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
                favorites = await sql.favorite.favorites(req.session.username, Number(limit), Number(offset), "all", rating, "all+s", "date", true, req.session.username)
            }
            favorites = favorites.filter((p) => !p.deleted)
            if (!permissions.isMod(req.session)) {
                favorites = favorites.filter((p) => !p.hidden)
            }
            if (!req.session.showR18) {
                favorites = favorites.filter((p) => !functions.post.isR18(p.rating))
            }
            for (let i = favorites.length - 1; i >= 0; i--) {
                const post = favorites[i]
                if (post.private) {
                    const categories = await serverFunctions.tags.tagCategories(post.tags)
                    if (!permissions.canPrivate(req.session, post, categories.artists)) favorites.splice(i, 1)
                }
            }
            if (req.session.captchaNeeded) favorites = functions.post.stripTags(favorites)
            serverFunctions.sendEncrypted(favorites, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/user/uploads", sessionLimiter, async (req: Request, res: Response) => {
        try {
            let {username, rating, offset, limit} = req.query as unknown as UserFavoritesParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            let uploads = [] as PostSearch[]
            if (username) {
                uploads = await sql.user.uploads(username, Number(limit), Number(offset), "all", rating, "all+s", "date", true, req.session.username)
            } else {
                if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
                uploads = await sql.user.uploads(req.session.username, Number(limit), Number(offset), "all", rating, "all+s", "date", true, req.session.username)
            }
            uploads = uploads.filter((p) => !p.deleted)
            if (!permissions.isMod(req.session)) {
                uploads = uploads.filter((p) => !p.hidden)
            }
            if (!req.session.showR18) {
                uploads = uploads.filter((p) => !functions.post.isR18(p.rating))
            }
            for (let i = uploads.length - 1; i >= 0; i--) {
                const post = uploads[i]
                if (post.private) {
                    const categories = await serverFunctions.tags.tagCategories(post.tags)
                    if (!permissions.canPrivate(req.session, post, categories.artists)) uploads.splice(i, 1)
                }
            }
            if (req.session.captchaNeeded) uploads = functions.post.stripTags(uploads)
            serverFunctions.sendEncrypted(uploads, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/user/favgroups", sessionLimiter, async (req: Request, res: Response) => {
        try {
            const username = req.query.username as string
            let favgroups = [] as Favgroup[]
            if (username) {
                const user = await sql.user.user(username as string)
                if (!user) return void res.status(200).send([])
                favgroups = await sql.favorite.favgroups(username)
                favgroups = favgroups.filter((f) => !f.private)
            } else {
                if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
                favgroups = await sql.favorite.favgroups(req.session.username)
            }
            serverFunctions.sendEncrypted(favgroups, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.get("/api/user/comments", sessionLimiter, async (req: Request, res: Response) => {
        try {
            let {query, sort, offset, limit, username} = req.query as unknown as UserCommentsParams
            if (!query) query = ""
            if (!offset) offset = 0
            if (!limit) limit = 100
            let comments = [] as CommentSearch[]
            if (username) {
                comments = await sql.comment.searchCommentsByUsername([username], query, sort, Number(offset), Number(limit))
            } else {
                if (!req.session.username || !req.session.emailVerified) return void res.status(400).send("Bad request")
                comments = await sql.comment.searchCommentsByUsername([req.session.username], query, sort, Number(offset), Number(limit))
            }
            for (let i = comments.length - 1; i >= 0; i--) {
                const comment = comments[i]
                if (comment.post.deleted) comments.splice(i, 1)
                if (!permissions.isMod(req.session)) {
                    if (comment.post.hidden) comments.splice(i, 1)
                }
                if (!req.session.showR18) {
                    if (functions.post.isR18(comment.post.rating)) comments.splice(i, 1)
                }
                if (comment.post.private) {
                    const tags = await sql.post.postTags(comment.post.postID)
                    const categories = await serverFunctions.tags.tagCategories(tags.map((tag) => tag.tag))
                    if (!permissions.canPrivate(req.session, comment.post, categories.artists)) comments.splice(i, 1)
                }
            }
            serverFunctions.sendEncrypted(comments, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request") 
        }
    })

    app.post("/api/user/ban", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {username, reason, deleteUnverifiedChanges, deleteHistoryChanges, 
            deleteComments, deleteMessages, days} = req.body as BanParams
            if (!username) return void res.status(400).send("Bad username")
            if (days && Number.isNaN(Number(days))) return void res.status(400).send("Bad days")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            if (req.session.username === username) return void res.status(400).send("Cannot perform action on yourself")
            const user = await sql.user.user(username)
            if (!user) return void res.status(400).send("Bad username")
            if (user.role === "admin" || user.role === "mod" || user.role === "system") return void res.status(400).send("Cannot perform action on this user")
            const sessionUsername = req.session.username
            const result = await sql.transaction(async () => {
                if (deleteUnverifiedChanges) {
                    // Delete unverified posts
                    const unverifiedPosts = await sql.search.unverifiedUserPosts(username)
                    for (const unverified of unverifiedPosts) {
                        await sql.post.deleteUnverifiedPost(unverified.postID)
                        for (let i = 0; i < unverified.images.length; i++) {
                            const file = functions.link.getImagePath(unverified.images[i].type, unverified.postID, unverified.images[i].order, unverified.images[i].filename)
                            await serverFunctions.files.deleteUnverifiedFile(file)
                        }
                    }
                    // Delete unverified post edits
                    const unverifiedPostEdits = await sql.search.unverifiedUserPostEdits(username)
                    for (const unverified of unverifiedPostEdits) {
                        await sql.post.deleteUnverifiedPost(unverified.postID)
                        for (let i = 0; i < unverified.images.length; i++) {
                            const file = functions.link.getImagePath(unverified.images[i].type, unverified.postID, unverified.images[i].order, unverified.images[i].filename)
                            await serverFunctions.files.deleteUnverifiedFile(file)
                        }
                    }
                    // Delete unverified post deletions
                    const postDeleteRequests = await sql.request.userPostDeleteRequests(username)
                    for (const postDeleteRequest of postDeleteRequests) {
                        await sql.request.deletePostDeleteRequest(username, postDeleteRequest.postID)
                    }
                    // Delete unverified tag aliasing
                    const aliasRequests = await sql.request.userAliasRequests(username)
                    for (const aliasRequest of aliasRequests) {
                        await sql.request.deleteAliasRequest(username, aliasRequest.tag)
                    }
                    // Delete unverified tag edits
                    const tagEditRequests = await sql.request.userTagEditRequests(username)
                    for (const tagEditRequest of tagEditRequests) {
                        await sql.request.deleteTagEditRequest(username, tagEditRequest.tag)
                    }
                    // Delete unverified tag deletions
                    const tagDeleteRequests = await sql.request.userTagDeleteRequests(username)
                    for (const tagDeleteRequest of tagDeleteRequests) {
                        await sql.request.deleteTagDeleteRequest(username, tagDeleteRequest.tag)
                    }
                    // Delete unverified groups
                    const groupRequests = await sql.request.userGroupRequests(username)
                    for (const groupRequest of groupRequests) {
                        await sql.request.deleteGroupRequest(username, groupRequest.requestID)
                    }
                    // Delete unverified group edits
                    const groupEditRequests = await sql.request.userGroupEditRequests(username)
                    for (const groupEditRequest of groupEditRequests) {
                        await sql.request.deleteGroupEditRequest(username, groupEditRequest.group)
                    }
                    // Delete unverified group deletions
                    const groupDeleteRequests = await sql.request.userGroupDeleteRequests(username)
                    for (const groupDeleteRequest of groupDeleteRequests) {
                        await sql.request.deleteGroupDeleteRequest(username, groupDeleteRequest.group)
                    }
                    // Delete unverified notes
                    const unverifiedNotes = await sql.note.userUnverifiedNotes(username)
                    for (const unverifiedNote of unverifiedNotes) {
                        await sql.note.deleteUnverifiedNote(unverifiedNote.noteID)
                    }
                    // Delete reports
                    const reports = await sql.report.userReports(username)
                    for (const report of reports) {
                        if (report.type === "comment") {
                            await sql.report.deleteCommentReport(report.reportID)
                        } else if (report.type === "thread") {
                            await sql.report.deleteThreadReport(report.reportID)
                        } else if (report.type === "reply") {
                            await sql.report.deleteReplyReport(report.reportID)
                        }
                    }
                }
                if (deleteComments) {
                    // Delete comments
                    const comments = await sql.comment.userComments(username)
                    for (const comment of comments) {
                        await sql.comment.deleteComment(comment.commentID)
                    }
                    // Delete threads
                    const threads = await sql.thread.userThreads(username)
                    for (const thread of threads) {
                        await sql.thread.deleteThread(thread.threadID)
                    }
                    // Delete replies
                    const replies = await sql.thread.userReplies(username)
                    for (const reply of replies) {
                        await sql.thread.deleteReply(reply.replyID)
                    }
                }
                if (deleteMessages) {
                    // Delete messages
                    const messages = await sql.message.userMessages(username)
                    for (const message of messages) {
                        await sql.message.deleteMessage(message.messageID)
                    }
                    // Delete message replies
                    const messageReplies = await sql.message.userMessageReplies(username)
                    for (const messageReply of messageReplies) {
                        await sql.message.deleteMessageReply(messageReply.replyID)
                    }
                }
                let revertPostIDs = new Set()
                let revertTagIDs = new Set()
                let revertGroupIDs = new Set()
                const revertNoteIDs = new Map<string, {postID: string, order: number}>()
                if (deleteHistoryChanges) {
                    // Revert post history
                    const postHistory = await sql.history.userPostHistory(username)
                    for (const history of postHistory) {
                        for (const image of [...history.images, ...(history.upscaledImages || [])]) {
                            if (image?.startsWith("history/") && !await sql.history.postImageReferenced(history.postID, image, history.historyID)) {
                                let r18 = functions.post.isR18(history.rating)
                                await serverFunctions.files.deleteFile(image, r18)
                            }
                        }
                        await sql.history.deletePostHistory(history.historyID)
                        revertPostIDs.add(history.postID)
                    }
                    // Revert tag history
                    const tagHistory = await sql.history.userTagHistory(username)
                    for (const history of tagHistory) {
                        if (history.image?.startsWith("history/") && !await sql.history.tagImageReferenced(history.tag, history.image, history.historyID)) {
                            await serverFunctions.files.deleteFile(history.image, false)
                        }
                        await sql.history.deleteTagHistory(history.historyID)
                        revertTagIDs.add(history.tag)
                    }
                    // Revert group history
                    const groupHistory = await sql.history.userGroupHistory(username)
                    for (const history of groupHistory) {
                        await sql.history.deleteGroupHistory(history.historyID)
                        revertGroupIDs.add(history.slug)
                    }
                    // Revert note history
                    const noteHistory = await sql.history.userNoteHistory(username)
                    for (const history of noteHistory) {
                        await sql.history.deleteNoteHistory(history.historyID)
                        revertNoteIDs.set(`${history.postID}:${history.order}`, {postID: history.postID, order: history.order})
                    }
                }
                await sql.report.insertBan(username, user.ips?.[0] || "", sessionUsername, reason)
                await sql.user.updateUser(username, "banned", true)
                let banDuration = ""
                if (days) {
                    let expiration = new Date()
                    expiration.setDate(expiration.getDate() + Number(days))
                    banDuration = functions.date.timeUntil(expiration.toISOString(), enLocale)
                    await sql.user.updateUser(username, "banExpiration", expiration.toISOString())
                }
                const message = `You have been banned for breaking the site rules. You can still view the site but you won't be able to interact with other users or edit content.${reason ? `\n\nHere is a provided reason: ${reason}` : ""}${banDuration ? `\n\nBan duration: ${banDuration}` : ""}`
                await serverFunctions.systemMessage(username, "Notice: You were banned", message)
                return {revertPostIDs: Array.from(revertPostIDs), revertTagIDs: Array.from(revertTagIDs),
                    revertGroupIDs: Array.from(revertGroupIDs), revertNoteIDs: Array.from(revertNoteIDs.values())}
            })
            res.status(200).json(result)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/unban", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {username} = req.body as {username: string}
            if (!username) return void res.status(400).send("Bad username")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isMod(req.session)) return void res.status(403).end()
            if (req.session.username === username) return void res.status(400).send("Cannot perform action on yourself")
            const user = await sql.user.user(username)
            if (!user) return void res.status(400).send("Bad username")
            if (user.role === "admin" || user.role === "mod") return void res.status(400).send("Cannot perform action on this user")
            await sql.transaction(async () => {
                const activeBan = await sql.report.activeBan(username)
                if (activeBan) await sql.report.updateBan(activeBan.banID, "active", false)
                await sql.user.updateUser(username, "banned", false)
                await sql.user.updateUser(username, "banExpiration", null)
                const message = `You have been unbanned. You may interact on the site again, but don't repeat the behavior that got you banned because you likely won't get another chance.`
                await serverFunctions.systemMessage(username, "Notice: You were unbanned", message)
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/ban", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const username = req.query.username as string
            if (!username) return void res.status(400).send("Bad username")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (req.session.username !== username && !permissions.isMod(req.session)) return void res.status(403).send("No permission to view ban")
            const ban = await sql.report.activeBan(username)
            serverFunctions.sendEncrypted(ban, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/promote", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {username, role} = req.body as {username: string, role: UserRole}
            if (!username) return void res.status(400).send("Bad username")
            if (!functions.validation.validRole(role)) return void res.status(400).send("Bad role")
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (!permissions.isAdmin(req.session)) return void res.status(403).end()
            const user = await sql.user.user(username)
            if (!user) return void res.status(400).send("Bad username")
            if (user.role === role) return void res.status(200).send("Success")

            if (username === process.env.OWNER_NAME || username === "moepictures") {
                return void res.status(403).end()
            }

            if (role === "admin" || role === "mod" || role === "curator") {
                if (!user.$2fa) return void res.status(400).send("User doesn't have 2fa")
            }
            
            await sql.transaction(async () => {
                let premiumPromotion = false
                let premiumExpiration = user.premiumExpiration ? new Date(user.premiumExpiration) : new Date()
                if (role === "premium" && premiumExpiration <= new Date()) {
                    premiumExpiration.setFullYear(premiumExpiration.getFullYear() + 1)
                    await sql.user.updateUser(username, "premium", true)
                    await sql.user.updateUser(username, "premiumExpiration", premiumExpiration.toISOString())
                    premiumPromotion = true
                }
                if (role !== "premium") {
                    await sql.user.updateUser(username, "role", role)
                }

                let isDemotion = functions.validation.isDemotion(user.role, role)
                if (isDemotion) {
                    const message = `You have been demoted to ${role}.`
                    await serverFunctions.systemMessage(username, `Notice: Your account was demoted to ${role}`, message)
                } else {
                    if (role === "admin") {
                        const message = `You have been promoted to the role of admin. You now have access to all special privileges, including deleting posts and promoting others. Thanks for being one of our highest trusted members!\n\nYou must have 2FA enabled to keep this role.`
                        await serverFunctions.systemMessage(username, "Notice: Your account was promoted to admin", message)
                    }
                    if (role === "mod") {
                        const message = `You have been promoted to the role of mod. You now have access to the mod queue where you approve posts and can take moderation actions such as banning users. Thanks for being a trusted member!\n\nYou must have 2FA enabled to keep this role.`
                        await serverFunctions.systemMessage(username, "Notice: Your account was promoted to mod", message)
                    }
                    if (premiumPromotion) {
                        const message = `Your account has been upgraded to premium. You can now access all the premium features. Thank you for supporting us!\n\nYour membership will last until ${functions.date.prettyDate(premiumExpiration, enLocale)}.`
                        await serverFunctions.systemMessage(username, "Notice: Your account was upgraded to premium", message)
                    }
                    if (role === "curator") {
                        const message = `Your account has been upgraded to curator. You can now upload directly without passing through the mod queue. Thanks for your great contributions!\n\nYou must have 2FA enabled to keep this role.`
                        await serverFunctions.systemMessage(username, "Notice: Your account was upgraded to curator", message)
                    }
                    if (role === "contributor") {
                        const message = `Your account has been upgraded to contributor. You can now edit posts and tags without passing through the mod queue. Thanks for your edits!`
                        await serverFunctions.systemMessage(username, "Notice: Your account was upgraded to contributor", message)
                    }
                }
            })
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/checkmail", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const unread = await sql.message.grabUnread(req.session.username)
            serverFunctions.sendEncrypted(unread.length ? true : false, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/history", userLimiter, async (req: Request, res: Response) => {
        try {
            let {query, sort, offset, limit} = req.query as SearchHistoryParams
            if (!offset) offset = 0
            if (!limit) limit = 100
            if (!req.session.username || !req.session.emailVerified) {
                return void serverFunctions.sendEncrypted([], req, res)
            }
            if (!permissions.isPremium(req.session)) {
                return void serverFunctions.sendEncrypted([], req, res)
            }
            const result = await sql.history.userSearchHistory(req.session.username, Number(limit), Number(offset), query, 
                undefined, undefined, undefined, sort)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.delete("/api/user/history/delete", csrfProtection, userLimiter, async (req: Request, res: Response) => {
        try {
            const {postID, all} = req.query as {postID?: string, all?: boolean}
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            if (all) {
                await sql.history.deleteAllSearchHistory(req.session.username)
                return void res.status(200).send("Success")
            }
            if (!postID || Number.isNaN(Number(postID))) return void res.status(400).send("Bad postID")
            await sql.history.deleteSearchHistory(postID, req.session.username)
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/login/history", userLimiter, async (req: Request, res: Response) => {
        try {
            if (!req.session.username || !req.session.emailVerified) return void res.status(403).send("Unauthorized")
            const result = await sql.user.loginHistory(req.session.username)
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/edit/counts", userLimiter, async (req: Request, res: Response) => {
        try {
            let username = req.query.username as string
            if (!username) username = req.session.username!
            if (!username) return void res.status(400).send("No username")
            const [postEdits, tagEdits, noteEdits, groupEdits] = await Promise.all([
                sql.history.userPostHistoryCount(username),
                sql.history.userTagHistoryCount(username),
                sql.history.userNoteHistoryCount(username),
                sql.history.userGroupHistoryCount(username)
            ])
            const json = {postEdits, tagEdits, noteEdits, groupEdits} as EditCounts
            serverFunctions.sendEncrypted(json, req, res)
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.post("/api/user/cookieconsent", csrfProtection, sessionLimiter, async (req: Request, res: Response) => {
        try {
            const {consent} = req.body as {consent: boolean | null}
            req.session.cookieConsent = consent
            if (req.session.username) {
                await sql.user.updateUser(req.session.username, "cookieConsent", consent)
            }
            res.status(200).send("Success")
        } catch (e) {
            console.log(e)
            res.status(400).send("Bad request")
        }
    })

    app.get("/api/user/forumposts", userLimiter, async (req: Request, res: Response, next: NextFunction) => {
        try {
            let {username, query, sort, offset} = req.query as unknown as ForumPostSearchParams
            if (!sort) sort = "random"
            if (!username) username = req.session.username!
            if (!username) return void res.status(400).send("Bad username")
            if (!functions.validation.validThreadSort(sort)) return void res.status(400).send("Invalid sort")
            const search = query?.trim() ?? ""
            let result = await sql.thread.forumPosts(username, search, sort, Number(offset))
            if (!req.session.showR18) {
                result = result.filter((t) => !t.r18)
            }
            serverFunctions.sendEncrypted(result, req, res)
        } catch (e) {
            console.log(e)
            return void res.status(400).send("Bad request")
        }
    })
}

export default UserRoutes