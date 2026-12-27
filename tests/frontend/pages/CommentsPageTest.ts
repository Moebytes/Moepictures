import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("CommentsPage: sends filters and page offset", async t => {
    await search(t, "comments", {sort: "date", offset: "180"})
})