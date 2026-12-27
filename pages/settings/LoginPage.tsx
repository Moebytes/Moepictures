/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import React, {useEffect, useState, useRef} from "react"
import {useNavigate, useLocation} from "react-router-dom"
import {HashLink as Link} from "react-router-hash-link"
import TitleBar from "../../components/site/TitleBar"
import NavBar from "../../components/site/NavBar"
import SideBar from "../../components/site/SideBar"
import Footer from "../../components/site/Footer"
import ShowIcon from "../../assets/svg/show.svg"
import HideIcon from "../../assets/svg/hide.svg"
import {useThemeSelector, useInteractionActions, useSessionSelector, useSessionActions,
useLayoutActions, useActiveActions, useFlagActions, useLayoutSelector, useActiveSelector,
useFlagSelector} from "../../store"
import {useInvalidateSession} from "../../api"
import functions from "../../functions/Functions"
import "./styles/sitepage.less"

const LoginPage: React.FunctionComponent = (props) => {
    const {theme, siteHue, siteLightness, siteSaturation, i18n} = useThemeSelector()
    const {setHideNavbar, setHideTitlebar, setHideSidebar, setRelative} = useLayoutActions()
    const {setEnableDrag} = useInteractionActions()
    const {sidebarText} = useActiveSelector()
    const {setHeaderText, setSidebarText} = useActiveActions()
    const {redirect} = useFlagSelector()
    const {setRedirect} = useFlagActions()
    const {session} = useSessionSelector()
    const {setSessionFlag} = useSessionActions()
    const {mobile} = useLayoutSelector()
    const [showPassword, setShowPassword] = useState(false)
    const location = useLocation()
    const reauthenticate = Boolean(location.state?.reauthenticate)
    const [username, setUsername] = useState(reauthenticate ? session.username || "" : "")
    const [password, setPassword] = useState("")
    const [captchaResponse, setCaptchaResponse] = useState("")
    const [captcha, setCaptcha] = useState(" ")
    const [error, setError] = useState(false)
    const errorRef = useRef<HTMLSpanElement>(null)
    const navigate = useNavigate()
    const invalidateSession = useInvalidateSession()

    const getCaptchaColor = () => {
        if (theme.includes("light")) return "#ffffff"
        return "#09071c"
    }

    const updateCaptcha = async () => {
        const data = await functions.http.get("/api/misc/captcha/create", {color: getCaptchaColor()}, session, setSessionFlag)
        setCaptcha(data.captcha)
        setCaptchaResponse("")
    }

    useEffect(() => {
        if (session.cookie) updateCaptcha()
    }, [session.cookie, theme])

    useEffect(() => {
        setHideNavbar(false)
        setHideTitlebar(false)
        setHideSidebar(false)
        setRelative(false)
        setHeaderText("")
        setEnableDrag(false)
    }, [])

    useEffect(() => {
        if (reauthenticate) setSidebarText(i18n.sidebar.loginRequired)
        else if (sidebarText !== i18n.sidebar.loginRequired) setSidebarText("")
        functions.dom.changeTitle(i18n.navbar.login, i18n)
    }, [i18n, reauthenticate])

    useEffect(() => {
        if (mobile) {
            setRelative(true)
        } else {
            setRelative(false)
        }
    }, [mobile])

    useEffect(() => {
        if (!session.cookie) return
        if (session.username && !reauthenticate) {
            navigate("/profile")
        }
    }, [session, reauthenticate])

    const login = async () => {
        if (!captchaResponse) {
            setError(true)
            if (!errorRef.current) await functions.timeout(20)
            errorRef.current!.innerText = i18n.pages.login.captcha
            await functions.timeout(2000)
            return setError(false)
        }
        setError(true)
        if (!errorRef.current) await functions.timeout(20)
        errorRef.current!.innerText = i18n.buttons.submitting
        try {
            const result = await functions.http.post("/api/user/login", {username, password, captchaResponse}, session, setSessionFlag)
            invalidateSession()
            setSessionFlag(true)
            if (result === "2fa") {
                navigate("/2fa", {state: {reauthenticate}})
                setError(false)
                return
            }
            if (redirect) {
                await functions.timeout(20)
                navigate(redirect)
                setRedirect(null)
            } else {
                navigate("/posts")
            }
            setError(false)
        } catch (err: any) {
            let errMsg = i18n.pages.login.error
            if (err.message.includes("Too many requests")) errMsg = i18n.pages.login.rateLimit
            if (err.message.includes("new IP login location")) errMsg = i18n.pages.login.newIP
            errorRef.current!.innerText = errMsg
            await functions.timeout(3000)
            setError(false)
            updateCaptcha()
        }
    }

    return (
        <>
        <TitleBar/>
        <NavBar/>
        <div className="body">
            <SideBar/>
            <div className="content">
                <div className="sitepage">
                    <span className="sitepage-title">{i18n.navbar.login}</span>
                    <Link to="/signup">
                        <span className="sitepage-link-clickable">{i18n.pages.login.signupText} {i18n.pages.login.signupText2}</span>
                    </Link>
                    <div className="sitepage-row">
                        <span className="sitepage-text">{i18n.labels.username}:</span>
                        <input className="sitepage-input" type="text" spellCheck={false} value={username} readOnly={reauthenticate && Boolean(session.username)} onChange={(event) => setUsername(event.target.value)} onKeyDown={(event) => event.key === "Enter" ? login() : null}/>
                    </div>
                    <div className="sitepage-row">
                        <span className="sitepage-text">{i18n.labels.password}:</span>
                        <div className="sitepage-pass">
                            {showPassword ?
                            <HideIcon className="sitepage-pass-show" onClick={() => setShowPassword((prev) => !prev)}/> :
                            <ShowIcon className="sitepage-pass-show" onClick={() => setShowPassword((prev) => !prev)}/>}
                            <input className="sitepage-pass-input" type={showPassword ? "text" : "password"} spellCheck={false} value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => event.key === "Enter" ? login() : null}/>
                        </div>
                    </div>
                    <Link style={{width: "max-content"}} to ="/forgot-password">
                        <span className="sitepage-link-clickable">{i18n.pages.login.forgotText}</span>
                    </Link>
                    <div className="sitepage-row" style={{justifyContent: "center"}}>
                        <img src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha)}`}/>
                        <input className="sitepage-input" type="text" spellCheck={false} value={captchaResponse} onChange={(event) => setCaptchaResponse(event.target.value)} onKeyDown={(event) => event.key === "Enter" ? login() : null}/>
                    </div>
                    {error ? <div className="sitepage-validation-container"><span className="sitepage-validation" ref={errorRef}></span></div> : null}
                    <div className="sitepage-button-container">
                        <button className="sitepage-button" onClick={() => login()}>{i18n.navbar.login}</button>
                    </div>
                </div>
                <Footer/>
            </div>
        </div>
        </>
    )
}

export default LoginPage