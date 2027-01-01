/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import path from "path"
import localforage from "localforage"
import functions from "./Functions"
import decryption from "../structures/Decryption"
import {GetEndpoint, PostEndpoint, PutEndpoint, DeleteEndpoint, Session,  PostSearchParams} from "../types/Types"

export default class HTTPFunctions {
    public static privateKey = ""
    public static privateKeyLock = false
    public static serverPublicKey = ""
    public static publicKeyLock = false
    public static lockManager = {} as {[key: string]: Promise<any> | null}

    public static request = async (url: string, options: RequestInit | (() => Promise<Response>)): Promise<Response> => {
        const send = typeof options === "function" ? options : () => fetch(url, options)
        const response = await send()
        if (response.status !== 428 || response.headers.get("X-Attestation") !== "required" ||
            new URL(url, location.href).origin !== location.origin) {
                return response
        }
        await functions.attest.verify({
            challenge: () => this.get("/api/attestation/challenge", null, {} as Session),
            verify: (body) => fetch("/api/attestation/verify", {
                method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)
            })
        })
        return send()
    }

    public static getBuffer = async (link: string, headers?: HeadersInit) => {
        try {
            let buffer = await this.request(link, {headers, credentials: "include"}).then((r) => r.arrayBuffer())
            return buffer
        } catch {
            return new ArrayBuffer(0)
        }
    }
    
    public static postBuffer = async (link: string, data: unknown, session: Session, moreHeaders?: {[key: string]: string}) => {
        const headers = {"Content-Type": "application/json", "x-csrf-token": session.csrfToken, ...moreHeaders}
        return this.request(link, {method: "POST", headers, credentials: "include", body: JSON.stringify(data)}).then((r) => r.arrayBuffer())
    }

    public static refreshKeys = async () => {
        localStorage.removeItem("publicKey")
        localStorage.removeItem("privateKey")
        this.serverPublicKey = ""
        this.privateKey = ""
    }

    public static updateClientKeys = async (session: Session, setSessionFlag?: (value: boolean) => void) => {
        if (this.privateKey) return this.privateKey
        if (this.privateKeyLock) await functions.timeout(1000 + Math.random() * 1000)
        if (!this.privateKey) {
            this.privateKeyLock = true
            const savedPublicKey = await localforage.getItem("publicKey") as string
            const savedPrivateKey = await localforage.getItem("privateKey") as string
            if (savedPublicKey && savedPrivateKey) {
                await functions.http.post("/api/client-key", {publicKey: savedPublicKey}, session, setSessionFlag)
                this.privateKey = savedPrivateKey
            } else {
                const keys = decryption.generateKeys()
                await functions.http.post("/api/client-key", {publicKey: keys.publicKey}, session, setSessionFlag)
                await localforage.setItem("publicKey", keys.publicKey)
                await localforage.setItem("privateKey", keys.privateKey)
                this.privateKey = keys.privateKey
            }
        }
        return this.privateKey
    }

    public static updateServerPublicKey = async (session: Session, setSessionFlag?: (value: boolean) => void) => {
        if (this.serverPublicKey) return this.serverPublicKey
        if (this.publicKeyLock) await functions.timeout(1000 + Math.random() * 1000)
        if (!this.serverPublicKey) {
            this.publicKeyLock = true
            const response = await functions.http.post("/api/server-key", null, session, setSessionFlag)
            this.serverPublicKey = response.publicKey
        }
        return this.serverPublicKey
    }

    public static arrayBufferToJSON = (arrayBuffer: ArrayBuffer) => {
        if (!arrayBuffer.byteLength) return undefined
        const text = new TextDecoder("utf-8").decode(arrayBuffer)
        try {
            const json = JSON.parse(text)
            return json
        } catch {
            return null
        }
    }

    public static get = async <T extends string>(endpoint: T, params: GetEndpoint<T>["params"], session: Session, 
        setSessionFlag?: (value: boolean) => void, noLock?: boolean) => {
        const privateKey = await this.updateClientKeys(session)
        const serverPublicKey = await this.updateServerPublicKey(session)
        const headers = {"x-csrf-token": session.csrfToken}

        let cacheKey = `${endpoint}_${JSON.stringify(params)}`
        const cacheable = endpoint !== "/api/attestation/challenge" && (params as PostSearchParams)?.sort !== "random"
        if (cacheable) {
            let cachedResponse = functions.cache.cachedResponses.get(cacheKey)
            if (cachedResponse && Date.now() < cachedResponse.expires) {
                return cachedResponse.data as GetEndpoint<T>["response"]
            } else {
                functions.cache.cachedResponses.delete(cacheKey)
            }
        }

        try {
            let response: Response
            let parsedURL = functions.util.parseURLParams(endpoint, params)
            if (noLock) {
                response = await this.request(parsedURL, {headers, credentials: "include"})
            } else {
                if (!this.lockManager[parsedURL]) {
                    this.lockManager[parsedURL] = this.request(parsedURL, {headers, credentials: "include"})
                }
                const request = this.lockManager[parsedURL]!
                try {
                    response = await request
                } finally {
                    if (this.lockManager[parsedURL] === request) this.lockManager[parsedURL] = null
                }
            }
            if (endpoint === "/api/attestation/challenge" && response.status === 401) {
                const publicKey = await localforage.getItem<string>("publicKey")
                if (publicKey) {
                    await this.post("/api/client-key", {publicKey}, session)
                    response = await this.request(parsedURL, {headers, credentials: "include"})
                }
            }
            if (!response.ok && endpoint === "/api/attestation/challenge") {
                throw new Error(`Challenge request failed`)
            }
            if (response.status === 404) throw new Error("404")
            if (response.status === 403) throw new Error("403")
            if (!response.ok) throw new Error(await response.text())

            let arrayBuffer = await response.clone().arrayBuffer()

            if (response.headers.get("X-Encrypted-Content-Encoding") === "gzip") {
                const compressed = decryption.decryptAPI(arrayBuffer, privateKey, serverPublicKey, session)
                if (!compressed?.byteLength) throw new Error("Failed to decrypt gzip response")
                const stream = new Blob([new Uint8Array(compressed)]).stream().pipeThrough(new DecompressionStream("gzip"))
                const data = await new Response(stream).json()
                if (cacheable) functions.cache.cachedResponses.set(cacheKey, {data, expires: Date.now() + functions.cache.cacheDuration})
                return data as GetEndpoint<T>["response"]
            }

            const json = functions.http.arrayBufferToJSON(arrayBuffer)
            if (json !== null) {
                if (cacheable) functions.cache.cachedResponses.set(cacheKey, {data: json, expires: Date.now() + functions.cache.cacheDuration})
                return json as GetEndpoint<T>["response"]
            }
            let decrypted = decryption.decryptAPI(arrayBuffer, privateKey, serverPublicKey, session)?.toString()
            try {
                decrypted = JSON.parse(decrypted!)
            } catch {}
            if (cacheable) functions.cache.cachedResponses.set(cacheKey, {data: decrypted, expires: Date.now() + functions.cache.cacheDuration})
            return decrypted as GetEndpoint<T>["response"]
        } catch (err: any) {
            if (err.message.includes("No public key")) this.refreshKeys()
            return Promise.reject(err)
        }
    }

    public static post = async <T extends string>(endpoint: T, data: PostEndpoint<T>["params"], session: Session, 
        setSessionFlag?: (value: boolean) => void) => {
        const headers = {"Content-Type": "application/json", "x-csrf-token": session.csrfToken}
        try {
            let body = data ? JSON.stringify(data) : null
            let response = await this.request(endpoint, {method: "POST", headers, credentials: "include", body})
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as PostEndpoint<T>["response"]
        } catch (err: any) {
            return Promise.reject(err)
        }
    }

    public static postForm = async <T extends string>(endpoint: T, data: PostEndpoint<T>["params"], session: Session, 
        setSessionFlag?: (value: boolean) => void, onProgress?: (value: number) => void) => {
        const body = data as FormData
        const headers = {"x-csrf-token": session.csrfToken}
        const send = () => new Promise<Response>((resolve, reject) => {
            const xhr = new XMLHttpRequest()
            xhr.open("POST", endpoint)
            xhr.withCredentials = true
            xhr.setRequestHeader("x-csrf-token", session.csrfToken)
            xhr.upload.onprogress = ({loaded, total}) => {
                if (total) onProgress?.(loaded / total)
            }
            xhr.onload = () => resolve(new Response(xhr.responseText || null, {
                status: xhr.status, headers: {"X-Attestation": xhr.getResponseHeader("X-Attestation") || ""}
            }))
            xhr.onerror = xhr.onabort = () => reject(new Error("Upload failed"))
            xhr.send(body)
        })
        const response = await this.request(endpoint, onProgress ? send : {method: "POST", headers, credentials: "include", body})
        let text = await response.text()
        if (!response.ok) throw new Error(text)
        try {
            text = JSON.parse(text)
        } catch {}
        return text as PostEndpoint<T>["response"]
    }

    public static put = async <T extends string>(endpoint: T, data: PutEndpoint<T>["params"], session: Session, 
        setSessionFlag?: (value: boolean) => void) => {
        const headers = {"Content-Type": "application/json", "x-csrf-token": session.csrfToken}
        try {
            let body = data ? JSON.stringify(data) : null
            let response = await this.request(endpoint, {method: "PUT", headers, credentials: "include", body})
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as PutEndpoint<T>["response"]
        } catch (err: any) {
            return Promise.reject(err)
        }
    }

    public static delete = async <T extends string>(endpoint: T, params: DeleteEndpoint<T>["params"], session: Session, 
        setSessionFlag?: (value: boolean) => void) => {
        const headers = {"x-csrf-token": session.csrfToken}
        try {
            const parsedURL = functions.util.parseURLParams(endpoint, params)
            let response = await this.request(parsedURL, {method: "DELETE", headers, credentials: "include"})
            let text = await response.text()
            if (!response.ok) throw new Error(text)
            try {
                text = JSON.parse(text)
            } catch {}
            return text as DeleteEndpoint<T>["response"]
        } catch (err: any) {
            return Promise.reject(err)
        }
    }

    public static proxyImage = async (link: string, session: Session, setSessionFlag: (value: boolean) => void) => {
        try {
            const images = await functions.http.post(`/api/misc/proxy-images`, {url: encodeURIComponent(link)}, session, setSessionFlag)
            let files = [] as File[]
            for (let i = 0; i < images.length; i++) {
                const blob = new Blob([new Uint8Array(images[i].data)])
                const file = new File([blob], path.basename(link) + ".png")
                files.push(file)
            }
            return files
        } catch {
            const response = await fetch(link, {headers: {Referer: "https://www.pixiv.net/"}}).then((r) => r.arrayBuffer())
            const blob = new Blob([new Uint8Array(response)])
            const file = new File([blob], path.basename(link) + ".png")
            return [file]
        }
    }

    public static getImageOrFallback = async (path: string, fallback: string) => {
        return new Promise<string>((resolve) => {
          const img = new window.Image()
          img.src = path
          img.onload = () => resolve(path)
          img.onerror = () => resolve(fallback)
        })
    }

    public static linkExists = async (link: string) => {
        const response = await fetch(link, {method: "HEAD"}).then((r) => r.status)
        return response !== 404
    }

    public static followRedirect = async (link: string) => {
        const response = await fetch(link, {method: "HEAD", redirect: "follow"})
        return response.url
    }

    public static followRedirects = async (link: string) => {
        let redirects = [] as string[]
        let currentLink = link

        while (true) {
            redirects.push(currentLink)

            const response = await fetch(currentLink, {redirect: "manual"})
            const location = response.headers.get("location")
            if (!location) break

            currentLink = new URL(location, currentLink).href
        }

        return redirects
    }
}