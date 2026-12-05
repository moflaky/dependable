/**
 * Hand-picked sets of packages people genuinely choose between. Search can't tell an
 * alternative from a dependency (chalk's top keyword matches are its own internals),
 * so for the categories most people check, a person decides. Order is a rough
 * "most likely to be considered" ranking; the first entries are suggested first.
 */
export interface AlternativeGroup {
  /** Plural noun phrase, read as "Other {label}". */
  label: string;
  packages: readonly string[];
}

export const ALTERNATIVE_GROUPS: readonly AlternativeGroup[] = [
  {
    label: "schema validators",
    packages: [
      "zod",
      "valibot",
      "yup",
      "joi",
      "arktype",
      "@sinclair/typebox",
      "superstruct",
      "ajv",
    ],
  },
  { label: "date libraries", packages: ["date-fns", "dayjs", "luxon", "moment", "@js-joda/core"] },
  {
    label: "HTTP clients",
    packages: ["axios", "ky", "ofetch", "got", "undici", "node-fetch", "superagent"],
  },
  {
    label: "web frameworks",
    packages: ["express", "fastify", "hono", "koa", "@nestjs/core", "@hapi/hapi", "polka"],
  },
  { label: "test runners", packages: ["vitest", "jest", "mocha", "ava", "jasmine", "uvu"] },
  {
    label: "terminal colour libraries",
    packages: ["chalk", "picocolors", "kleur", "colorette", "ansi-colors", "kolorist"],
  },
  {
    label: "utility libraries",
    packages: ["lodash", "es-toolkit", "remeda", "radash", "ramda", "underscore"],
  },
  {
    label: "ID generators",
    packages: ["uuid", "nanoid", "@paralleldrive/cuid2", "ulid", "short-uuid"],
  },
  {
    label: "React form libraries",
    packages: ["react-hook-form", "@tanstack/react-form", "formik", "react-final-form"],
  },
  {
    label: "React data-fetching libraries",
    packages: ["@tanstack/react-query", "swr", "@apollo/client", "urql"],
  },
  {
    label: "state managers",
    packages: ["zustand", "@reduxjs/toolkit", "jotai", "mobx", "valtio", "redux", "recoil"],
  },
  {
    label: "ORMs and query builders",
    packages: [
      "prisma",
      "drizzle-orm",
      "kysely",
      "typeorm",
      "sequelize",
      "knex",
      "@mikro-orm/core",
      "objection",
    ],
  },
  {
    label: "bundlers",
    packages: ["vite", "esbuild", "rollup", "webpack", "@rspack/core", "tsup", "parcel"],
  },
  { label: "loggers", packages: ["pino", "winston", "consola", "bunyan", "loglevel", "signale"] },
  {
    label: "CLI argument parsers",
    packages: ["commander", "yargs", "cac", "citty", "minimist", "meow", "arg"],
  },
  {
    label: "Markdown parsers",
    packages: ["marked", "markdown-it", "remark", "micromark", "showdown", "snarkdown"],
  },
  {
    label: "template engines",
    packages: ["handlebars", "ejs", "nunjucks", "pug", "eta", "liquidjs", "mustache"],
  },
  { label: "WebSocket libraries", packages: ["ws", "socket.io", "sockjs", "faye-websocket"] },
  {
    label: "i18n libraries",
    packages: ["i18next", "react-intl", "next-intl", "@lingui/core", "typesafe-i18n"],
  },
  {
    label: "charting libraries",
    packages: ["chart.js", "recharts", "echarts", "d3", "apexcharts", "victory", "highcharts"],
  },
  {
    label: "animation libraries",
    packages: ["motion", "framer-motion", "gsap", "animejs", "@react-spring/web"],
  },
  { label: "linters", packages: ["eslint", "@biomejs/biome", "oxlint", "standard", "xo"] },
  { label: "formatters", packages: ["prettier", "@biomejs/biome", "dprint"] },
  {
    label: "environment variable loaders",
    packages: ["dotenv", "@dotenvx/dotenvx", "env-var", "@t3-oss/env-core", "dotenv-flow"],
  },
  { label: "password hashers", packages: ["bcrypt", "bcryptjs", "argon2", "@node-rs/argon2"] },
  { label: "event emitters", packages: ["eventemitter3", "mitt", "nanoevents", "emittery"] },
  { label: "file watchers", packages: ["chokidar", "@parcel/watcher", "node-watch"] },
  { label: "glob matchers", packages: ["fast-glob", "tinyglobby", "glob", "globby"] },
  {
    label: "email senders",
    packages: ["nodemailer", "resend", "@sendgrid/mail", "postmark", "mailgun.js"],
  },
  { label: "image processors", packages: ["sharp", "jimp", "@napi-rs/image", "gm"] },
  {
    label: "multipart upload parsers",
    packages: ["multer", "busboy", "formidable", "@fastify/multipart"],
  },
  {
    label: "rate limiters",
    packages: ["express-rate-limit", "rate-limiter-flexible", "@upstash/ratelimit"],
  },
  {
    label: "auth libraries",
    packages: ["better-auth", "next-auth", "@auth/core", "passport", "lucia"],
  },
  { label: "query string parsers", packages: ["qs", "query-string"] },
  { label: "class name utilities", packages: ["clsx", "classnames"] },
  {
    label: "browser automation tools",
    packages: ["playwright", "puppeteer", "selenium-webdriver"],
  },
  {
    label: "HTML parsers",
    packages: ["cheerio", "htmlparser2", "node-html-parser", "linkedom", "jsdom"],
  },
  { label: "CSV parsers", packages: ["papaparse", "csv-parse", "fast-csv", "d3-dsv"] },
  {
    label: "concurrency limiters",
    packages: ["p-limit", "p-queue", "bottleneck", "async", "@henrygd/queue", "throat"],
  },
  { label: "auto-restart tools", packages: ["nodemon", "ts-node-dev", "node-dev"] },
  { label: "TypeScript runners", packages: ["tsx", "ts-node", "@swc-node/register"] },
];
