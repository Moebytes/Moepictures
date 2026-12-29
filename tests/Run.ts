/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 * Moepictures - A cute and moe anime image board ❤          *
 * Copyright © 2026 Moebytes <moebytes.com>                  *
 * Licensed under CC BY-NC 4.0. See license.txt for details. *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

import {execFileSync, spawn} from "child_process"
import {randomBytes} from "crypto"
import {once} from "events"
import {chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync} from "fs"
import {createServer} from "net"
import {join, resolve} from "path"
import {rspack} from "@rsbuild/core"
import nodeExternals from "webpack-node-externals"

const build = async (output: string) => {
    const compiler = rspack({
        mode: "development",
        target: "node",
        devtool: "inline-source-map",
        entry: "./tests/Server.ts",
        output: {path: output, filename: "backend.cjs", library: {type: "commonjs2"}},
        optimization: {nodeEnv: "test"},
        externals: [nodeExternals({allowlist: ["@ffmpeg/util", "dotenv/config"]})],
        resolve: {
            extensions: [".ts", ".tsx", ".js", ".json"],
            alias: {
                // Keep local credentials and the client rendering entry out of the API worker.
                "dotenv/config$": false,
                "./rsbuild.client.ts$": false,
                "./App$": false,
                "../structures/Encryption$": resolve("structures/Encryption.example.ts"),
                "./structures/Encryption$": resolve("structures/Encryption.example.ts"),
                "../structures/Decryption$": resolve("structures/Decryption.example.ts")
            }
        },
        module: {rules: [
            {test: /\.tsx?$/, loader: "builtin:swc-loader", options: {
                jsc: {parser: {syntax: "typescript", tsx: true}, target: "es2022", transform: {react: {runtime: "automatic"}}}
            }},
            {test: /\.(sql|txt|svg)$/, type: "asset/source"},
            {test: /\.(jpg|png|ttf|gif|webp|woff2?)$/, type: "asset/resource"}
        ]}
    })
    await new Promise<void>((done, fail) => compiler.run((error, stats) => {
        compiler.close(() => {
            if (error) return fail(error)
            if (stats!.hasErrors()) return fail(new Error(stats!.toString({all: false, errors: true})))
            done()
        })
    }))
}

const freePort = async () => {
    const socket = createServer().listen(0, "127.0.0.1")
    await once(socket, "listening")
    const {port} = socket.address() as import("net").AddressInfo
    socket.close()
    await once(socket, "close")
    return port
}

const secret = () => randomBytes(32).toString("hex")
const args = process.argv.slice(2)
const frontend = args.includes("--frontend")
const withRedis = !args.includes("--no-redis")
const bin = execFileSync("pg_config", ["--bindir"], {encoding: "utf8"}).trim()
mkdirSync("build", {recursive: true})
const output = mkdtempSync(resolve("build/integration-"))
const tmp = mkdtempSync("/tmp/moepictures-")
const cluster = join(tmp, "pg")
const pg = (tool: string, ...args: string[]) => execFileSync(join(bin, tool), ["-D", cluster, ...args], {
    env: {PATH: process.env.PATH, LC_ALL: "C"}, stdio: ["ignore", "ignore", "inherit"]
})
let started = false
let redis: ReturnType<typeof spawn> | undefined
let worker: ReturnType<typeof spawn> | undefined
for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.on(signal, () => worker?.kill(signal))
}

try {
    await build(output)
    if (frontend) {
        const {buildClient} = await import("./frontend/Build.ts")
        await buildClient(join(output, "client"))
    }
    pg("initdb", "-U", "tester", "-A", "trust", "-E", "UTF8", "--no-locale")
    pg("pg_ctl", "-l", join(tmp, "postgres.log"), "-o", `-F -k ${tmp} -c listen_addresses=''`, "-w", "start")
    started = true
    const models = join(output, "model-fixture.ts")
    copyFileSync("tests/backend/ModelFixture.ts", models)
    chmodSync(models, 0o700)
    for (const python of ["python3", "python3.11"]) symlinkSync(models, join(output, python))
    const env: NodeJS.ProcessEnv = {
        FORCE_COLOR: process.env.FORCE_COLOR, NO_COLOR: process.env.NO_COLOR, PATH: output + ":" + process.env.PATH, HOME: tmp, TMPDIR: tmp, TZ: "UTC", NODE_ENV: "test",
        SAUCENAO_KEY: "test", DANBOORU_API_KEY: "?api_key=test",
        TESTING: "yes", LOCAL_DATABASE: "yes", LOCAL_FILES: "yes", COOKIE_SECRET: secret(),
        GOOGLE_CLIENT_EMAIL: "billing@example.org", SECRET_KEY: secret(), EMAIL_VERIFICATION: "no", TEST_BUILD: output,
        CHROME_PATH: process.env.CHROME_PATH, REDIS: withRedis ? "on" : "off",
        MOEPICTURES_LOCAL: join(tmp, "media"), MOEPICTURES_LOCAL_R18: join(tmp, "restricted"),
        MOEPICTURES_LOCAL_UNVERIFIED: join(tmp, "pending")
    }
    for (const prefix of ["PG_", "PG_LOCAL_"]) {
        for (const [key, value] of Object.entries({HOST: tmp, PORT: "5432", DATABASE: "postgres", USER: "tester", PASSWORD: secret()})) {
            env[prefix + key] = value
        }
    }
    if (withRedis) {
        const port = await freePort()
        const password = secret()
        env.LOCAL_REDIS_URL = `redis://:${password}@127.0.0.1:${port}`
        redis = spawn("redis-server", ["--bind", "127.0.0.1", "--port", String(port), "--dir", tmp,
            "--save", "", "--appendonly", "no", "--requirepass", password], {stdio: ["ignore", "pipe", "inherit"]})
        await new Promise<void>((done, fail) => {
            redis!.once("error", fail)
            redis!.once("exit", () => fail(new Error("Redis failed to start")))
            redis!.stdout!.on("data", (data) => {
                if (data.toString().includes("Ready to accept connections")) done()
            })
        })
    }
    worker = spawn(process.execPath, ["--enable-source-maps", "--test", "--test-force-exit",
        ...args.filter((arg) => !["--no-redis", "--frontend"].includes(arg)),
        "--test-reporter=./tests/Reporter.ts", frontend ? "tests/frontend/Index.ts" : "tests/backend/Index.ts"], {env, stdio: "inherit"})
    const [status] = await once(worker, "exit")
    process.exitCode = status ?? 1
} finally {
    if (redis?.pid && redis.exitCode === null && redis.kill()) await once(redis, "exit")
    if (started) pg("pg_ctl", "-m", "fast", "-w", "stop")
    rmSync(tmp, {recursive: true})
    rmSync(output, {recursive: true})
}