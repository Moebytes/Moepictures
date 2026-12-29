/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import MP4Box from "mp4box"

interface VideoTrack {
    id: number
    codec: string
    track_height: number
    track_width: number
}

interface Sample {
    is_sync: boolean
    cts: number
    duration: number
    data: Uint8Array<ArrayBuffer>
}

type ChunkHandler = (chunk: EncodedVideoChunk) => void

class MP4Source {
    public file = MP4Box.createFile()
    private info = new Promise<{videoTracks: VideoTrack[]}>((resolve) => {
        this.file.onReady = resolve
    })
    private onChunk!: ChunkHandler

    constructor(uri: string) {
        this.file.onError = console.error.bind(console)
        this.file.onSamples = this.onSamples
        this.load(uri)
    }

    private load = async (uri: string) => {
        const response = await fetch(uri)
        const reader = response.body!.getReader()
        let offset = 0
        while (true) {
            const {done, value} = await reader.read()
            if (done) break
            const buffer = Object.assign(value.buffer, {fileStart: offset})
            offset += buffer.byteLength
            this.file.appendBuffer(buffer)
        }
        this.file.flush()
    }

    public getInfo = () => this.info

    public getAvccBox = () => {
        return this.file.moov.traks[0].mdia.minf.stbl.stsd.entries[0].avcC
    }

    public start = (track: VideoTrack, onChunk: ChunkHandler) => {
        this.onChunk = onChunk
        this.file.setExtractionOptions(track.id)
        this.file.start()
    }

    private onSamples = (trackID: number, ref: unknown, samples: Sample[]) => {
        for (const sample of samples) {
            this.onChunk(new EncodedVideoChunk({
                type: sample.is_sync ? "key" : "delta",
                timestamp: sample.cts,
                duration: sample.duration,
                data: sample.data
            }))
        }
    }
}

class Writer {
    public data: Uint8Array<ArrayBuffer>
    public idx = 0
    public size: number

    constructor(size: number) {
        this.data = new Uint8Array(size)
        this.size = size
    }

    getData = () => {
        if (this.idx !== this.size) throw "Mismatch between size reserved and sized used"
        return this.data.slice(0, this.idx)
    }

    writeUint8 = (value: number) => {
        this.data[this.idx++] = value
    }

    writeUint16 = (value: number) => {
        this.writeUint8(value >> 8)
        this.writeUint8(value)
    }

    writeUint8Array = (value: Uint8Array) => {
        this.data.set(value, this.idx)
        this.idx += value.length
    }
}

export default class MP4Demuxer {
    public source: MP4Source
    public track!: VideoTrack

    constructor(uri: string) {
        this.source = new MP4Source(uri)
    }

    getExtradata = (avccBox: any) => {
        let size = 7
        for (const entry of avccBox.SPS) size += 2 + entry.length
        for (const entry of avccBox.PPS) size += 2 + entry.length
        const writer = new Writer(size)
        writer.writeUint8(avccBox.configurationVersion)
        writer.writeUint8(avccBox.AVCProfileIndication)
        writer.writeUint8(avccBox.profile_compatibility)
        writer.writeUint8(avccBox.AVCLevelIndication)
        writer.writeUint8(avccBox.lengthSizeMinusOne + (63 << 2))

        writer.writeUint8(avccBox.nb_SPS_nalus + (7 << 5))
        for (const entry of avccBox.SPS) {
            writer.writeUint16(entry.length)
            writer.writeUint8Array(entry.nalu)
        }

        writer.writeUint8(avccBox.nb_PPS_nalus)
        for (const entry of avccBox.PPS) {
            writer.writeUint16(entry.length)
            writer.writeUint8Array(entry.nalu)
        }
        return writer.getData()
    }

    getConfig = async () => {
        const info = await this.source.getInfo()
        this.track = info.videoTracks[0]
        return {
            codec: this.track.codec,
            codedHeight: this.track.track_height,
            codedWidth: this.track.track_width,
            description: this.getExtradata(this.source.getAvccBox())
        }
    }

    start = (onChunk: ChunkHandler) => {
        this.source.start(this.track, onChunk)
    }
}