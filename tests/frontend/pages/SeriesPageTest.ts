import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("SeriesPage: sends filters and page offset", async t => {
    await search(t, "series", {sort: "posts", rating: "all", offset: "120"})
})