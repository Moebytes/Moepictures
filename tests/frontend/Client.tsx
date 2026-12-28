/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import "bootstrap/dist/css/bootstrap.min.css"
import "react-image-crop/dist/ReactCrop.css"
import {createRoot} from "react-dom/client"
import {BrowserRouter} from "react-router-dom"
import {Provider} from "react-redux"
import store from "../../store"
import App from "../../App"
import functions from "../../functions/Functions"
import decryption from "../../structures/Decryption.example"

// The test runner uses a random port and the pass-through encryption examples.
Object.assign(functions.config, {getDomain: () => window.location.origin})
decryption.generateKeys = () => ({publicKey: "test-client", privateKey: "test-private"})

createRoot(document.getElementById("root")!).render(
    <BrowserRouter>
        <Provider store={store} stabilityCheck="never"><App/></Provider>
    </BrowserRouter>
)