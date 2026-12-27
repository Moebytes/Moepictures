/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState, useReducer} from "react"
import {useNavigate, useParams} from "react-router-dom"
import TitleBar from "../../components/site/TitleBar"
import NavBar from "../../components/site/NavBar"
import SideBar from "../../components/site/SideBar"
import Footer from "../../components/site/Footer"
import PostImage from "../../components/image/PostImage"
import PostAnimation from "../../components/image/PostAnimation"
import PostVideo from "../../components/image/PostVideo"
import PostModel from "../../components/image/PostModel"
import PostLive2D from "../../components/image/PostLive2D"
import PostSong from "../../components/image/PostSong"
import PostImageOptions from "../../components/post/PostImageOptions"
import Commentary from "../../components/post/Commentary"
import BuyLink from "../../components/post/BuyLink"
import functions from "../../functions/Functions"
import Carousel from "../../components/site/Carousel"
import Children from "../../components/post/Children"
import Parent from "../../components/post/Parent"
import NewTags from "../../components/post/NewTags"
import MobileInfo from "../../components/site/MobileInfo"
import {useSessionSelector, useSessionActions, useLayoutActions, useActiveActions, useFlagActions,  useThemeSelector,
useLayoutSelector, useFlagSelector, useCacheActions, useCacheSelector, useInteractionActions} from "../../store"
import permissions from "../../structures/Permissions"
import LoadingSpinner from "../../components/search/LoadingSpinner"
import {TagCategories, UnverifiedPost, ChildPost, TagGroupCategory} from "../../types/Types"
import "./styles/postpage.less"

const UnverifiedPostPage: React.FunctionComponent = () => {
    const {i18n, language} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {setHideNavbar, setHideTitlebar, setHideSidebar, setRelative} = useLayoutActions()
    const {setHeaderText, setSidebarText} = useActiveActions()
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {mobile} = useLayoutSelector()
    const {unverifiedPosts} = useCacheSelector()
    const {setTags} = useCacheActions()
    const {postFlag} = useFlagSelector()
    const {setPostFlag, setDownloadIDs, setDownloadFlag} = useFlagActions()
    const [images, setImages] = useState([] as string[])
    const [childPosts, setChildPosts] = useState([] as ChildPost[])
    const [parentPost, setParentPost] = useState(null as ChildPost | null)
    const [image, setImage] = useState("")
    const [post, setPost] = useState(null as UnverifiedPost | null)
    const [tagCategories, setTagCategories] = useState(null as TagCategories | null)
    const [tagGroupCategories, setTagGroupCategories] = useState([] as TagGroupCategory[])
    const [order, setOrder] = useState(1)
    const navigate = useNavigate()
    const {id: postID} = useParams() as {id: string}

    useEffect(() => {
        setHideNavbar(false)
        setHideTitlebar(false)
        setHideSidebar(false)
        setRelative(true)
        setSidebarText("")
        functions.dom.changeTitle("Unverified Post", i18n)
    }, [])

    useEffect(() => {
        if (mobile) {
            setRelative(true)
        }
    }, [mobile])

    useEffect(() => {
        if (!session.cookie || !post) return
        if (post.uploader !== session.username && !permissions.isMod(session)) {
            functions.dom.replaceLocation("/403")
        }
    }, [post, session])

    const updateChildren = async () => {
        if (post) {
            const childPosts = await functions.http.get("/api/post/children/unverified", {postID: post.postID}, session, setSessionFlag)
            if (childPosts?.[0]) {
                setChildPosts(childPosts)
            } else {
                setChildPosts([])
            }
        }
    }

    const updateParent = async () => {
        if (post) {
            const parentPost = await functions.http.get("/api/post/parent/unverified", {postID: post.postID}, session, setSessionFlag)
            if (parentPost) {
                setParentPost(parentPost)
            } else {
                setParentPost(null)
            }
        }
    }

    useEffect(() => {
        updateChildren()
        updateParent()
    }, [post, session])

    useEffect(() => {
        const updateTitle = async () => {
            if (!post) return
            let title = ""
            if (language === "ja") {
                title = post.title ? post.title : "Post"
            } else {
                title = post.englishTitle ? functions.util.toProperCase(post.englishTitle) : 
                post.title ? post.title : "Post"
            }
            functions.dom.changeTitle(title, i18n)
            if (title !== "Post") setHeaderText(title.replaceAll("-", " "))
        }
        updateTitle()
    }, [post, language])

    useEffect(() => {
        const updatePost = async () => {
            let post = unverifiedPosts.find((p) => p.postID === postID)
            if (!post?.tags) post = await functions.http.get("/api/post/unverified", {postID}, session, setSessionFlag).catch(() => undefined)
            if (post) {
                const tags = await functions.tag.parseTagsUnverified([post])
                const categories = await functions.tag.tagCategories(tags, session, setSessionFlag)
                const groupCategories = await functions.tag.tagGroupCategories(post, session, setSessionFlag)
                setTagGroupCategories(groupCategories)
                setTagCategories(categories)
                setTags(tags)
                setPost(post)
            } else {
                functions.dom.replaceLocation("/404")
            }
        }
        updatePost()
    }, [postID, unverifiedPosts, order, session])

    useEffect(() => {
        if (post) {
            let images = [] as string[]
            if (session.upscaledImages) {
                images = post.images.map((image) => functions.link.getUnverifiedImageLink(image, true))
            } else {
                images = post.images.map((image) => functions.link.getUnverifiedImageLink(image))
            }
            setImages(images)
            if (images[order-1]) {
                setImage(images[order-1])
            } else {
                setImage(images[0])
                setOrder(1)
            }
        }
    }, [post, order, session.upscaledImages])

    useEffect(() => {
        const updatePost = async () => {
            let targetID = !Number.isNaN(Number(postFlag)) ? postFlag! : postID
            setPostFlag(null)
            let post = await functions.http.get("/api/post/unverified", {postID: targetID}, session, setSessionFlag).catch(() => null)
            if (post) {
                const images = post.images.map((image) => functions.link.getUnverifiedImageLink(image))
                setImages(images)
                if (images[order-1]) {
                    setImage(images[order-1])
                } else {
                    setImage(images[0])
                    setOrder(1)
                }
                const tags = await functions.tag.parseTagsUnverified([post])
                const categories = await functions.tag.tagCategories(tags, session, setSessionFlag)
                const groupCategories = await functions.tag.tagGroupCategories(post, session, setSessionFlag)
                setTagGroupCategories(groupCategories)
                setTagCategories(categories)
                setTags(tags)
                setPost(post)
            } else {
                functions.dom.replaceLocation("/404")
            }
        }
        if (postFlag) updatePost()
    }, [postFlag, order, session])

    const download = () => {
        setDownloadIDs([postID])
        setDownloadFlag(true)
    }

    const next = () => {
        let currentIndex = unverifiedPosts.findIndex((p) => p.postID === postID)
        if (currentIndex !== -1) {
            currentIndex++
            if (unverifiedPosts[currentIndex]) {
                const id = unverifiedPosts[currentIndex].postID
                navigate(`/unverified/post/${id}`)
            }
        }
    }

    const previous = () => {
        let currentIndex = unverifiedPosts.findIndex((p) => p.postID === postID)
        if (currentIndex !== -1) {
            currentIndex--
            if (unverifiedPosts[currentIndex]) {
                const id = unverifiedPosts[currentIndex].postID
                navigate(`/unverified/post/${id}`)
            }
        }
    }

    const set = (image: string, index: number) => {
        setImage(image)
        setOrder(index + 1)
    }

    const originalPostJSX = () => {
        if (post?.originalID) {
            const click = (img: string, index: number) => {
                navigate(`/post/${post.originalID}/${post.slug}`)
            }
            return (
                <div className="parent">
                    <div className="parent-title">Original Post</div>
                    <div className="parent-container">
                        <Carousel images={[image]} set={click} noKey={true} unlimited={true}/>
                    </div>
                </div>
            )
        }
    }

    const getPostJSX = () => {
        if (!post || !image) return <LoadingSpinner/>
        let img = image
        if (post.type === "model") {
            return (
                <>
                <PostModel unverified={true} post={post} model={img} order={order}/>
                <PostImageOptions post={post} noFavorite={true} model={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "live2d") {
            return (
                <>
                <PostLive2D unverified={true} post={post} live2d={img} order={order}/>
                <PostImageOptions post={post} noFavorite={true} live2d={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "audio") {
            return (
                <>
                <PostSong unverified={true} post={post} audio={img} order={order}/>
                <PostImageOptions noFavorite={true} audio={img} post={post} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "video") {
            return (
                <>
                <PostVideo unverified={true} post={post} video={img} order={order}/>
                <PostImageOptions post={post} noFavorite={true} img={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "animation") {
            return (
                <>
                <PostAnimation unverified={true} post={post} anim={img} order={order}/>
                <PostImageOptions post={post} noFavorite={true} img={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else {
            return (
                <>
                <PostImage unverified={true} post={post} img={img} comicPages={post.type === "comic" ? images : null} order={order}/>
                <PostImageOptions post={post} noFavorite={true} img={img} comicPages={post.type === "comic" ? images : null} download={download} next={next} previous={previous}/>
                </>
            )
        }
    }

    const generatePixivTagsJSX = () => {
        let jsx = [] as React.ReactElement[]
        if (post?.pixivTags?.[0]) {
            for (let i = 0; i < post.pixivTags.length; i++) {
                jsx.push(<button className="tag-pixtag-button" onClick={() => window.open(`https://www.pixiv.net/tags/${post.pixivTags?.[i]}/artworks`, "_blank", "noreferrer")}>{post.pixivTags[i]}</button>)
            }
        }
        if (jsx.length) {
            return <div className="tag-pixtag-button-container" style={{justifyContent: "center"}}>{jsx}</div>
        } else {
            return null
        }
    }

    return (
        <>
        <TitleBar post={post} unverified={true} goBack={true}/>
        <NavBar/>
        <div className="body">
            <SideBar unverified={true} post={post} order={order} artists={tagCategories?.artists} characters={tagCategories?.characters} 
            series={tagCategories?.series} tags={tagCategories?.tags} meta={tagCategories?.meta} tagGroups={tagGroupCategories}/>
            <div className="content" onMouseEnter={() => setEnableDrag(true)}>
                <div className="post-container">
                    {images.length > 1 ?
                    <div className="carousel-container">
                        <Carousel images={images} set={set} index={order-1} unverified={true} unlimited={true}/>
                    </div> : null}
                    {getPostJSX()}
                    {generatePixivTagsJSX()}
                    {mobile && post && tagCategories ? <MobileInfo unverified={true} post={post} order={order}
                    artists={tagCategories.artists} characters={tagCategories.characters} series={tagCategories.series} 
                    tags={tagCategories.tags} meta={tagCategories.meta} tagGroups={tagGroupCategories}/> : null}
                    {originalPostJSX()}
                    {post ? <NewTags post={post}/> : null}
                    {parentPost ? <Parent post={parentPost}/>: null}
                    {childPosts.length ? <Children posts={childPosts}/>: null}
                    {post?.buyLink ? <BuyLink link={post.buyLink}/> : null}
                    {post?.commentary ? <Commentary text={post.commentary} translated={post.englishCommentary}/> : null}
                    <Footer/>
                </div>
            </div>
        </div>
        </>
    )
}

export default UnverifiedPostPage