/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import AnimationFunctions from "./AnimationFunctions"
import AttestFunctions from "./AttestFunctions"
import AudioFunctions from "./AudioFunctions"
import ByteFunctions from "./ByteFunctions"
import CacheFunctions from "./CacheFunctions"
import ColorFunctions from "./ColorFunctions"
import CompareFunctions from "./CompareFunctions"
import ConfigFunctions from "./ConfigFunctions"
import CryptoFunctions from "./CryptoFunctions"
import DateFunctions from "./DateFunctions"
import DOMFunctions from "./DOMFunctions"
import FileFunctions from "./FileFunctions"
import GazeFunctions from "./GazeFunctions"
import HTTPFunctions from "./HTTPFunctions"
import ImageFunctions from "./ImageFunctions"
import JSXFunctions from "./JSXFunctions"
import LinkFunctions from "./LinkFunctions"
import ModelFunctions from "./ModelFunctions"
import NativeFunctions from "./NativeFunctions"
import PostFunctions from "./PostFunctions"
import RenderFunctions from "./RenderFunctions"
import ShaderFunctions from "./ShaderFunctions"
import TagFunctions from "./TagFunctions"
import UtilFunctions from "./UtilFunctions"
import ValidationFunctions from "./ValidationFunctions"
import VideoFunctions from "./VideoFunctions"
import {PostRating, Post} from "../types/Types"

export default class Functions {
    public static anim = AnimationFunctions
    public static attest = AttestFunctions
    public static audio = AudioFunctions
    public static byte = ByteFunctions
    public static cache = CacheFunctions
    public static color = ColorFunctions
    public static compare = CompareFunctions
    public static config = ConfigFunctions
    public static crypto = CryptoFunctions
    public static date = DateFunctions
    public static dom = DOMFunctions
    public static file = FileFunctions
    public static gaze = GazeFunctions
    public static http = HTTPFunctions
    public static image = ImageFunctions
    public static jsx = JSXFunctions
    public static link = LinkFunctions
    public static model = ModelFunctions
    public static native = NativeFunctions
    public static post = PostFunctions
    public static render = RenderFunctions
    public static shader = ShaderFunctions
    public static tag = TagFunctions
    public static util = UtilFunctions
    public static validation = ValidationFunctions
    public static video = VideoFunctions

    public static timeout = (ms: number) => {
        return new Promise((resolve) => setTimeout(resolve, ms))
    }

    public static multiTrim = (str: string) => {
        return str.replace(/^\s+/gm, "").replace(/\s+$/gm, "").replace(/newline/g, " ")
    }

    public static r18 = () => {
        return "lewd" as PostRating
    }

    public static r17 = () => {
        return "erotic" as PostRating
    }

    public static r15 = () => {
        return "sexy" as PostRating
    }

    public static r13 = () => {
        return "cute" as PostRating
    }

    public static highestRating = (rating: PostRating, compareRating: PostRating) => {
        const ratings = [Functions.r13(), Functions.r15(), Functions.r17(), Functions.r18()]
        return ratings.indexOf(rating) >= ratings.indexOf(compareRating) ? rating : compareRating
    }

    public static reduceHighestRating = (posts: Post[]) => {
        if (!posts?.length) return Functions.r13()
        return posts.map((p) => p.rating).reduce((highest, current) => Functions.highestRating(highest, current))
    }
}