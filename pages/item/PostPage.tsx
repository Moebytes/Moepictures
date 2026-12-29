/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useEffectEvent, useState, useRef} from "react"
import {useNavigate, useParams, useLocation} from "react-router-dom"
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
import CutenessMeter from "../../components/post/CutenessMeter"
import Comments from "../../components/post/Comments"
import Commentary from "../../components/post/Commentary"
import BuyLink from "../../components/post/BuyLink"
import SourceFile from "../../components/post/SourceFile"
import functions from "../../functions/Functions"
import Carousel from "../../components/site/Carousel"
import Parent from "../../components/post/Parent"
import Children from "../../components/post/Children"
import ArtistWorks from "../../components/post/ArtistWorks"
import Related from "../../components/post/Related"
import MobileInfo from "../../components/site/MobileInfo"
import HistoryIcon from "../../assets/svg/history-thin.svg"
import CurrentIcon from "../../assets/svg/current.svg"
import LoadingSpinner from "../../components/search/LoadingSpinner"
import {useSessionSelector, useSessionActions, useLayoutActions, useActiveActions, useFlagActions, 
useLayoutSelector, useSearchSelector, useFlagSelector, useCacheActions, usePostDialogActions, 
useNoteDialogSelector, useNoteDialogActions, useActiveSelector, usePostDialogSelector,
useCacheSelector, useInteractionActions, useThemeSelector,
useSearchActions} from "../../store"
import {useInvalidatePost, useInvalidateHistory, useInvalidateNotes} from "../../api"
import permissions from "../../structures/Permissions"
import {PostSearch, ChildPost, PostHistory, GroupPosts, SourceData, Image} from "../../types/Types"
import "./styles/postpage.less"

let viewPromise: Promise<unknown> | null = null

const PostPage: React.FunctionComponent = () => {
    const {language, i18n} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {setHideNavbar, setHideTitlebar, setHideSidebar, setRelative} = useLayoutActions()
    const {activeFavgroup} = useActiveSelector()
    const {setHeaderText, setSidebarText, setActiveGroup} = useActiveActions()
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {mobile} = useLayoutSelector()
    const {ratingType} = useSearchSelector()
    const {setRatingType} = useSearchActions()
    const {posts, navigationPosts, post, tagCategories, tagGroupCategories, order} = useCacheSelector()
    const {setNavigationPosts, setTags, setPost, setTagCategories, setTagGroupCategories, setOrder} = useCacheActions()
    const {postFlag} = useFlagSelector()
    const {setReloadPostFlag, setRedirect, setPostFlag, setDownloadIDs, setDownloadFlag} = useFlagActions()
    const {revertPostHistoryID, revertPostHistoryFlag} = usePostDialogSelector()
    const {setRevertPostHistoryID, setRevertPostHistoryFlag} = usePostDialogActions()
    const {revertNoteHistoryID, revertNoteHistoryFlag} = useNoteDialogSelector()
    const {setRevertNoteHistoryID, setRevertNoteHistoryFlag} = useNoteDialogActions()
    const [images, setImages] = useState([] as string[])
    const [childPosts, setChildPosts] = useState([] as ChildPost[])
    const [artistPosts, setArtistPosts] = useState([] as PostSearch[])
    const [parentPost, setParentPost] = useState(null as ChildPost | null)
    const [categoriesPostID, setCategoriesPostID] = useState("")
    const [loaded, setLoaded] = useState(false)
    const [image, setImage] = useState("")
    const [historyID, setHistoryID] = useState(null as string | null)
    const [noteID, setNoteID] = useState(null as string | null)
    const [groups, setGroups] = useState([] as GroupPosts[])
    const navigate = useNavigate()
    const location = useLocation()
    const {id: postID, slug} = useParams() as {id: string, slug: string}
    const invalidatePost = useInvalidatePost()
    const invalidateHistory = useInvalidateHistory()
    const invalidateNotes = useInvalidateNotes()

    useEffect(() => {
        setHideNavbar(false)
        setHideTitlebar(false)
        setHideSidebar(false)
        setRelative(true)
        setSidebarText("")
        setReloadPostFlag(true)
        functions.dom.changeTitle("Post", i18n)
        const historyParam = new URLSearchParams(window.location.search).get("history")
        setHistoryID(historyParam)
        const noteParam = new URLSearchParams(window.location.search).get("note")
        setNoteID(noteParam)
        const orderParam = new URLSearchParams(window.location.search).get("order")
        if (orderParam) setOrder(Number(orderParam))
    }, [location])

    useEffect(() => {
        if (!session.cookie) return
        functions.post.processRedirects(post, postID, slug, navigate, session, setSessionFlag)
    }, [post, session])

    useEffect(() => {
        let orderParam = new URLSearchParams(window.location.search).get("order")
        if (!orderParam) orderParam = "1"
        setTimeout(() => {
            const savedOrder = localStorage.getItem("order")
            if (Number(orderParam) !== Number(savedOrder)) {
                const searchParams = new URLSearchParams(window.location.search)
                if (Number(savedOrder) > 1) {
                    searchParams.set("order", savedOrder!)
                } else {
                    searchParams.delete("order")
                }
                navigate(`${location.pathname}?${searchParams.toString()}`, {replace: true})
            }
        }, 300)
    }, [order])

    useEffect(() => {
        if (mobile) {
            setRelative(true)
        }
    }, [mobile])

    useEffect(() => {
        if (!session.cookie || !post) return
        if (post.postID !== postID) return
        if (!session.username) {
            setRedirect(`/post/${postID}/${slug}`)
        }
        if (!session.username && post.rating !== functions.r13()) {
            navigate("/login")
            setSidebarText(i18n.sidebar.loginRequired)
        }
        if (post.deleted && !permissions.isMod(session)) {
            return functions.dom.replaceLocation("/403")
        }
        if (functions.post.isR18(post.rating)) {
            if (!session.showR18) {
                functions.dom.replaceLocation("/404")
            } else {
                setLoaded(true)
            }
        } else {
            setLoaded(true)
        }
    }, [session, post])

    const updateChildren = async () => {
        if (post) {
            const childPosts = await functions.http.get("/api/post/children", {postID: post.postID}, session, setSessionFlag).catch(() => [])
            if (childPosts?.[0]) {
                setChildPosts(childPosts)
            } else {
                setChildPosts([])
            }
        }
    }

    const updateParent = async () => {
        if (post) {
            const parentPost = await functions.http.get("/api/post/parent", {postID: post.postID}, session, setSessionFlag).catch(() => null)
            if (parentPost) {
                setParentPost(parentPost)
            } else {
                setParentPost(null)
            }
        }
    }

    const updateGroups = async () => {
        if (post) {
            const groups = await functions.http.get("/api/groups", {postID: post.postID}, session, setSessionFlag).catch(() => [])
            if (groups?.length) {
                setGroups(groups)
            } else {
                setGroups([])
            }
        }
    }

    const saveHistory = async () => {
        if (post?.postID === postID && session.username && permissions.isPremium(session)) {
            if (!viewPromise) {
                viewPromise = functions.http.post("/api/post/view", {postID: post.postID}, session, setSessionFlag)
                functions.gaze.saveGazeHistory(post.postID, session)
                invalidateHistory()
            }
            await viewPromise
            viewPromise = null
        }
    }

    useEffect(() => {
        updateParent()
        updateChildren()
        updateGroups()
        saveHistory()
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
        if (!session.cookie) return
        if (!session.username || session.showRelated) {
            setArtistPosts([])
            updateArtistPosts()
        }
    }, [tagCategories])

    const updateArtistPosts = useEffectEvent(async () => {
        if (!tagCategories?.artists?.[0]?.tag || !post) return
        try {
            if (tagCategories.artists[0].tag === "unknown-artist") return
            let artistPosts = await functions.http.get("/api/search/posts", {query: tagCategories.artists[0].tag, type: "all", 
                rating: "all", style: "all", sort: "posted", limit: mobile ? 10 : 100}, session, setSessionFlag, true)
            artistPosts = artistPosts.filter((p) => p.postID !== postID)
            if (artistPosts?.length) setArtistPosts(artistPosts)
        } catch (err) {
            console.log(err)
        }
    })

    useEffect(() => {
        const updateHistory = async () => {
            if (!historyID) return
            const historyPost = await functions.http.get("/api/post/history", {postID, historyID}, session, setSessionFlag).then((r) => r[0])
            if (!historyPost) return functions.dom.replaceLocation("/404")
            let images = [] as string[]
            if (session.upscaledImages && historyPost.upscaledImages?.length) {
                images = await Promise.all(historyPost.upscaledImages.map((_, i) => functions.link.getPostImage(historyPost, i, session, true)))
            } else {
                images = await Promise.all(historyPost.images.map((_, i) => functions.link.getPostImage(historyPost, i, session, false)))
            }
            setImages(images)
            if (images[order-1]) {
                setImage(images[order-1])
            } else {
                setImage(images[0])
                setOrder(1)
            }
            setPost(historyPost)
            const allTags = [...historyPost.artists, ...historyPost.characters, ...historyPost.series, ...historyPost.tags]
            const tags = await functions.cache.sortedTagCounts(allTags, session, setSessionFlag)
            const categories = await functions.tag.tagCategories(tags, session, setSessionFlag)
            const groupCategories = await functions.tag.tagGroupCategories(historyPost, session, setSessionFlag)
            setTagGroupCategories(groupCategories)
            setTagCategories(categories)
            setCategoriesPostID(historyPost.postID)
            setTags(tags)
        }
        updateHistory()
    }, [postID, historyID, order, session])

    useEffect(() => {
        window.scrollTo(0, 0)
    }, [postID])

    useEffect(() => {
        const historyParam = new URLSearchParams(window.location.search).get("history")
        if (historyParam) return
        let cancelled = false
        const updatePost = async () => {
            setLoaded(false)
            let post = posts.find((p) => p.postID === postID) as PostSearch | undefined
            try {
                if (!post) post = await functions.http.get("/api/post", {postID}, session, setSessionFlag) as PostSearch | undefined
            } catch (err: any) {
                if (cancelled) return
                if (err.message === "404") functions.dom.replaceLocation("/404")
                if (err.message === "403") functions.dom.replaceLocation("/403")
                return
            }
            if (cancelled) return
            if (post) {
                setPost(post)
                if (!post.tags) {
                    try {
                        post = await functions.http.get("/api/post", {postID}, session, setSessionFlag) as PostSearch
                        if (cancelled) return
                        if (post) setPost(post)
                    } catch (err: any) {
                        if (cancelled) return
                        if (err.message === "404") functions.dom.replaceLocation("/404")
                        if (err.message === "403") functions.dom.replaceLocation("/403")
                        return
                    }
                }
                const tags = await functions.tag.parseTags([post], session, setSessionFlag)
                const categories = await functions.tag.tagCategories(tags, session, setSessionFlag)
                const groupCategories = await functions.tag.tagGroupCategories(post, session, setSessionFlag)
                if (cancelled) return
                setTagGroupCategories(groupCategories)
                setTagCategories(categories)
                setCategoriesPostID(post.postID)
                setTags(tags)
                setSessionFlag(true)
            } else {
                //functions.dom.replaceLocation("/404")
            }
        }
        updatePost()
        return () => { 
            cancelled = true 
        }
    }, [postID, posts])

    useEffect(() => {
        setImage("")
        setImages([])
        let cancelled = false
        const updateImage = async () => {
            if (!post || post.postID !== postID) return
            let images = [] as string[]
            if (session.upscaledImages) {
                let upscaledImages = post.upscaledImages || post.images
                for (let i = 0; i < upscaledImages.length; i++) {
                    const img = upscaledImages[i]
                    if (typeof img === "string") {
                        const image = await functions.link.getPostImage(post, i, session, true)
                        images.push(image)
                    } else {
                        images.push(functions.link.getImageLink(img, true))
                    }
                }
            } else {
                for (let i = 0; i < post.images.length; i++) {
                    const img = post.images[i]
                    if (typeof img === "string") {
                        const image = await functions.link.getPostImage(post, i, session, false)
                        images.push(image)
                    } else {
                        images.push(functions.link.getImageLink(img))
                    }
                }
            }
            if (cancelled) return
            setImages(images)
            if (images[order-1]) {
                setImage(images[order-1])
            } else {
                setImage(images[0])
                setOrder(1)
            }
        }
        updateImage()
        return () => { 
            cancelled = true 
        }
    }, [postID, post, order, session.upscaledImages])

    useEffect(() => {
        const historyParam = new URLSearchParams(window.location.search).get("history")
        if (historyParam) return
        const updatePost = async () => {
            let targetID = !Number.isNaN(Number(postFlag)) ? postFlag! : postID
            setLoaded(false)
            setPostFlag(null)
            let post = null as PostSearch | null
            try {
                post = await functions.http.get("/api/post", {postID: targetID}, session, setSessionFlag) as PostSearch | null
            } catch (err: any) {
                if (err.message === "404") functions.dom.replaceLocation("/404")
                if (err.message === "403") functions.dom.replaceLocation("/403")
                return
            }
            if (post) {
                let images = [] as string[]
                if (session.upscaledImages) {
                    images = post.images.map((image) => functions.link.getImageLink(image, true))
                } else {
                    images = post.images.map((image) => functions.link.getImageLink(image))
                }
                setImages(images)
                if (images[order-1]) {
                    setImage(images[order-1])
                } else {
                    setImage(images[0])
                    setOrder(1)
                }
                setPost(post)
                const tags = await functions.tag.parseTags([post], session, setSessionFlag)
                const categories = await functions.tag.tagCategories(tags, session, setSessionFlag)
                const groupCategories = await functions.tag.tagGroupCategories(post, session, setSessionFlag)
                setTagGroupCategories(groupCategories)
                setTagCategories(categories)
                setCategoriesPostID(post.postID)
                setTags(tags)
                setSessionFlag(true)
            } else {
                //functions.dom.replaceLocation("/404")
            }
        }
        if (postFlag) updatePost()
    }, [postFlag, order, session])

    const download = () => {
        setDownloadIDs([postID])
        setDownloadFlag(true)
    }

    const next = async () => {
        if (images.length > 1) {
            let newIndex = Math.min(images.length - 1, order + 1)
            setImage(images[newIndex])
            setOrder(newIndex)
        } else {
            let currentIndex = navigationPosts.findIndex((p) => String(p.postID) === String(postID))
            if (currentIndex !== -1) {
                currentIndex++
                if (!session.username) {
                    while (navigationPosts[currentIndex]?.rating !== functions.r13()) {
                        currentIndex++
                        if (currentIndex >= navigationPosts.length) break
                    }
                }
                if (!functions.post.isR18(ratingType)) {
                    while (functions.post.isR18(navigationPosts[currentIndex]?.rating)) {
                        currentIndex++
                        if (currentIndex >= navigationPosts.length) break
                    }
                }
                if (navigationPosts[currentIndex]) {
                    const post = navigationPosts[currentIndex]
                    if (post.fake) return
                    navigate(`/post/${post.postID}/${post.slug}`)
                }
            }
        }
    }

    const previous = async () => {
        if (images.length > 1) {
            let newIndex = Math.max(0, order - 1)
            setImage(images[newIndex])
            setOrder(newIndex)
        } else {
            let currentIndex = navigationPosts.findIndex((p) => String(p.postID) === String(postID))
            if (currentIndex !== -1) {
                currentIndex--
                if (!session.username) {
                    while (navigationPosts[currentIndex]?.rating !== functions.r13()) {
                        currentIndex--
                        if (currentIndex <= -1) break
                    }
                }
                if (!functions.post.isR18(ratingType)) {
                    while (functions.post.isR18(navigationPosts[currentIndex]?.rating)) {
                        currentIndex--
                        if (currentIndex <= -1) break
                    }
                }
                if (navigationPosts[currentIndex]) {
                    const post = navigationPosts[currentIndex]
                    if (post.fake) return
                    navigate(`/post/${post.postID}/${post.slug}`)
                }
            }
        }
    }

    const set = (image: string, index: number) => {
        setImage(image)
        setOrder(index + 1)
    }

    const revertNoteHistory = async () => {
        if (!post || !noteID) return
        const note = await functions.http.get("/api/note/history", {postID: post.postID, historyID: noteID}, session, setSessionFlag).then((r) => r[0])
        await functions.http.put("/api/note/save", {postID: note.postID, order: note.order, data: note.notes}, session, setSessionFlag)
        invalidateNotes()
        currentHistory()
    }

    useEffect(() => {
        if (revertNoteHistoryFlag && noteID === revertNoteHistoryID?.historyID) {
            revertNoteHistory().then(() => {
                setRevertNoteHistoryFlag(false)
                setRevertNoteHistoryID(null)
            }).catch(() => {
                setRevertNoteHistoryFlag(false)
                setRevertNoteHistoryID({failed: true, historyID: noteID})
            })
        }
    }, [revertNoteHistoryFlag, revertNoteHistoryID, noteID, post, session])

    const revertNoteHistoryDialog = async () => {
        if (!post) return
        const postObject = await functions.http.get("/api/post", {postID: post.postID}, session, setSessionFlag)
        if (postObject?.locked && !permissions.isMod(session)) return setRevertNoteHistoryID({failed: "locked", historyID: noteID})
        setRevertNoteHistoryID({failed: false, historyID: noteID})
    }

    const revertPostHistory = async () => {
        if (!post) return
        const historyPost = post as PostHistory
        let currentPost = await functions.http.get("/api/post", {postID}, session, setSessionFlag) as PostSearch
        if (historyPost.artists) {
            let categories = await functions.tag.tagCategories(currentPost.tags, session, setSessionFlag)
            currentPost.artists = categories.artists.map((a) => a.tag)
            currentPost.characters = categories.characters.map((c) => c.tag)
            currentPost.series = categories.series.map((s) => s.tag)
            currentPost.tags = [...categories.tags.map((t) => t.tag), ...categories.meta.map((m) => m.tag)]
        }
        const imgChanged = await functions.compare.imagesChanged(post, currentPost, session)
        const tagsChanged = functions.compare.tagsChanged(post, currentPost)
        const srcChanged = functions.compare.sourceChanged(post, currentPost)
        let imageSources = functions.post.imageSourceMap(post)
        let imageLinks = functions.post.imageLinkMap(post)
        let source = undefined as SourceData | undefined
        if (imgChanged || srcChanged) {
            source = {
                title: post.title,
                englishTitle: post.englishTitle,
                artist: post.artist,
                posted: post.posted ? functions.date.formatDate(new Date(post.posted), true) : "",
                source: post.source,
                commentary: post.commentary,
                englishCommentary: post.englishCommentary,
                bookmarks: post.bookmarks,
                buyLink: post.buyLink,
                pixivTags: post.pixivTags,
                userProfile: post.userProfile,
                drawingTools: post.drawingTools,
                sourceImageCount: post.sourceImageCount,
                mirrors: post.mirrors ? Object.values(post.mirrors).join("\n") : ""
            }
        }
        if (imgChanged || (srcChanged && tagsChanged)) {
            if (imgChanged && !permissions.isMod(session)) return Promise.reject("img")
            const {images, upscaledImages} = await functions.post.parseImages(post, session)
            const newTags = await functions.post.parseNewTags(post, session, setSessionFlag)

            let {imageChunks, upscaledChunks} = functions.byte.chunkImages(images, upscaledImages)
            await functions.byte.uploadChunks(imageChunks, upscaledChunks, session, setSessionFlag)

            await functions.http.put("/api/post/edit", {postID: post.postID, imageChunks, upscaledChunks, type: post.type, rating: post.rating, source: source as SourceData,
            style: post.style, artists: functions.tag.tagObject(historyPost.artists), characters: functions.tag.tagObject(historyPost.characters), noImageUpdate: true,
            preserveChildren: Boolean(post.parentID), series: functions.tag.tagObject(historyPost.series), tags: post.tags, tagGroups: post.tagGroups, newTags, imageSources,
            imageLinks, reason: historyPost.reason}, session, setSessionFlag)
            invalidatePost(post.postID)
        } else {
            await functions.http.put("/api/post/quickedit", {postID: post.postID, type: post.type, rating: post.rating, source,
            style: post.style, artists: historyPost.artists, characters: historyPost.characters, series: historyPost.series, tags: post.tags, 
            tagGroups: historyPost.tagGroups, imageSources, imageLinks, reason: historyPost.reason}, session, setSessionFlag)
            invalidatePost(post.postID)
        }
        currentHistory()
    }

    useEffect(() => {
        if (revertPostHistoryFlag && historyID === revertPostHistoryID?.historyID) {
            setRevertPostHistoryID(null)
            revertPostHistory().then(() => {
                setRevertPostHistoryFlag(false)
            }).catch((error) => {
                setRevertPostHistoryFlag(false)
                setRevertPostHistoryID({failed: error ? error : true, historyID})
            })
        }
    }, [revertPostHistoryFlag, revertPostHistoryID, historyID, post, session])

    const revertPostHistoryDialog = async () => {
        if (!post) return
        const postObject = await functions.http.get("/api/post", {postID: post.postID}, session, setSessionFlag)
        if (postObject?.locked && !permissions.isMod(session)) return setRevertPostHistoryID({failed: "locked", historyID})
        setRevertPostHistoryID({failed: false, historyID})
    }

    const currentHistory = () => {
        setHistoryID(null)
        setNoteID(null)
        setPostFlag(postID)
        navigate(`/post/${postID}/${slug}`)
    }

    const getHistoryButtons = () => {
        if (noteID) {
            return (
                <div className="note-button-container">
                    <button className="note-button" onClick={() => navigate(`/note/history/${postID}/${slug}/${order}`)}>
                        <HistoryIcon className="note-button-icon"/>
                        <span>{i18n.sidebar.history}</span>
                    </button>
                    {permissions.isContributor(session) ? <button className="note-button" onClick={revertNoteHistoryDialog}>
                        <span>⌫{i18n.buttons.revert}</span>
                    </button> : null}
                    <button className="note-button" onClick={currentHistory}>
                        <CurrentIcon className="note-button-icon"/>
                        <span>{i18n.buttons.current}</span>
                    </button>
                </div>
            )
        }
        return (
            <div className="history-button-container">
                <button className="history-button" onClick={() => navigate(`/post/history/${postID}/${slug}`)}>
                    <HistoryIcon className="history-button-icon"/>
                    <span>{i18n.sidebar.history}</span>
                </button>
                {permissions.isContributor(session) ? <button className="history-button" onClick={revertPostHistoryDialog}>
                    <span>⌫{i18n.buttons.revert}</span>
                </button> : null}
                <button className="history-button" onClick={currentHistory}>
                    <CurrentIcon className="history-button-icon"/>
                    <span>{i18n.buttons.current}</span>
                </button>
            </div>
        )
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

    const generateActiveFavgroupJSX = () => {
        if (activeFavgroup) {
            if (functions.post.isR18(activeFavgroup.rating)) if (!session.showR18) return null
            const images = activeFavgroup.posts.map((f) => functions.link.getThumbnailLink(f.images[0], "tiny", session, mobile))
            const setGroup = (img: string, index: number) => {
                const postID = activeFavgroup.posts[index].postID
                navigate(`/post/${postID}/${slug}`, {replace: true})
                setPostFlag(postID)
            }
            return (
                <div className="post-item">
                    <div className="post-item-title-clickable" onClick={() => navigate(`/favgroup/${activeFavgroup.username}/${activeFavgroup.slug}`)}>{i18n.post.favgroup}: {activeFavgroup.name}</div>
                    <div className="post-item-container">
                        <Carousel images={images} set={setGroup} noKey={true} marginTop={0} unlimited={true}/>
                    </div>
                </div>
            )

        }
        return null
    }

    const generateGroupsJSX = () => {
        let jsx = [] as React.ReactElement[]
        for (let i = 0; i < groups.length; i++) {
            let group = groups[i]
            if (functions.post.isR18(group.rating)) if (!session.showR18) continue
            const images = group.posts.map((f) => functions.link.getThumbnailLink(f.images[0], "tiny", session, mobile))
            const setGroup = (img: string, index: number) => {
                const postID = group.posts[index].postID
                navigate(`/post/${postID}/${slug}`, {replace: true})
                setPostFlag(postID)
                setTimeout(() => {
                    setNavigationPosts(group.posts)
                    setActiveGroup(group)
                }, 200)
            }
            jsx.push(
                // style={{margin: "0px", paddingLeft: "60px", paddingRight: "60px", paddingTop: "0px", paddingBottom: "0px"}}
                // style={{marginTop: "0px", marginBottom: "10px"}} 
                <div className="post-item">
                    <div className="post-item-title-clickable" onClick={() => navigate(`/group/${group.slug}`)}>{i18n.labels.group}: {group.name}</div>
                    <div className="post-item-container">
                        <Carousel images={images} set={setGroup} noKey={true} marginTop={0} unlimited={true}/>
                    </div>
                </div>
            )
        }
        return jsx
    }

    const getPostJSX = () => {
        if (!post || !image) return <LoadingSpinner/>
        let img = image
        if (session.cookie) {
            if (img) img = functions.util.appendURLParams(img, {upscaled: session.upscaledImages})
        }
        if (post.type === "model") {
            return (
                <>
                <PostModel post={post} model={img} order={order} next={next} previous={previous} noteID={noteID}/>
                <PostImageOptions post={post} model={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "live2d") {
            return (
                <>
                <PostLive2D post={post} live2d={img} order={order} next={next} previous={previous} noteID={noteID}/>
                <PostImageOptions post={post} live2d={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "audio") {
            return (
                <>
                <PostSong post={post} audio={img} order={order} next={next} previous={previous} noteID={noteID} artists={tagCategories?.artists}/>
                <PostImageOptions post={post} audio={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "video") {
            return (
                <>
                <PostVideo post={post} video={img} order={order} next={next} previous={previous} noteID={noteID} artists={tagCategories?.artists}/>
                <PostImageOptions post={post} img={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else if (post.type === "animation") {
            return (
                <>
                <PostAnimation post={post} anim={img} order={order} next={next} previous={previous} noteID={noteID} artists={tagCategories?.artists}/>
                <PostImageOptions post={post} img={img} download={download} next={next} previous={previous}/>
                </>
            )
        } else {
            return (
                <>
                <PostImage post={post} img={img} comicPages={post.type === "comic" ? images : null} order={order} next={next} previous={previous} noteID={noteID} artists={tagCategories?.artists}/>
                <PostImageOptions post={post} img={img} comicPages={post.type === "comic" ? images : null} download={download} next={next} previous={previous}/>
                </>
            )
        }
    }
    
    return (
        <>
        <TitleBar post={post} goBack={true} historyID={historyID} noteID={noteID}/>
        <NavBar/>
        <div className="body">
            <SideBar post={post} order={order} artists={tagCategories?.artists} 
            characters={tagCategories?.characters} series={tagCategories?.series} 
            tags={tagCategories?.tags} meta={tagCategories?.meta} tagGroups={tagGroupCategories}/>
            <div className="content" onMouseEnter={() => setEnableDrag(true)}>
                <div className="post-container">
                    {historyID || noteID ? getHistoryButtons() : null}
                    {post && images.length > 1 ?
                    <div className="carousel-container">
                        <Carousel images={images} set={set} index={order-1} unlimited={true}/>
                    </div> : null}
                    {getPostJSX()}
                    {generatePixivTagsJSX()}
                    {generateActiveFavgroupJSX()}
                    {post && parentPost ? <Parent post={parentPost}/>: null}
                    {post && childPosts.length ? <Children posts={childPosts}/> : null}
                    {generateGroupsJSX()}
                    {mobile && post && tagCategories ? <MobileInfo post={post} order={order} artists={tagCategories.artists} 
                    characters={tagCategories.characters} series={tagCategories.series} tags={tagCategories.tags} 
                    meta={tagCategories?.meta} tagGroups={tagGroupCategories}/> : null}
                    {post && session.username && !session.banned ? <CutenessMeter post={post}/> : null}
                    {post?.buyLink ? <BuyLink link={post.buyLink}/> : null}
                    {post && !historyID && !("historyID" in post) ? <SourceFile post={post}/> : null}
                    {post?.commentary ? <Commentary text={post.commentary} translated={post.englishCommentary}/> : null}
                    {post && tagCategories && artistPosts.length ? <ArtistWorks tag={tagCategories.artists[0].tag} posts={artistPosts}/> : null}
                    {post ? <Comments post={post}/> : null}
                    {post?.postID === postID && categoriesPostID === postID && tagCategories ? <Related key={postID} post={post} tag={tagCategories.characters[0]?.tag}
                    fallback={[tagCategories.series[0]?.tag, tagCategories.artists[0]?.tag]}/> : null}
                    <Footer/>
                </div>
            </div>
        </div>
        </>
    )
}

export default PostPage