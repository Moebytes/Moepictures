/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {randomBytes, verify, X509Certificate} from "crypto"
import {NextFunction, Request, Response} from "express"
import fs from "fs"
import {google, playintegrity_v1} from "googleapis"
import {CborDecoder} from "@jsonjoy.com/json-pack/lib/cbor/CborDecoder"
import jsrsasign from "jsrsasign"
import path from "path"
import functions from "../functions/Functions"
import serverFunctions from "./ServerFunctions"
import sql from "../sql/SQLQuery"

const bundleID = "com.moebytes.moepictures"
const appID = `EKBT5ADU6E.${bundleID}`
const development = process.env.TESTING === "yes"
const challengeTTL = 5 * 60
const scope = appID + (development ? ":development" : ":production")
const aaguid = Buffer.from(development ? "appattestdevelop" : "appattest".padEnd(16, "\0"))

export default class ServerAttest {
    private static challenges = new Map<string, number>()
    private static root: X509Certificate
    private static play: playintegrity_v1.Playintegrity

    public static init = () => {
        this.root = new X509Certificate(fs.readFileSync(path.resolve("assets/certificates/AppleAppAttestationRootCA.pem")))
        const auth = new google.auth.GoogleAuth({
            credentials: {
                client_email: process.env.GOOGLE_CLIENT_EMAIL,
                private_key: process.env.GOOGLE_PRIVATE_KEY!.replace(/\\n/g, "\n")
            },
            scopes: ["https://www.googleapis.com/auth/playintegrity"]
        })
        this.play = google.playintegrity({version: "v1", auth})
    }

    public static isVerified = (req: Request) => {
        return req.session.apiKey || (req.session.attestedUntil ?? 0) > Date.now()
    }

    public static protect = (req: Request, res: Response, next: NextFunction) => {
        if (this.isVerified(req)) return next()
        res.set("Cache-Control", "no-store").set("X-Attestation", "required").status(428).send("Attestation required")
    }

    public static verifyWeb = async (challenge: string, token: string) => {
        const secret = process.env.TURNSTILE_SECRET_KEY!
        const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
            method: "POST", body: new URLSearchParams({secret, response: token}), signal: AbortSignal.timeout(10000)
        })
        if (!response.ok) return false
        const result = await response.json()
        return result.success === true && result.hostname === new URL(functions.config.getDomain()).hostname &&
            result.action === "session" && result.cdata === challenge
    }

    public static verifyAndroid = async (challenge: string, token: string) => {
        const {data} = await this.play.v1.decodeIntegrityToken({packageName: bundleID, requestBody: {integrityToken: token}},
            {timeout: 10000, retry: false})
        const payload = data.tokenPayloadExternal
        const request = payload?.requestDetails
        return request?.requestPackageName === bundleID && request.requestHash === serverFunctions.util.sha256(challenge).toString("base64url") &&
            Math.abs(Date.now() - Number(request.timestampMillis)) < 300000 &&
            payload?.appIntegrity?.packageName === bundleID && payload.appIntegrity.appRecognitionVerdict === "PLAY_RECOGNIZED" &&
            payload.accountDetails?.appLicensingVerdict === "LICENSED" &&
            payload.deviceIntegrity?.deviceRecognitionVerdict?.includes("MEETS_DEVICE_INTEGRITY") === true
    }

    private static decode = (raw: Buffer) => {
        const decoder = new CborDecoder()
        decoder.validate(raw)
        decoder.reader.reset(raw)
        return decoder.readAsMap()
    }

    private static validDistribution = (auth: Buffer, offset: number) => {
        if (auth.length === offset) return !(auth[32] & 0x80)
        const extensions = this.decode(auth.subarray(offset))
        let category = extensions.get("apple_validation_category_01")
        if (category === undefined) return true
        if (category instanceof Uint8Array) {
            if (category.length !== 4) return false
            category = Buffer.from(category).readUInt32LE()
        }
        return development ? category === 3 : category === 2 || category === 4
    }

    private static issuedBy = (cert: X509Certificate, issuer: X509Certificate) => {
        return issuer.ca && cert.checkIssued(issuer) && cert.verify(issuer.publicKey)
    }

    public static verifyApple = async (challenge: string, keyID: string | undefined, token: string, assertion: boolean) => {
        if (typeof keyID !== "string" || !keyID) return false
        const data = this.decode(Buffer.from(token, "base64"))
        const authData = data.get(assertion ? "authenticatorData" : "authData")
        if (!(authData instanceof Uint8Array)) return false
        const auth = Buffer.from(authData)
        if (!auth.subarray(0, 32).equals(serverFunctions.util.sha256(appID))) return false
        const counter = auth.readUInt32BE(33)
        const signed = Buffer.concat([auth, serverFunctions.util.sha256(challenge)])

        if (assertion) {
            const pem = await sql.token.attestKey(scope, keyID)
            if (!pem) return "unknown-key"
            const signature = data.get("signature")
            if (!(signature instanceof Uint8Array) || !verify("sha256", signed, pem, signature)) return false
            if (!this.validDistribution(auth, 37)) return false
            return sql.token.updateAttestCounter(scope, keyID, counter)
        }

        if (data.get("fmt") !== "apple-appattest" || counter || !auth.subarray(37, 53).equals(aaguid)) return false
        const statement = data.get("attStmt") as {x5c: Uint8Array[], receipt: Uint8Array}
        const leaf = new X509Certificate(statement.x5c[0])
        const intermediate = new X509Certificate(statement.x5c[1])
        if (leaf.ca || !this.issuedBy(leaf, intermediate) || !this.issuedBy(intermediate, this.root)) return false
        const now = Date.now()
        if (![leaf, intermediate, this.root].every((cert) => 
            Date.parse(cert.validFrom) <= now && now <= Date.parse(cert.validTo))) return false

        const hex = leaf.raw.toString("hex")
        const cert = new jsrsasign.X509()
        cert.readCertHex(hex)
        const extension = cert.getExtInfo("1.2.840.113635.100.8.2")
        if (!extension || jsrsasign.ASN1HEX.getTLV(hex, extension.vidx) !== "3024a1220420" + serverFunctions.util.sha256(signed).toString("hex")) return false

        const key = leaf.publicKey.export({format: "jwk"})
        if (key.crv !== "P-256" || !key.x || !key.y) return false
        const id = serverFunctions.util.sha256(Buffer.concat([Buffer.from([4]), Buffer.from(key.x, "base64url"), Buffer.from(key.y, "base64url")]))
        if (id.toString("base64") !== keyID || auth.readUInt16BE(53) !== 32 || !auth.subarray(55, 87).equals(id)) return false

        const cose = new CborDecoder()
        cose.reader.reset(auth.subarray(87))
        cose.skipAny()
        if (!this.validDistribution(auth, 87 + cose.reader.x)) return false
        const pem = leaf.publicKey.export({format: "pem", type: "spki"}).toString()
        return sql.token.insertAttestKey(scope, keyID, pem, Buffer.from(statement.receipt))
    }

    private static challengeKey = (sessionID: string, challenge: string) => {
        return "attest:" + serverFunctions.util.sha256(`${sessionID}:${challenge}`).toString("base64url")
    }

    public static createChallenge = async (sessionID: string) => {
        const challenge = randomBytes(32).toString("base64url")
        const key = this.challengeKey(sessionID, challenge)
        const saved = await sql.setCache(key, true, challengeTTL)
        if (saved === null) return null
        if (saved === undefined) {
            this.challenges.set(key, Date.now() + challengeTTL * 1000)
            setTimeout(() => this.challenges.delete(key), challengeTTL * 1000).unref()
        }
        return challenge
    }

    public static consumeChallenge = async (sessionID: string, challenge: string) => {
        const key = this.challengeKey(sessionID, challenge)
        const expires = this.challenges.get(key)
        if (!expires) return await sql.removeCache(key) === 1
        this.challenges.delete(key)
        return expires > Date.now()
    }
}