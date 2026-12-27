import {test} from "../../Test.ts"
import {searchUserHistory} from "../History.ts"

test("PostHistoryPage: scopes the search to one user", async t => {
    await searchUserHistory(t, "post", ["postID"])
})