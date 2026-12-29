/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useRef, useState, forwardRef} from "react"
import {useNavigate, useLocation} from "react-router-dom"
import {useFilterSelector, useInteractionActions, useLayoutSelector, useCacheActions, useThemeSelector, 
useSearchSelector, useSessionSelector, useFlagSelector, useFlagActions, useSearchActions} from "../../store"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"
import PrivateIcon from "../../assets/svg/lock.svg"
import MusicNoteIcon from "../../assets/svg/music-note.svg"
import {PostSearch, GIFFrame} from "../../types/Types"
import "./styles/gridimage.less"

let tooltipTimer: ReturnType<typeof setTimeout> | undefined
let timerTimeout = 300
let clickTimer: ReturnType<typeof setTimeout> | undefined

interface Props {
    id: string
    post: PostSearch
    img: string
    anim?: string
    video?: string
    audio?: string
    model?: string
    live2d?: string
    original?: string
    live?: string
    cached?: boolean
    comicPages?: string[] | null
    marginBottom?: number
    marginLeft?: number
    height?: number
    borderRadius?: number
    autoLoad?: boolean
    reupdate?: () => void
    onLoad?: () => void
    onClick?: () => void
}

interface Ref {
    shouldWait: () => Promise<boolean>
    load: () => Promise<void>
    update: () => Promise<void>
}

interface AddonProps {
    componentRef: React.ForwardedRef<Ref>
    containerRef: React.RefObject<HTMLDivElement | null>
    imageFiltersRef: React.RefObject<HTMLDivElement | null>
    imageRef: React.RefObject<HTMLImageElement | null>
    animationRef: React.RefObject<HTMLImageElement | null>
    videoRef: React.RefObject<HTMLVideoElement | null>
    audioRef: React.RefObject<HTMLImageElement | null>
    rendererRef: React.RefObject<HTMLCanvasElement | null>
    modelRef: React.RefObject<HTMLDivElement | null>
    live2DRef: React.RefObject<HTMLCanvasElement | null>
    lightnessRef: React.RefObject<HTMLImageElement | null>
    overlayRef: React.RefObject<HTMLImageElement | null>
    effectRef: React.RefObject<HTMLCanvasElement | null>
    pixelateRef: React.RefObject<HTMLCanvasElement | null>
    imageLoaded: boolean
    setImageLoaded: React.Dispatch<React.SetStateAction<boolean>>
    onLoaded: (event: React.SyntheticEvent) => void
    hover: boolean
    setHover: React.Dispatch<React.SetStateAction<boolean>>
    imageSize: number
    setImageSize: React.Dispatch<React.SetStateAction<number>>
    gifData: GIFFrame[] | null
    setGIFData: React.Dispatch<React.SetStateAction<GIFFrame[] | null>>
    backFrame: string
    setBackFrame: React.Dispatch<React.SetStateAction<string>>
    getCurrentLink: (forceOriginal?: boolean | undefined) => Promise<string>
    getCurrentBuffer: (forceOriginal?: boolean | undefined) => Promise<ArrayBuffer | Buffer>
}

export interface GridWrapperRef {
    download: () => Promise<void>
    nextImage?: () => Promise<void>
    songClick?: (event: React.MouseEvent) => void
}

export type GridWrapperProps = Props & AddonProps

const withGridWrapper = (WrappedComponent: React.ForwardRefExoticComponent<GridWrapperProps & React.RefAttributes<GridWrapperRef>>) => {
    const GridWrapper = forwardRef<Ref, Props>((props, componentRef) => {
        const {siteHue, siteSaturation, siteLightness} = useThemeSelector()
        const {mobile, hideSidebar} = useLayoutSelector()
        const {session} = useSessionSelector()
        const {brightness, contrast, hue, saturation, lightness, blur, sharpen, pixelate, splatter} = useFilterSelector()
        const {sizeType, tiling, scroll, format, selectionMode, selectionItems, selectionPosts} = useSearchSelector()
        const {setSelectionItems, setSelectionPosts} = useSearchActions()
        const {downloadFlag, downloadIDs} = useFlagSelector()
        const {setPostFlag, setDownloadFlag, setDownloadIDs} = useFlagActions()
        const {setScrollY, setToolTipX, setToolTipY, setToolTipEnabled, setToolTipPost, setPostTooltipID} = useInteractionActions()
        const {setPost} = useCacheActions()
        const [visible, setVisible] = useState(true)
        const [drag, setDrag] = useState(false)
        const [imageWidth, setImageWidth] = useState(0)
        const [imageHeight, setImageHeight] = useState(0)
        const [naturalWidth, setNaturalWidth] = useState(0)
        const [naturalHeight, setNaturalHeight] = useState(0)
        const [pageBuffering, setPageBuffering] = useState(true)
        const [selected, setSelected] = useState(false)
        const navigate = useNavigate()
        const location = useLocation()
        const childRef = useRef<GridWrapperRef | null>(null)
        
        /* State passed to children */
        const containerRef = useRef<HTMLDivElement>(null)
        const imageFiltersRef = useRef<HTMLDivElement>(null)
        const imageRef = useRef<HTMLImageElement>(null)
        const animationRef = useRef<HTMLImageElement>(null)
        const videoRef = useRef<HTMLVideoElement>(null)
        const audioRef = useRef<HTMLImageElement>(null)
        const modelRef = useRef<HTMLDivElement>(null)
        const rendererRef = useRef<HTMLCanvasElement>(null)
        const live2DRef = useRef<HTMLCanvasElement>(null)
        const overlayRef = useRef<HTMLImageElement>(null)
        const lightnessRef = useRef<HTMLImageElement>(null)
        const pixelateRef = useRef<HTMLCanvasElement>(null)
        const effectRef = useRef<HTMLCanvasElement>(null)
        const [imageLoaded, setImageLoaded] = useState(false)
        const [imageSize, setImageSize] = useState(240)
        const [hover, setHover] = useState(false)
        const [gifData, setGIFData] = useState(null as GIFFrame[] | null)
        const [backFrame, setBackFrame] = useState("")

        const getRef = () => {
            return imageRef.current || animationRef.current || videoRef.current ||
                audioRef.current || modelRef.current || live2DRef.current
        }

        const getImg = () => {
            return props.img || props.anim || props.video || 
                props.audio || props.model || props.live2d
        }
    
        const handleIntersection = (entries: IntersectionObserverEntry[]) => {
            const entry = entries[0]
            if (entry.intersectionRatio > 0) {
                setVisible(true)
            } else {
                if (scroll) setVisible(false)
            }
        }
    
        useEffect(() => {
            if (typeof window === "undefined") return
            if (!scroll) {
                if (!visible) setVisible(true)
                return
            } else {
                const observer = new IntersectionObserver(handleIntersection, {root: null, rootMargin: "2000px 0px 2000px 0px", threshold: 0.01})
                const element = containerRef.current
                if (element) observer.observe(element)
                return () => {
                    observer.disconnect()
                }
            }
        }, [scroll])
    
        const resizeOverlays = () => {
            const currentRef = getRef()
            if (!currentRef) return
            const width = currentRef.clientWidth
            const height = currentRef.clientHeight
            for (const overlay of [overlayRef.current, lightnessRef.current, pixelateRef.current, effectRef.current]) {
                if (!overlay) continue
                if (overlay.width !== width) overlay.width = width
                if (overlay.height !== height) overlay.height = height
            }
        }
    
        useEffect(() => {
            let observer = null as ResizeObserver | null
            const currentRef = getRef()
            if (currentRef) {
                observer = new ResizeObserver(resizeOverlays)
                observer.observe(currentRef)
            }
            setTimeout(() => {
                setPageBuffering(false)
            }, 500)
            return () => {
                observer?.disconnect()
            }
        }, [])
    
        const getSquareOffset = () => {
            if (mobile) {
                if (sizeType === "tiny") return 20
                if (sizeType === "small") return 25
                if (sizeType === "medium") return 30
                if (sizeType === "large") return 30
                if (sizeType === "massive") return 30
            }
            if (sizeType === "tiny") return 10
            if (sizeType === "small") return 12
            if (sizeType === "medium") return 15
            if (sizeType === "large") return 20
            if (sizeType === "massive") return 30
            return 5
        }
    
        const updateTiling = () => {
            if (!containerRef.current) return
            const currentRef = getRef()
            const refWidth = currentRef?.clientWidth
            const refHeight = currentRef?.clientHeight
            if (!refWidth || !refHeight) return
            if (tiling === "column") {
                containerRef.current.style.width = "100%"
                containerRef.current.style.height = "max-content"
                containerRef.current.style.marginLeft = "0px"
                containerRef.current.style.marginBottom = "10px"
                currentRef.style.width = "100%"
                currentRef.style.height = "auto"
            } else if (tiling === "square") {
                const sidebarWidth = document.querySelector(".sidebar")?.clientWidth || 0
                const width = window.innerWidth - sidebarWidth
                const containerWidth = Math.floor(width / (mobile ? functions.render.getImagesPerRowMobile(sizeType) : functions.render.getImagesPerRow(sizeType))) - getSquareOffset()
                containerRef.current.style.width = props.height ? `${props.height}px` : `${containerWidth}px`
                containerRef.current.style.height = props.height ? `${props.height}px` : `${containerWidth}px`
                containerRef.current.style.marginBottom = props.marginBottom ? `${props.marginBottom}px` : "3px"
                containerRef.current.style.marginLeft = props.marginLeft ? `${props.marginLeft}px` : "0px"
                const landscape = refWidth <= refHeight
                if (landscape) {
                    currentRef.style.width = props.height ? `${props.height}px` : `${containerWidth}px`
                    currentRef.style.height = "auto"
                } else {
                    currentRef.style.width = "auto"
                    currentRef.style.height = props.height ? `${props.height}px` : `${containerWidth}px`
                }
            } else {
                containerRef.current.style.width = "max-content"
                containerRef.current.style.height = "max-content"
                currentRef.style.width = "auto"
                currentRef.style.height = props.height ? `${props.height}px` : `${imageSize}px`
                containerRef.current.style.marginBottom = props.marginBottom ? `${props.marginBottom}px` : "10px"
                containerRef.current.style.marginLeft = props.marginLeft ? `${props.marginLeft}px` : "0px"
            }
        }
    
        useEffect(() => {
            updateTiling()
        }, [tiling, sizeType, imageSize, imageWidth, imageHeight, mobile, hideSidebar, props.height])
    
        useEffect(() => {
            if (!containerRef.current) return
            containerRef.current.style.boxShadow = getBorder()
        }, [imageLoaded, sizeType, selected, session, props.post])
    
        useEffect(() => {
            if (mobile) {
                if (sizeType === "tiny") {
                    setImageSize(100)
                } else if (sizeType === "small") {
                    setImageSize(150)
                } else if (sizeType === "medium") {
                    setImageSize(220)
                } else if (sizeType === "large") {
                    setImageSize(270)
                } else if (sizeType === "massive") {
                    setImageSize(400)
                }
            } else {
                if (sizeType === "tiny") {
                    setImageSize(160)
                } else if (sizeType === "small") {
                    setImageSize(200)
                } else if (sizeType === "medium") {
                    setImageSize(270)
                } else if (sizeType === "large") {
                    setImageSize(350)
                } else if (sizeType === "massive") {
                    setImageSize(450)
                }
            }
        }, [sizeType, mobile])
    
        useEffect(() => {
            if (!imageFiltersRef.current) return
            const element = imageFiltersRef.current
            let newContrast = contrast
            let image = getImg()
            if (backFrame) image = backFrame
            const sharpenOverlay = overlayRef.current
            const lightnessOverlay = lightnessRef.current
            if (!image || !sharpenOverlay || !lightnessOverlay) return
            if (sharpen !== 0) {
                const sharpenOpacity = sharpen / 5
                newContrast += 25 * sharpenOpacity
                sharpenOverlay.style.backgroundImage = `url(${image})`
                sharpenOverlay.style.filter = `blur(4px) invert(1) contrast(75%)`
                sharpenOverlay.style.mixBlendMode = "overlay"
                sharpenOverlay.style.opacity = `${sharpenOpacity}`
            } else {
                sharpenOverlay.style.backgroundImage = "none"
                sharpenOverlay.style.filter = "none"
                sharpenOverlay.style.mixBlendMode = "normal"
                sharpenOverlay.style.opacity = "0"
            }
            if (lightness !== 100) {
                const filter = lightness < 100 ? "brightness(0)" : "brightness(0) invert(1)"
                lightnessOverlay.style.filter = filter
                lightnessOverlay.style.opacity = `${Math.abs((lightness - 100) / 100)}`
            } else {
                lightnessOverlay.style.filter = "none"
                lightnessOverlay.style.opacity = "0"
            }
            element.style.filter = `brightness(${brightness}%) contrast(${newContrast}%) hue-rotate(${hue - 180}deg) saturate(${saturation}%) blur(${blur}px)`
        }, [brightness, contrast, hue, saturation, lightness, blur, sharpen])

        const getDrawableRef = () => {
            return imageRef.current || animationRef.current || audioRef.current 
                || rendererRef.current || live2DRef.current
        }
    
        useEffect(() => {
            setTimeout(() => {
                functions.image.pixelateEffect(pixelateRef.current, getDrawableRef(), pixelate, 
                {isAnimation: Number(gifData?.length) > 0, isVideo: Boolean(videoRef.current)})
                functions.image.splatterEffect(effectRef.current, getDrawableRef(), splatter, {lineMultiplier: 4, 
                maxLineWidth: 3, isAnimation: Number(gifData?.length) > 0, isVideo: Boolean(videoRef.current)})
            }, 50)
        }, [imageLoaded, hover])
    
        useEffect(() => {
            functions.image.pixelateEffect(pixelateRef.current, getDrawableRef(), pixelate, 
            {isAnimation: Number(gifData?.length) > 0, isVideo: Boolean(videoRef.current)})
        }, [pixelate, tiling, imageSize])
    
        useEffect(() => {
            functions.image.splatterEffect(effectRef.current, getDrawableRef(), splatter, {lineMultiplier: 4, 
            maxLineWidth: 3, isAnimation: Number(gifData?.length) > 0, isVideo: Boolean(videoRef.current)})
        }, [splatter])
    
        const imageAnimation = (event: React.MouseEvent<HTMLDivElement>) => {
            if (!overlayRef.current || !pixelateRef.current || !lightnessRef.current || !effectRef.current) return
            const currentRef = getRef()
            if (!currentRef) return
            const rect = currentRef.getBoundingClientRect()
            const width = rect?.width
            const height = rect?.height
            const x = event.clientX - rect.x
            const y = event.clientY - rect.y
            const translateX = ((x / width) - 0.5) * 3
            const translateY = ((y / height) - 0.5) * 3
            currentRef.style.transform = `translateX(${translateX}px) translateY(${translateY}px) scale(1.02)`
            overlayRef.current.style.transform = `translateX(${translateX}px) translateY(${translateY}px) scale(1.02)`
            lightnessRef.current.style.transform = `translateX(${translateX}px) translateY(${translateY}px) scale(1.02)`
            pixelateRef.current.style.transformOrigin = "top left"
            pixelateRef.current.style.transform = `translateX(${translateX}px) translateY(${translateY}px) scale(1.02)`
            effectRef.current.style.transformOrigin = "top left"
            effectRef.current.style.transform = `translateX(${translateX}px) translateY(${translateY}px) scale(1.02)`
        }
    
        const cancelImageAnimation = () => {
            if (!overlayRef.current || !pixelateRef.current || !lightnessRef.current || !effectRef.current) return
            const currentRef = getRef()
            if (!currentRef) return
            currentRef.style.transform = "scale(1)"
            overlayRef.current.style.transform = "scale(1)"
            lightnessRef.current.style.transform = "scale(1)"
            pixelateRef.current.style.transformOrigin = "none"
            pixelateRef.current.style.transform = "scale(1)"
            effectRef.current.style.transformOrigin = "none"
            effectRef.current.style.transform = "scale(1)"
        }
    
        useEffect(() => {
            if (downloadFlag) {
                if (downloadIDs.includes(props.post.postID)) {
                    childRef.current?.download()
                    setDownloadIDs(downloadIDs.filter((s: string) => s !== props.post.postID))
                    setDownloadFlag(false)
                }
            }
        }, [downloadFlag, session, format])
    
        const onClick = (event: React.MouseEvent<HTMLElement>) => {
            props.onClick?.()
            if (event.metaKey || event.ctrlKey || event.button === 1) {
                if (!location.pathname.includes("/post/")) setPost(null)
                event.preventDefault()
                const newWindow = window.open(`/post/${props.id}/${props.post.slug}`, "_blank")
                newWindow?.blur()
                window.focus()
            }
            if (props.post.images.length > 1 && event.button === 2) {
                event.preventDefault()
                clearTimeout(clickTimer)
                clickTimer = setTimeout(() => {
                    childRef.current?.nextImage?.()
                }, 100)
            }
        }
    
        const mouseDown = () => {
            setDrag(false)
        }
    
        const mouseMove = () => {
            setDrag(true)
        }
    
        const mouseUp = async (event: React.MouseEvent<HTMLElement>) => {
            if (location.pathname === "/" || location.pathname === "/posts") setScrollY(window.scrollY)
            if (event.metaKey || event.ctrlKey || event.button === 1 || event.button === 2) return
            if (selectionMode) {
                const isSelected = !selected
                if (isSelected) {
                    selectionItems.add(props.post.postID)
                    selectionPosts.set(props.post.postID, props.post)
                } else {
                    selectionItems.delete(props.post.postID)
                    selectionPosts.delete(props.post.postID)
                }
                setSelected(isSelected)
                setSelectionItems(selectionItems)
                setSelectionPosts(selectionPosts)
            } else {
                if (!drag) {
                    if (location.pathname.includes("/post/")) {
                        navigate(`/post/${props.id}/${props.post.slug}`, {replace: true})
                        setPostFlag(props.id)
                    } else {
                        setPost(null)
                        navigate(`/post/${props.id}/${props.post.slug}`)
                    }
                }
            }
        }
    
        const mouseEnter = () => {
            setHover(true)
            if (mobile || pageBuffering) return
            tooltipTimer = setTimeout(() => {
                if (!containerRef.current) return
                const rect = containerRef.current.getBoundingClientRect()
                const toolTipWidth = 325
                const toolTipHeight = 175
                const midpoint = (rect.left + rect.right) / 2
                setToolTipX(Math.floor(midpoint - (toolTipWidth / 2)))
                setToolTipY(Math.floor(rect.y - (toolTipHeight / 1.05)))
                setPostTooltipID(null)
                setToolTipPost(props.post)
                setToolTipEnabled(true)
            }, timerTimeout)
        }
    
        const mouseLeave = () => {
            setHover(false)
            if (pageBuffering) return
            if (tooltipTimer) clearTimeout(tooltipTimer)
            setToolTipEnabled(false)
        }
    
        const getBorder = () => {
            if (selected) {
                return "0px 0px 0px 3px var(--selectBorder)"
            } else {
                return `0px 0px 0px 1px ${functions.post.borderColor(props.post)}`
            }
        }
    
        useEffect(() => {
            if (!selectionMode) {
                setSelected(false)
                selectionItems.delete(props.post.postID)
                selectionPosts.delete(props.post.postID)
            }
        }, [selectionMode])

        const getCurrentLink = async (forceOriginal?: boolean) => {
            if (!props.post) return getImg()!
            const showUpscaled = !forceOriginal && Boolean(session.upscaledImages)
            const image = props.post.images[0]
            let upscaledImage = props.post.upscaledImages?.[0] || image
            let currentImage = showUpscaled ? upscaledImage : image

            let img = ""
            if (typeof currentImage === "string") {
                img = await functions.link.getPostImage(props.post, 0, session, showUpscaled)
            } else {
                img = functions.link.getImageLink(currentImage, showUpscaled)
            }
            if (forceOriginal) {
                return functions.util.appendURLParams(img, {upscaled: false})
            } else {
                return img
            }
        }

        const getCurrentBuffer = async (forceOriginal?: boolean) => {
            let encryptedBuffer = new ArrayBuffer(0) 
            if (!props.post) return functions.http.getBuffer(getImg()!)
            const img = await getCurrentLink(forceOriginal)
            if (forceOriginal) {
                encryptedBuffer = await functions.http.getBuffer(functions.util.appendURLParams(img, {upscaled: false}), {"x-force-upscale": "false"})
            } else {
                encryptedBuffer = await functions.http.getBuffer(img)
            }
            return functions.crypto.decryptBuffer(encryptedBuffer, img, session)
        }

        const onLoaded = (event: React.SyntheticEvent) => {
            if (event.target instanceof HTMLVideoElement) {
                let element = event.target as HTMLVideoElement
                setImageWidth(element.clientWidth)
                setImageHeight(element.clientHeight)
                setNaturalWidth(element.videoWidth)
                setNaturalHeight(element.videoHeight)
            } else {
                let element = event.target as HTMLImageElement
                setImageWidth(element.width)
                setImageHeight(element.height)
                setNaturalWidth(element.naturalWidth)
                setNaturalHeight(element.naturalHeight)
                element.style.opacity = "1"
            }
            setImageLoaded(true)
            props.onLoad?.()
        }

        const searchQuery = new URLSearchParams(location.search).get("query") ?? ""
        const gazeSearch = /(?:^|\s)gaze:/.test(searchQuery)

        const handleGazeIntersect = (entries: IntersectionObserverEntry[]) => {
            const entry = entries[0]
            if (entry.isIntersecting && entry.intersectionRatio >= 0.01) {
                if (gazeSearch) return
                if (session.username && permissions.isPremium(session)) {
                    functions.gaze.saveGazeHistory(props.post.postID, session)
                }
            }
        }

        useEffect(() => {
            if (gazeSearch || !imageLoaded || !visible) return
            const observer = new IntersectionObserver(handleGazeIntersect, {rootMargin: "0px", threshold: 0.01})
            const element = containerRef.current
            if (element) observer.observe(element)
            return () => {
                observer.disconnect()
            }
        }, [props.post, session.username, imageLoaded, visible, gazeSearch])

        const cornerIcon = () => {
            if (props.post.private) return (
                <PrivateIcon className="song-icon" style={{opacity: hover ? "1" : "0", transition: "opacity 0.3s"}}
                onClick={childRef.current?.songClick} onMouseDown={(event) => {event.stopPropagation()}} 
                onMouseUp={(event) => {event.stopPropagation()}}/>
            )
            if (audioRef.current) return (
                <MusicNoteIcon className="song-icon" style={{opacity: hover ? "1" : "0", transition: "opacity 0.3s"}}
                onClick={childRef.current?.songClick} onMouseDown={(event) => {event.stopPropagation()}} 
                onMouseUp={(event) => {event.stopPropagation()}}/>
            )
            return null
        }
        
        const refWidth = getRef()?.clientWidth
        const preview = props.post.images[0]
        const previewWidth = props.live2d ? naturalWidth || 1 : preview?.width
        const previewHeight = props.live2d ? naturalHeight || 1 : preview?.height
        const reservePreview = tiling === "column" && previewWidth > 0 && previewHeight > 0
    
        return (
            <div style={{opacity: visible && refWidth ? "1" : "0", transition: "opacity 0.1s", borderRadius: `${props.borderRadius || 5}px`}} className="image-box" id={String(props.id)} ref={containerRef} 
            onClick={onClick} onAuxClick={onClick} onContextMenu={onClick} onMouseDown={mouseDown} onMouseUp={mouseUp} onMouseMove={mouseMove} onMouseEnter={mouseEnter} onMouseLeave={mouseLeave}>
                <div className="image-filters" style={{aspectRatio: reservePreview ? `${previewWidth} / ${previewHeight}` : undefined}} ref={imageFiltersRef} onMouseMove={(event) => imageAnimation(event)} onMouseLeave={() => cancelImageAnimation()}>
                    {cornerIcon()}
                    <WrappedComponent 
                        {...props}
                        ref={childRef}
                        componentRef={componentRef}
                        containerRef={containerRef}
                        imageFiltersRef={imageFiltersRef}
                        imageRef={imageRef}
                        animationRef={animationRef}
                        videoRef={videoRef}
                        audioRef={audioRef}
                        rendererRef={rendererRef}
                        modelRef={modelRef}
                        live2DRef={live2DRef}
                        lightnessRef={lightnessRef}
                        overlayRef={overlayRef}
                        effectRef={effectRef}
                        pixelateRef={pixelateRef}
                        hover={hover}
                        setHover={setHover}
                        imageLoaded={imageLoaded}
                        setImageLoaded={setImageLoaded}
                        onLoaded={onLoaded}
                        imageSize={imageSize}
                        setImageSize={setImageSize}
                        gifData={gifData}
                        setGIFData={setGIFData}
                        backFrame={backFrame}
                        setBackFrame={setBackFrame}
                        getCurrentLink={getCurrentLink}
                        getCurrentBuffer={getCurrentBuffer}
                    />
                </div>
            </div>
        )
    })

    return GridWrapper
}

export default withGridWrapper