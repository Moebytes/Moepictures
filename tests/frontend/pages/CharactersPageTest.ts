/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("CharactersPage: sends filters and page offset", async (t) => {
    await search(t, "characters", {sort: "posts", rating: "all", offset: "120"})
})