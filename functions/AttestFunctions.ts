/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {GetEndpoint, PostEndpoint} from "../types/Types"

interface Turnstile {
    render: (element: HTMLElement, options: {
        sitekey: string, action: string, cData: string, callback: (token: string) => void,
        "error-callback": () => void, "expired-callback": () => void, retry: "never"
    }) => string
    remove: (widget: string) => void
}

interface AttestRequest {
    challenge: () => Promise<GetEndpoint<"/api/attestation/challenge">["response"]>
    verify: (body: PostEndpoint<"/api/attestation/verify">["params"]) => Promise<Response>
}

export default class AttestFunctions {
    private static pending: Promise<void> | null = null

    private static loadTurnstile = async () => {
        const browser = window as Window & {turnstile?: Turnstile}
        if (browser.turnstile) return browser.turnstile
        return new Promise<Turnstile>((resolve, reject) => {
            const script = document.createElement("script")
            const fail = () => {
                clearTimeout(timer)
                script.remove()
                reject(new Error("Turnstile unavailable"))
            }
            const timer = window.setTimeout(fail, 15000)
            script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            script.onload = () => {
                clearTimeout(timer)
                if (browser.turnstile) resolve(browser.turnstile)
                else fail()
            }
            script.onerror = fail
            document.head.appendChild(script)
        })
    }

    private static getToken = async (sitekey: string, challenge: string) => {
        const turnstile = await this.loadTurnstile()
        const container = document.body.appendChild(document.createElement("div"))
        let widget = ""
        let timer = 0
        try {
            return await new Promise<string>((resolve, reject) => {
                const fail = () => reject(new Error("Verification failed"))
                timer = window.setTimeout(fail, 90000)
                widget = turnstile.render(container, {
                    sitekey, action: "session", cData: challenge, callback: resolve,
                    "error-callback": fail, "expired-callback": fail, retry: "never"
                })
            })
        } finally {
            clearTimeout(timer)
            if (widget) turnstile.remove(widget)
            container.remove()
        }
    }

    private static verifySession = async (request: AttestRequest) => {
        const data = await request.challenge()
        if (data.verified) return
        const {challenge, siteKey} = data
        const token = await this.getToken(siteKey, challenge)
        const result = await request.verify({platform: "web", challenge, token})
        if (!result.ok) throw new Error("Verification failed")
    }

    public static verify = (request: AttestRequest) => {
        this.pending ??= this.verifySession(request).catch((error) => {
            if (window.confirm("Challenge verification failed. Retry?")) window.location.reload()
            throw error
        }).finally(() => {
            this.pending = null
        })
        return this.pending
    }
}