import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("ArtistsPage: sends filters and page offset", async t => {
    await search(t, "artists", {sort: "posts", rating: "all", offset: "120"})
})