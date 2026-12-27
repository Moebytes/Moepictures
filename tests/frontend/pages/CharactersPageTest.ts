import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("CharactersPage: sends filters and page offset", async t => {
    await search(t, "characters", {sort: "posts", rating: "all", offset: "120"})
})