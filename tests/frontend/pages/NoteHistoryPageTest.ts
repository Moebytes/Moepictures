import {test} from "../../Test.ts"
import {searchUserHistory} from "../History.ts"

test("NoteHistoryPage: scopes the search to one user", async t => {
    await searchUserHistory(t, "note", ["postID", "order"])
})