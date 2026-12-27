import {test} from "../../Test.ts"
import {searchUserHistory} from "../History.ts"

test("TagHistoryPage: scopes the search to one user", async t => {
    await searchUserHistory(t, "tag", ["tag"])
})