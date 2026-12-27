import {test} from "../../Test.ts"
import {searchUserHistory} from "../History.ts"

test("GroupHistoryPage: scopes the search to one user", async t => {
    await searchUserHistory(t, "group", ["slug"])
})