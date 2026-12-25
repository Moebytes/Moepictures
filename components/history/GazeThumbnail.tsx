/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React from "react"
import {useNavigate} from "react-router-dom"
import TinyImage from "../image/TinyImage"
import {PostFull} from "../../types/Types"
import "./styles/gazethumbnail.less"

interface Props {
    post: PostFull
    height: number
}

const GazeThumbnail: React.FunctionComponent<Props> = (props) => {
    const navigate = useNavigate()

    const click = (event: React.MouseEvent) => {
        if (event.ctrlKey || event.metaKey || event.button === 1) {
            window.open(`/post/${props.post.postID}`, "_blank")
        } else if (event.button === 0) {
            navigate(`/post/${props.post.postID}`)
        }
    }

    return (
        <div className="gaze-thumbnail">
            <TinyImage className="gaze-thumbnail-img" post={props.post} height={props.height} onClick={click}/>
        </div>
    )
}

export default GazeThumbnail