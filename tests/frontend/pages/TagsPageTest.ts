import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("TagsPage: sends filters and page offset", async t => {
    await search(t, "tags", {sort: "posts", type: "all", offset: "600"})
})