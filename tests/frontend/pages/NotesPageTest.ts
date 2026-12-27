import {test} from "../../Test.ts"
import {search} from "../Browser.ts"

test("NotesPage: sends filters and page offset", async t => {
    await search(t, "notes", {sort: "date", offset: "180"})
})