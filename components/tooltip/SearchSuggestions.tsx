/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState} from "react"
import {useNavigate} from "react-router-dom"
import {useInteractionActions, useThemeSelector, useLayoutSelector, useSessionSelector, useSessionActions, 
useSearchSelector, useSearchActions, useCacheSelector} from "../../store"
import functions from "../../functions/Functions"
import permissions from "../../structures/Permissions"
import {TagType, TagCount} from "../../types/Types"
import "./styles/searchsuggestions.less"

interface Props {
    active: boolean
    text?: string
    x?: number 
    y?: number
    width?: number
    click?: (tag: string, current?: string) => void
    type?: TagType
    sticky?: boolean
    fontSize?: number
}

const SearchSuggestions: React.FunctionComponent<Props> = (props) => {
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {mobile, hideMobileNavbar} = useLayoutSelector()
    const {search, ratingType} = useSearchSelector()
    const {setSearch, setSearchFlag} = useSearchActions()
    const {sortedTags} = useCacheSelector()
    const [suggestions, setSuggestions] = useState([] as TagCount[])
    const [activeIndex, setActiveIndex] = useState(-1)
    const [active, setActive] = useState(props.active)
    const navigate = useNavigate()

    const handleKeydown = (event: KeyboardEvent) => {
        if (!props.active) return
        if (event.key === "Enter") {
            if (!active || !suggestions.length || !suggestions[activeIndex]) return
            event.preventDefault()
            if (props.click) {
                props.click(suggestions[activeIndex]?.tag)
                return setActiveIndex(-1)
            }
            const parts = search.split(/ +/g)
            parts[parts.length - 1] = functions.tag.appendSpecialCharacters(parts, suggestions[activeIndex]?.tag)
            const newSearch = parts.join(" ") + " "
            setSearch(newSearch)
            setSearchFlag(true)
            setActiveIndex(-1)
        }
        let newActiveIndex = activeIndex
        if (event.key === "ArrowUp") {
            event.preventDefault()
            newActiveIndex-- 
        } else if (event.key === "ArrowDown") {
            event.preventDefault()
            newActiveIndex++
        }
        if (activeIndex < -1) newActiveIndex = suggestions.length - 1
        if (activeIndex > suggestions.length - 1) newActiveIndex = 0
        setActiveIndex(newActiveIndex)
    }

    useEffect(() => {
        window.addEventListener("keydown", handleKeydown)
        return () => {
            window.removeEventListener("keydown", handleKeydown)
        }
    }, [suggestions, activeIndex, props.active, props.click])

    useEffect(() => {
        if (props.active) {
            setActive(true)
        } else {
            const timeout = setTimeout(() => {
                setActive(false)
                setActiveIndex(-1)
            }, 200)
            return () => clearTimeout(timeout)
        }
    }, [props.active])

    const updateSearchSuggestions = async () => {
        let query = props.text !== undefined ? functions.tag.parseTagGroups(props.text).tags.join(" ") : search
        if (!query) return setSuggestions([])

        query = functions.tag.trimSpecialCharacters(query)
        let searchString = query?.trim().toLowerCase().split(/ +/g).filter(Boolean).join("-") ?? ""

        let tagCounts = sortedTags
        if (props.type && props.type !== "all") {
            if (props.type === "tags") {
                tagCounts = sortedTags.filter((c) => c.type === "accessory" || c.type === "action" ||
                c.type === "appearance" || c.type === "outfit" || c.type === "scenery" || c.type === "tag")
            } else {
                tagCounts = sortedTags.filter((c) => c.type === props.type)
            }
        }

        let suggestions = [] as TagCount[]
        for (const tagCount of tagCounts) {
            if (tagCount.tag.toLowerCase().includes(searchString)) suggestions.push(tagCount)
            if (suggestions.length >= 100) break
        }

        if (!suggestions?.length) {
            const newQuery = query.split(/ +/g).slice(-1).join("")
            if (!newQuery) return setSuggestions([])
            for (const tagCount of tagCounts) {
                if (tagCount.tag.toLowerCase().includes(newQuery)) suggestions.push(tagCount)
                if (suggestions.length >= 100) break
            }
        }

        const seriesTags = new Set(sortedTags.filter((tag) => tag.type === "series" &&
            tag.tag.toLowerCase().includes(searchString)).map((tag) => tag.tag))
            
        if (seriesTags.size) {
            for (const tagCount of tagCounts) {
                if (tagCount.type === "character" && !suggestions.includes(tagCount) &&
                    tagCount.seriesImplications?.some((series) => seriesTags.has(series))) {
                    suggestions.push(tagCount)
                }
            }
        }

        suggestions.sort((a, b) => Number(b.count) - Number(a.count))
        suggestions = suggestions.slice(0, 100)

        setSuggestions(suggestions)
    }

    useEffect(() => {
        updateSearchSuggestions()
    }, [])

    useEffect(() => {
        updateSearchSuggestions()
    }, [props.text, props.type, search, session, sortedTags])

    const generateSuggestionsJSX = () => {
        let jsx = [] as React.ReactElement[]
        for (let i = 0; i < suggestions.length; i++) {
            if (!suggestions[i]) break
            const tagClick = (event: React.MouseEvent) => {
                if (props.click) return props.click(suggestions[i].tag)
                navigate(`/posts`)
                const parts = search.split(/ +/g)
                parts[parts.length - 1] = functions.tag.appendSpecialCharacters(parts, suggestions[i].tag)
                const newSearch = parts.join(" ")
                setSearch(newSearch)
                setSearchFlag(true)
            }
            jsx.push(
                <div className={`search-suggestions-row ${activeIndex === i ? "search-suggestions-active" : ""}`} onClick={(event) => tagClick(event)} onMouseEnter={() => setActiveIndex(i)}>
                    <span className="search-suggestions-tag" style={props.fontSize ? {fontSize: `${props.fontSize}px`} : {}}>{suggestions[i].tag.replaceAll("-", " ")}</span>
                    <span className="search-suggestions-count" style={props.fontSize ? {fontSize: `${props.fontSize - 3}px`} : {}}>{suggestions[i].count}</span>
                </div>
            )
        }
        return jsx
    }

    const getX = () => {
        if (props.x) return `${props.x}px`
        if (mobile) {
            return "0px"
        } else {
            if (typeof document === "undefined") return "15px"
            const element = document.querySelector(".search")
            if (!element) return "15px"
            const rect = element.getBoundingClientRect()
            return `${rect.left}px`
        }
    }

    const getY = () => {
        if (props.y) return `${props.y}px`
        if (mobile) {
            return hideMobileNavbar ? "128px" : `${document.querySelector(".mobile-navbar")?.clientHeight || 500 + 432}px`
        } else {
            if (typeof document === "undefined") return "177px"
            const element = document.querySelector(".search")
            if (!element) return "177px"
            const rect = element.getBoundingClientRect()
            return `${rect.bottom + window.scrollY}px`
        }
    }

    const getWidth = () => {
        if (props.width) return `${props.width}px`
        if (mobile) {
            return "100%"
        } else {
            return "195px"
        }
    }

    if (props.x !== undefined && props.y !== undefined) {
        if (!props.x && !props.y) return null
    }

    if (active && suggestions.length) return (
        <div className="search-suggestions" style={{width: getWidth(), top: getY(), left: getX(), position: props.sticky ? "sticky" : "absolute"}}>
            {generateSuggestionsJSX()}
        </div>
    )
    return null
}

export default SearchSuggestions