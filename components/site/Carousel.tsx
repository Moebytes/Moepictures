/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useRef, useState, useReducer} from "react"
import {useInteractionActions, useThemeSelector, useSessionSelector, useSessionActions, useLayoutSelector, 
useSearchSelector, useFilterSelector, useFlagSelector, useCacheActions} from "../../store"
import functions from "../../functions/Functions"
import LeftIcon from "../../assets/svg/carousel-left.svg"
import RightIcon from "../../assets/svg/carousel-right.svg"
import "./styles/carousel.less"

interface Props {
    set?: (img: string, index: number, newTab: boolean) => void
    noKey?: boolean
    images: string[]
    height?: number
    index?: number
    update?: () => void | Promise<void>
    appendImages?: string[]
    marginLeft?: number
    marginTop?: number
    unverified?: boolean
    unlimited?: boolean
}

let startX = 0
let deltaCounter = 0
let lastDeltaY = 0

const loadAmount = 25

const Carousel: React.FunctionComponent<Props> = (props) => {
    const [ignored, forceUpdate] = useReducer((x) => x + 1, 0)
    const {siteHue, siteSaturation, siteLightness} = useThemeSelector()
    const {setEnableDrag} = useInteractionActions()
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {mobile} = useLayoutSelector()
    const {brightness, contrast, hue, saturation, lightness, blur, sharpen, pixelate, splatter} = useFilterSelector()
    const {noteDrawingEnabled} = useSearchSelector()
    const {setPost} = useCacheActions()
    const [lastPos, setLastPos] = useState(null as number | null)
    const [mouseDown, setMouseDown] = useState(false)
    const [drag, setDrag] = useState(false)
    const [imageRefs, setImageRefs] = useState([] as React.RefObject<HTMLImageElement | HTMLVideoElement | null>[])
    const [imageFilterRefs, setImageFilterRefs] = useState([] as React.RefObject<HTMLDivElement | null>[])
    const [pixelateRefs, setPixelateRefs] = useState([] as React.RefObject<HTMLCanvasElement | null>[])
    const [effectRefs, setEffectRefs] = useState([] as React.RefObject<HTMLCanvasElement | null>[])
    const [sharpenRefs, setSharpenRefs] = useState([] as React.RefObject<HTMLImageElement | null>[])
    const [lightnessRefs, setLightnessRefs] = useState([] as React.RefObject<HTMLImageElement | null>[])
    const [active, setActive] = useState(null as React.RefObject<HTMLDivElement | null> | null)
    const [showLeftArrow, setShowLeftArrow] = useState(false)
    const [showRightArrow, setShowRightArrow] = useState(false)
    const [images, setImages] = useState([] as string[])
    const [visibleImages, setVisibleImages] = useState([] as string[])
    const [visibleIndex, setVisibleIndex] = useState(0)
    const [updateImagesFlag, setUpdateImagesFlag] = useState(false)
    const [ended, setEnded] = useState(false)
    const [scrollTimeout, setScrollTimeout] = useState(false)
    const [trackPad, setTrackPad] = useState(false)
    const [lastResetFlag, setLastResetFlag] = useState(null)
    const carouselRef = useRef<HTMLDivElement | null>(null)
    const sliderRef = useRef<HTMLDivElement | null>(null)
    const smoothMarginRef = useRef<number>(0)
    const targetMarginRef = useRef<number>(0)
    const savedMarginRef = useRef<number>(0)
    const animationFrame = useRef(0)
    const sourceImages = useRef<string[] | null>(null)
    const appendSource = useRef<string[] | undefined>(undefined)
    const appendedImages = useRef<string[]>([])
    const requestedLength = useRef(-1)
    const updating = useRef(false)

    useEffect(() => {
        const updatePosition = () => {
            if (sliderRef.current && smoothMarginRef.current !== targetMarginRef.current) {
                smoothMarginRef.current = targetMarginRef.current
                sliderRef.current.style.marginLeft = `${smoothMarginRef.current}px`
            }
            animationFrame.current = window.requestAnimationFrame(updatePosition)
        }

        animationFrame.current = window.requestAnimationFrame(updatePosition)
        return () => window.cancelAnimationFrame(animationFrame.current)
    }, [])

    const updateRefs = (amount: number) => {
        const newImageRefs = Array.from({length: amount}, (_, i) => imageRefs[i] ?? React.createRef<HTMLImageElement | HTMLVideoElement>())
        setImageRefs(newImageRefs)
        const newImageFilterRefs = Array.from({length: amount}, (_, i) => imageFilterRefs[i] ?? React.createRef<HTMLDivElement>())
        setImageFilterRefs(newImageFilterRefs)
        const newPixelateRefs = Array.from({length: amount}, (_, i) => pixelateRefs[i] ?? React.createRef<HTMLCanvasElement>())
        setPixelateRefs(newPixelateRefs)
        const newEffectRefs = Array.from({length: amount}, (_, i) => effectRefs[i] ?? React.createRef<HTMLCanvasElement>())
        setEffectRefs(newEffectRefs)
        const newSharpenRefs = Array.from({length: amount}, (_, i) => sharpenRefs[i] ?? React.createRef<HTMLImageElement>())
        setSharpenRefs(newSharpenRefs)
        const newLightnessRefs = Array.from({length: amount}, (_, i) => lightnessRefs[i] ?? React.createRef<HTMLImageElement>())
        setLightnessRefs(newLightnessRefs)
        return newImageFilterRefs
    }

    const getCombinedImages = () => {
        const images = functions.util.removeDuplicates([...props.images, ...appendedImages.current])
        if (props.unverified) return images
        return images.map((img) => functions.util.appendURLParams(img, {upscaled: session.upscaledImages}))
    }

    useEffect(() => {
        const previousImages = sourceImages.current ?
            functions.util.removeDuplicates([...sourceImages.current, ...appendedImages.current]) : []
        const previousSource = sourceImages.current

        const firstLoad = previousSource === null
        const reset = !previousSource || previousSource.some((image, i) => props.images[i] !== image)
        const incoming = firstLoad || appendSource.current !== props.appendImages ? props.appendImages ?? [] : []

        sourceImages.current = props.images
        appendSource.current = props.appendImages
        if (reset) {
            appendedImages.current = []
            requestedLength.current = -1
        }
        appendedImages.current = functions.util.removeDuplicates([...appendedImages.current, ...incoming])
        let combined = functions.util.removeDuplicates([...props.images, ...appendedImages.current])
        if (!props.unverified) {
            combined = combined.map((image) => functions.util.appendURLParams(image, {upscaled: session.upscaledImages}))
        }

        const addedImages = combined.length > previousImages.length
        const amount = props.unlimited ? combined.length : reset ? loadAmount :
            visibleImages.length + (addedImages ? loadAmount : 0)
        const nextImages = combined.slice(0, amount)

        updateRefs(nextImages.length)
        setVisibleImages(nextImages)
        setVisibleIndex(nextImages.length)
        setLastPos(null)
        setEnded(false)

        if (reset) {
            setImages([])
            setActive(null)
            setShowLeftArrow(false)
            setShowRightArrow(false)
            setMouseDown(false)
            setScrollTimeout(false)
            targetMarginRef.current = 0
            smoothMarginRef.current = 0
            savedMarginRef.current = 0
            if (sliderRef.current) sliderRef.current.style.marginLeft = "0px"
        }
    }, [props.images, props.appendImages, props.unlimited, session.upscaledImages])

    useEffect(() => {
        let active = true
        const decryptImages = async () => {
            const decrypted = await Promise.all(visibleImages.map((image) =>
                functions.crypto.decryptThumb(image, session, `carousel-${image}`)))
            if (active) setImages(decrypted)
        }
        decryptImages()
        return () => {
            active = false
        }
    }, [visibleImages, session])

    useEffect(() => {
        if (props.index !== undefined && imageFilterRefs[props.index]) {
            setActive(imageFilterRefs[props.index])
        }
    }, [props.index])

    useEffect(() => {
        if (props.unlimited) return 
        if (updateImagesFlag) {
            const images = getCombinedImages()
            if (scrollTimeout) return setUpdateImagesFlag(false)
            setScrollTimeout(true)
            setTimeout(() => {
                setScrollTimeout(false)
            }, 1000)
            
            if (visibleImages.length < images.length) {
                let newVisibleImages = [...visibleImages]
                let currentIndex = visibleIndex
                for (let i = 0; i < loadAmount; i++) {
                    if (!images[currentIndex]) break
                    newVisibleImages.push(images[currentIndex])
                    currentIndex++
                }
                setVisibleImages(newVisibleImages)
                setVisibleIndex(currentIndex)
                updateRefs(newVisibleImages.length)
                setTimeout(() => {
                    setLastPos(null)
                }, 700)
            } else {
                setEnded(true)
                if (props.update && !updating.current && requestedLength.current !== images.length) {
                    requestedLength.current = images.length
                    updating.current = true
                    Promise.resolve().then(() => props.update?.()).catch(() => {
                        requestedLength.current = -1
                    }).finally(() => {
                        updating.current = false
                    })
                }
            }
            setUpdateImagesFlag(false)
        }
    }, [updateImagesFlag, props.images, props.appendImages, visibleImages, visibleIndex, scrollTimeout])

    const handleIntersection = (entries: IntersectionObserverEntry[]) => {
        for (let entry of entries) {
            if (entry.intersectionRatio === 1) {
                if (!sliderRef?.current) return
                const margin = parseInt(sliderRef.current.style.marginLeft)
                if (margin < 0) {
                    if (!scrollTimeout) {
                        if (ended) setLastPos(margin)
                        setUpdateImagesFlag(true)
                    }
                }
            }
        }
    }
    let entriesSeen = new Set()
    const handleResize = (entries: ResizeObserverEntry[]) => {
        for (let entry of entries) {
            if (!entriesSeen.has(entry.target)) {
                entriesSeen.add(entry.target)
            } else {
                setLastPos(null)
            }
        }
    }

    const handleKeydown = (event: KeyboardEvent) => {
        if (props.noKey) return
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
        if (!sliderRef?.current) return
        if ((event.target instanceof HTMLTextAreaElement) || (event.target instanceof HTMLInputElement) 
        || (event.target instanceof HTMLElement && event.target.classList.contains("dialog-textarea"))) return
        if (noteDrawingEnabled) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        const width = document.querySelector(".carousel-img")?.clientWidth || 0
        let index = imageFilterRefs.indexOf(active!)
        if (event.key === "ArrowLeft") {
            index-- 
            marginLeft += width
        } else if (event.key === "ArrowRight") {
            index++
            marginLeft -= width
        } 
        if (index < 0) index = 0
        if (index > imageFilterRefs.length - 1) index = imageFilterRefs.length - 1
        setFunc(getCombinedImages()[index], index, false, imageFilterRefs[index])

        if (marginLeft > 0) marginLeft = 0
        marginLeft = Math.max(getMinimumMargin(), marginLeft)
        if (index < 5 || index > imageFilterRefs.length - 6) return
        sliderRef.current.style.transition = "margin-left 0.75s"
        targetMarginRef.current = marginLeft
        savedMarginRef.current = marginLeft
        setTimeout(() => {
            if (!sliderRef?.current) return
            sliderRef.current.style.transition = "margin-left 0.05s"
        }, 1000)
    }

    useEffect(() => {
        if (typeof window === "undefined") return
        window.addEventListener("keydown", handleKeydown)
        if (sliderRef.current) sliderRef.current.addEventListener("wheel", handleWheel, {passive: false})
        const observer = new IntersectionObserver(handleIntersection, {root: null, rootMargin: "20px", threshold: 1})
        const resizeObserver = new ResizeObserver(handleResize)
        const element = imageFilterRefs[imageFilterRefs.length - 1]?.current
        if (!props.unlimited && element) {
            observer.observe(element)
            resizeObserver.observe(element)
        }
        return () => {
            window.removeEventListener("keydown", handleKeydown)
            if (sliderRef.current) sliderRef.current.removeEventListener("wheel", handleWheel)
            observer.disconnect()
            resizeObserver.disconnect()
        }
    })

    useEffect(() => {
        for (let i = 0; i < imageFilterRefs.length; i++) {
            if (imageFilterRefs[i].current?.style) imageFilterRefs[i].current!.style.border = "0"
        }
        if (!active) return
        if (active.current) active.current.style.border = "3px solid var(--text-alt)"
    }, [active, imageFilterRefs])

    const getMinimumMargin = () => {
        if (!carouselRef.current || !sliderRef.current) return 0
        return Math.min(0, carouselRef.current.clientWidth - sliderRef.current.scrollWidth)
    }

    const handleWheel = (event: WheelEvent) => {
        if (!sliderRef.current) return
        if (images.length <= 3) return
        if (!trackPad) event.preventDefault()
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        let trackPadScroll = false
        if (deltaCounter < 15) trackPadScroll = true
        const skipDelta = Math.abs(event.deltaY) === lastDeltaY*2
        if (Math.abs(event.deltaY) === lastDeltaY || skipDelta) {
            deltaCounter += 1
        } else {
            deltaCounter = 0
        }
        if (Math.abs(event.deltaY) > 0 && !skipDelta) lastDeltaY = Math.abs(event.deltaY)
        let step = 25
        if (trackPadScroll) {
            step = 15
        }
        setTrackPad(false)
        if (Math.abs(event.deltaY) < 5) {
            if (event.deltaX < 0) {
                marginLeft += step
            } else {
                marginLeft -= step
            }
        } else {
            if (event.deltaY < 0) {
                marginLeft -= step
            } else {
                marginLeft += step
            }
        }
        if (marginLeft > 0) marginLeft = 0
        marginLeft = Math.max(getMinimumMargin(), marginLeft)
        targetMarginRef.current = marginLeft
        savedMarginRef.current = marginLeft
    }

    const handleScroll = () => {
        if (props.unlimited) return
        if (!trackPad) return
        if (!carouselRef.current) return
        if (carouselRef.current.scrollLeft + carouselRef.current.clientWidth >= carouselRef.current.scrollWidth) {
            setUpdateImagesFlag(true)
        }
    }
    
    const handleMouseDown = (event: React.MouseEvent) => {
        setMouseDown(true)
        startX = event.pageX
    }

    const handleMouseMove = (event: React.MouseEvent) => {
        if (!sliderRef.current) return
        if (images.length <= 3) return
        if (!mouseDown) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        if (event.pageX < startX) {
            marginLeft -= 20
        } else if (event.pageX > startX) {
            marginLeft += 20
        }
        if (marginLeft > 0) marginLeft = 0
        marginLeft = Math.max(getMinimumMargin(), marginLeft)
        targetMarginRef.current = marginLeft
        savedMarginRef.current = marginLeft
        startX = event.pageX
    }

    const handleMouseUp = (event: React.MouseEvent) => {
        setMouseDown(false)
    }

    useEffect(() => {
        const winMouseUp = () => setMouseDown(false)
        window.addEventListener("mouseup", winMouseUp)
        return () => window.removeEventListener("mouseup", winMouseUp)
    }, [])

    const handleTouchStart = (event: React.TouchEvent) => {
        if (!event.touches.length) return
        setMouseDown(true)
        startX = event.touches[0].pageX
    }

    const handleTouchMove = (event: React.TouchEvent) => {
        if (!sliderRef.current) return
        if (images.length <= 3) return
        if (!event.touches.length) return
        if (!mouseDown) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        if (event.touches[0].pageX < startX) {
            marginLeft -= 10
        } else if (event.touches[0].pageX > startX) {
            marginLeft += 10
        }
        if (marginLeft > 0) marginLeft = 0
        marginLeft = Math.max(getMinimumMargin(), marginLeft)
        targetMarginRef.current = marginLeft
        savedMarginRef.current = marginLeft
        startX = event.touches[0].pageX
    }

    const handleTouchEnd = (event: React.TouchEvent) => {
        setMouseDown(false)
    }

    const arrowLeftEnter = () => {
        if (!sliderRef.current) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        if (marginLeft < 0) setShowLeftArrow(true)
    }

    const arrowRightEnter = () => {
        if (!lastPos) setShowRightArrow(true)
        if (!sliderRef.current) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        if (lastPos && marginLeft > lastPos) setShowRightArrow(true)
    }

    const arrowLeftClick = () => {
        if (!showLeftArrow) return
        if (!sliderRef.current) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        const sidebarWidth = document.querySelector(".sidebar")?.clientWidth || 0
        let newMargin = marginLeft + ((window.innerWidth - sidebarWidth - 120) / 2)
        if (newMargin > 0) newMargin = 0
        sliderRef.current.style.transition = "margin-left 0.75s"
        targetMarginRef.current = newMargin
        savedMarginRef.current = newMargin
        setTimeout(() => {
            if (!sliderRef.current) return
            sliderRef.current.style.transition = "margin-left 0.05s"
        }, 1000)
    }

    const arrowRightClick = () => {
        if (!showRightArrow) return
        if (!sliderRef.current) return
        let marginLeft = targetMarginRef.current
        if (Number.isNaN(marginLeft)) marginLeft = 0
        const sidebarWidth = document.querySelector(".sidebar")?.clientWidth || 0
        let newMargin = marginLeft - ((window.innerWidth - sidebarWidth - 120) / 2)
        newMargin = Math.max(getMinimumMargin(), newMargin)
        sliderRef.current.style.transition = "margin-left 0.75s"
        targetMarginRef.current = newMargin
        savedMarginRef.current = newMargin
        setTimeout(() => {
            if (!sliderRef.current) return
            sliderRef.current.style.transition = "margin-left 0.05s"
        }, 1000)
    }

    useEffect(() => {
        for (let i = 0; i < imageFilterRefs.length; i++) {
            const element = imageFilterRefs[i].current
            const sharpenOverlay = sharpenRefs[i].current
            const lightnessOverlay = lightnessRefs[i].current
            let image = images[i]
            let newContrast = contrast
            if (!element || !image || !sharpenOverlay || !lightnessOverlay) return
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
        }
    }, [imageFilterRefs, brightness, contrast, hue, saturation, lightness, blur, sharpen])

    useEffect(() => {
        for (let i = 0; i < pixelateRefs.length; i++) {
            const pixelateRef = pixelateRefs[i]
            const imageRef = imageRefs[i]
            functions.image.pixelateEffect(pixelateRef.current, imageRef.current, pixelate)
        }
    }, [pixelateRefs, pixelate])

    useEffect(() => {
        for (let i = 0; i < effectRefs.length; i++) {
            const effectRef = effectRefs[i]
            const imageRef = imageRefs[i]
            functions.image.splatterEffect(effectRef.current, imageRef.current, splatter, {lineMultiplier: 3, maxLineWidth: 3})
        }
    }, [effectRefs, splatter])

    const setFunc = (image: string, index: number, newTab: boolean, ref: React.RefObject<HTMLDivElement | null>) => {
        setActive(ref)
        props.set?.(image, index, newTab)
    }

    const generateJSX = () => {
        const jsx = [] as React.ReactElement[]
        let visible = functions.util.removeDuplicates(images)
        for (let i = 0; i < visible.length; i++) {
            const img = visible[i] as string
            const set = (event: React.MouseEvent) => {
                if (!drag) setFunc(img, i, event.ctrlKey || event.metaKey || event.button === 1, imageFilterRefs[i])
            }
            jsx.push(
                <div key={visibleImages[i]} className="carousel-img-filters" ref={imageFilterRefs[i]} onMouseDown={() => setDrag(false)} onMouseMove={() => setDrag(true)} onMouseUp={set} onAuxClick={set}>
                    <img draggable={false} ref={lightnessRefs[i]} className="carousel-lightness-overlay" src={img}/>
                    <img draggable={false} ref={sharpenRefs[i]} className="carousel-sharpen-overlay" src={img}/>
                    <canvas draggable={false} ref={effectRefs[i]} className="carousel-effect-canvas"></canvas>
                    <canvas draggable={false} ref={pixelateRefs[i]} className="carousel-pixelate-canvas"></canvas>
                    {functions.file.isVideo(img) ? 
                    <video draggable={false} autoPlay muted loop disablePictureInPicture ref={imageRefs[i] as any} className="carousel-img" src={img} style={props.height ? {height: `${props.height}px`} : {}}></video> :
                    <img draggable={false} ref={imageRefs[i] as any} className="carousel-img" src={img} style={props.height ? {height: `${props.height}px`} : {}}/>}
                </div>
            )
        }
        return jsx
    }

    let maxWidth = props.marginLeft !== undefined ? `calc(100vw - ${functions.dom.sidebarWidth()}px - 120px - ${props.marginLeft}px)` : `calc(100vw - ${functions.dom.sidebarWidth()}px - 120px)`
    if (mobile) maxWidth = props.marginLeft !== undefined ? `calc(100vw - 10px - ${props.marginLeft}px)` : `calc(100vw - 10px)`
    let marginTop = props.marginTop !== undefined ? `${props.marginTop}px` : ""

    return (
        <div className="carousel" ref={carouselRef} style={{maxWidth, marginTop, overflowX: trackPad ? "auto" : "hidden"}} onScroll={handleScroll}>
            <LeftIcon className={`carousel-left ${showLeftArrow ? "arrow-visible" : ""}`}
            onClick={arrowLeftClick} onMouseEnter={arrowLeftEnter} onMouseLeave={() => setShowLeftArrow(false)}/>
            <div className="slider" ref={sliderRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} 
            onMouseUp={handleMouseUp} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
                {generateJSX()}
            </div>
            <RightIcon className={`carousel-right ${showRightArrow ? "arrow-visible" : ""}`}
            onMouseEnter={arrowRightEnter} onMouseLeave={() => setShowRightArrow(false)} onClick={arrowRightClick}/>
        </div>
    )
}

export default Carousel