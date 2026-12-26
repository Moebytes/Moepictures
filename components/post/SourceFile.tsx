/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React from "react"
import {useInteractionActions, useThemeSelector} from "../../store"
import functions from "../../functions/Functions"
import PSDIcon from "../../assets/svg/psd.svg"
import {PostSearch} from "../../types/Types"
import "./styles/commentary.less"

interface Props {
    post: PostSearch
}

const SourceFile: React.FunctionComponent<Props> = (props) => {
    const {i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()

    const attachment = props.post.attachments?.[0]
    if (!attachment) return null

    const downloadLink = functions.util.parseURLParams("/api/post/sourcefile", {
        postID: props.post.postID, filekey: attachment.filekey})

    return (
        <div className="commentary">
            <div className="commentary-title-container">
                <div className="commentary-title">{i18n.labels.sourceFile}</div>
                <PSDIcon style={{marginLeft: "7px", height: "25px"}} className="commentary-img-static"/>
            </div>
            <div className="commentary-container" onMouseEnter={() => setEnableDrag(false)} onMouseLeave={() => setEnableDrag(true)}>
                <span className="commentary-text">
                    <a className="link" href={downloadLink} download={attachment.name}>{i18n.buttons.download} {attachment.name}</a>
                    {" "}({functions.util.readableFileSize(attachment.size)})
                </span>
            </div>
        </div>
    )
}

export default SourceFile