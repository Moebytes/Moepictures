/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import assert from "assert/strict"
import {test} from "../Test.ts"
import {client, rows, one, androidPurchase, sql} from "../Helpers.ts"
import {SignedDataVerifier} from "@apple/app-store-server-library"
import {OAuth2Client} from "google-auth-library"

const verify = "premium/verify-purchase"
const ios = {platform: "ios", purchaseToken: "test-purchase"}
const android = {platform: "android", purchaseToken: "test-purchase"}

test("POST /api/premium/verify-purchase: validates Apple subscriptions", async (t) => {
    const alice = await client("alice")
    const bob = await client("bob")
    const transaction = {appAccountToken: (await alice.session()).accountToken, productId: "other", revocationDate: undefined as number | undefined,
        originalTransactionId: "original", transactionId: "purchase", expiresDate: Date.now() + 86400000}
    t.mock.method(SignedDataVerifier.prototype, "verifyAndDecodeTransaction", async () => transaction)
    assert.equal(await alice.post(verify, ios), false)
    transaction.productId = "com.moebytes.moepictures.premium.monthly"
    assert.equal(await bob.post(verify, ios), false)
    assert.deepEqual(await rows("SELECT * FROM subscriptions"), [])
    assert.equal(await alice.post(verify, ios), true)
    assert.equal((await alice.session()).premium, true)
    assert.equal((await one("SELECT username FROM subscriptions")).username, "alice")
    transaction.revocationDate = Date.now()
    assert.equal(await alice.post(verify, ios), false)
    assert.equal((await alice.session()).premium, false)
})

test("POST /api/apple/notifications: deduplicates renewals", async (t) => {
    const alice = await client("alice")
    const notification = {notificationUUID: "renewal", notificationType: "DID_RENEW", data: {signedTransactionInfo: "info"}}
    const transaction = {appAccountToken: (await alice.session()).accountToken, originalTransactionId: "original",
        transactionId: "renewal", productId: "com.moebytes.moepictures.premium.yearly", expiresDate: Date.now() + 86400000}
    t.mock.method(SignedDataVerifier.prototype, "verifyAndDecodeNotification", async () => notification)
    const decode = t.mock.method(SignedDataVerifier.prototype, "verifyAndDecodeTransaction", async () => transaction)
    const notify = () => alice.post("apple/notifications", {signedPayload: "notification"})
    await notify()
    await notify()
    assert.equal(decode.mock.callCount(), 1)
    assert.equal((await alice.session()).premium, true)
    notification.notificationUUID = "expired"
    notification.notificationType = "EXPIRED"
    transaction.expiresDate = Date.now() - 10000
    await notify()
    assert.equal((await alice.session()).premium, false)
    assert.equal((await one("SELECT platform FROM subscriptions")).platform, "ios")
    assert.deepEqual((await rows("SELECT event FROM \"subscription events\" ORDER BY \"eventID\"")).map((r) => r.event),
        ["DID_RENEW", "EXPIRED"])
})

test("POST /api/google/notifications: validates and revokes once", async (t) => {
    const alice = await client("alice")
    const item = {productId: "com.moebytes.moepictures.premium", latestSuccessfulOrderId: "order",
        offerDetails: {basePlanId: "unknown"}, expiryTime: new Date(Date.now() + 86400000).toISOString()}
    const data = {externalAccountIdentifiers: {obfuscatedExternalAccountId: (await alice.session()).accountToken},
        subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", lineItems: [item]}
    androidPurchase.mock.mockImplementation(async () => ({data}))
    t.after(() => androidPurchase.mock.restore())
    assert.equal(await alice.post(verify, android), false)
    item.offerDetails.basePlanId = "premium-monthly"
    assert.equal(await alice.post(verify, android), true)
    assert.equal((await alice.session()).premium, true)
    const path = "google/notifications"
    await alice.post(path, {}, 401)
    const subscriptionNotification = {notificationType: 12, purchaseToken: android.purchaseToken}
    const message = {messageId: "revoked", data: Buffer.from(JSON.stringify({subscriptionNotification})).toString("base64")}
    const send = (status = 200) => alice.request("POST", path, {message}, status, {authorization: "Bearer test"})
    let email = "unrelated@example.org"
    t.mock.method(OAuth2Client.prototype, "verifyIdToken", async () => ({getPayload: () => ({email})}))
    await send(401)
    email = process.env.GOOGLE_CLIENT_EMAIL!
    await send()
    await send()
    assert.equal((await one("SELECT event FROM \"subscription events\"")).event, "SUBSCRIPTION_REVOKED")
    assert.equal(androidPurchase.mock.callCount(), 3)
    assert.equal((await sql.user.user("alice"))!.premium, false)
})