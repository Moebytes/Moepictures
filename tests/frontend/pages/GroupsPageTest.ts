import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("GroupsPage: sends filters and page offset", async t => {
    await search(t, "groups", {sort: "date", rating: "all", offset: "300"})
})