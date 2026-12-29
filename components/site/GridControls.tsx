/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useRef, useState} from "react"
import {useLayoutSelector, useSearchActions, useSearchSelector, useThemeSelector} from "../../store"
import AnchoredPopup from "../../ui/AnchoredPopup"
import ScrollIcon from "../../assets/svg/scroll.svg"
import PagesIcon from "../../assets/svg/pages.svg"
import SquareIcon from "../../assets/svg/square.svg"
import SizeIcon from "../../assets/svg/size.svg"
import "./styles/gridcontrols.less"

const sizes = ["tiny", "small", "medium", "large", "massive"] as const

export const useGridPageAmount = () => {
    const {scroll, pageMultiplier} = useSearchSelector()
    return scroll ? 15 : 15 * pageMultiplier
}

export const useGridSize = () => {
    const {mobile} = useLayoutSelector()
    const {sizeType, tiling} = useSearchSelector()

    const sizeConfiguration = {
        mobile: {
            row: {tiny: 110, small: 150, medium: 220, large: 270, massive: 400},
            square: {tiny: 110, small: 160, medium: 160, large: 360, massive: 460},
            column: {tiny: 74, small: 101, medium: 147, large: 181, massive: 268}
        },
        desktop: {
            row: {tiny: 130, small: 180, medium: 250, large: 400, massive: 500},
            square: {tiny: 130, small: 170, medium: 220, large: 380, massive: 480},
            column: {tiny: 87, small: 121, medium: 168, large: 268, massive: 335}
        }
    }

    const {row, square, column} = mobile ? sizeConfiguration.mobile : sizeConfiguration.desktop

    return {
        height: tiling === "square" ? square[sizeType] : row[sizeType],
        columnWidth: tiling === "column" ? column[sizeType] : undefined
    }
}

const GridControls = () => {
    const {i18n} = useThemeSelector()
    const {scroll} = useSearchSelector()
    const {setScroll, cycleTiling, setSizeType} = useSearchActions()
    const [sizeDropdown, setSizeDropdown] = useState(false)
    const sizeRef = useRef<HTMLImageElement>(null)

    return <>
        {scroll ?
        <ScrollIcon className="grid-icon" onClick={() => setScroll(!scroll)}/> :
        <PagesIcon className="grid-icon" onClick={() => setScroll(!scroll)}/>}
        <SquareIcon className="grid-icon" onClick={() => cycleTiling()}/>
        <SizeIcon className="grid-icon" ref={sizeRef} onClick={() => setSizeDropdown((prev) => !prev)}/>
        <AnchoredPopup anchorRef={sizeRef} active={sizeDropdown} placement="bottom"
            zIndex={850} className={`grid-dropdown ${sizeDropdown ? "" : "hide-grid-dropdown"}`}
            onClick={() => setSizeDropdown(false)}>
            {sizes.map((size) => (
                <div key={size} className="grid-dropdown-row" onClick={() => setSizeType(size)}>
                    <span className="grid-dropdown-text">{i18n.sortbar.size[size]}</span>
                </div>
            ))}
        </AnchoredPopup>
    </>
}

export default GridControls