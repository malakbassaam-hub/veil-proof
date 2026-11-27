> Current reviewed distribution is published; historical dependency inventory below is unchanged. [Release status](RELEASE-STATUS.md).

# Third-party license and asset audit

Date: 2026-11-20. Inventory from package-lock.json and installed package manifests; regenerate the machine inventory with scripts/repository-audit.mjs. This is an engineering inventory, not an ownership determination.

## Dependencies

All 137 non-dev lockfile entries declare Apache-2.0, MIT, BSD-3-Clause, ISC or 0BSD. The complete lockfile has 177 non-root entries; MPL-2.0 occurs in optional development build-tool packages. No new browser graph or UI dependency was added.

Firebase 13.2.0 / @firebase/ai 3.0.0 remain unchanged. The grpc override uses the patched direct dependency for nested copies. Firebase distribution modules carry Google copyright and Apache notices in their source headers; some packages have no separate LICENSE file. Preserve those headers when distributing bundles.

Full license texts discovered in installed production packages and Vite are retained in THIRD-PARTY-NOTICES.txt. Refer to each package for additional upstream notices and source obligations when distributing development tooling.

| Package | Version | License | Installed |
|---|---|---|---|
| @firebase/ai | 3.0.0 | Apache-2.0 | yes |
| @firebase/analytics | 0.10.25 | Apache-2.0 | yes |
| @firebase/analytics-compat | 0.2.31 | Apache-2.0 | yes |
| @firebase/analytics-types | 0.8.5 | Apache-2.0 | yes |
| @firebase/app | 0.16.5 | Apache-2.0 | yes |
| @firebase/app-check | 0.13.1 | Apache-2.0 | yes |
| @firebase/app-check-compat | 0.4.7 | Apache-2.0 | yes |
| @firebase/app-check-interop-types | 0.3.5 | Apache-2.0 | yes |
| @firebase/app-check-types | 0.5.5 | Apache-2.0 | yes |
| @firebase/app-compat | 0.5.21 | Apache-2.0 | yes |
| @firebase/app-types | 0.9.6 | Apache-2.0 | yes |
| @firebase/auth | 1.13.9 | Apache-2.0 | yes |
| @firebase/auth-compat | 0.6.14 | Apache-2.0 | yes |
| @firebase/auth-interop-types | 0.2.6 | Apache-2.0 | yes |
| @firebase/auth-types | 0.13.2 | Apache-2.0 | yes |
| @firebase/component | 0.7.5 | Apache-2.0 | yes |
| @firebase/crashlytics | 0.1.0 | Apache-2.0 | yes |
| @firebase/data-connect | 0.7.4 | Apache-2.0 | yes |
| @firebase/database | 1.1.5 | Apache-2.0 | yes |
| @firebase/database-compat | 2.1.7 | Apache-2.0 | yes |
| @firebase/database-types | 1.0.22 | Apache-2.0 | yes |
| @firebase/firestore | 4.19.1 | Apache-2.0 | yes |
| @firebase/firestore-compat | 0.4.17 | Apache-2.0 | yes |
| @firebase/firestore-types | 3.0.5 | Apache-2.0 | yes |
| @firebase/functions | 0.14.0 | Apache-2.0 | yes |
| @firebase/functions-compat | 0.5.0 | Apache-2.0 | yes |
| @firebase/functions-types | 0.6.5 | Apache-2.0 | yes |
| @firebase/installations | 0.6.24 | Apache-2.0 | yes |
| @firebase/installations-compat | 0.2.24 | Apache-2.0 | yes |
| @firebase/installations-types | 0.5.5 | Apache-2.0 | yes |
| @firebase/logger | 0.5.2 | Apache-2.0 | yes |
| @firebase/messaging | 0.13.3 | Apache-2.0 | yes |
| @firebase/messaging-compat | 0.2.30 | Apache-2.0 | yes |
| @firebase/messaging-interop-types | 0.2.6 | Apache-2.0 | yes |
| @firebase/performance | 0.7.14 | Apache-2.0 | yes |
| @firebase/performance-compat | 0.2.27 | Apache-2.0 | yes |
| @firebase/performance-types | 0.2.5 | Apache-2.0 | yes |
| @firebase/remote-config | 0.9.3 | Apache-2.0 | yes |
| @firebase/remote-config-compat | 0.2.30 | Apache-2.0 | yes |
| @firebase/remote-config-types | 0.5.2 | Apache-2.0 | yes |
| @firebase/storage | 0.14.6 | Apache-2.0 | yes |
| @firebase/storage-compat | 0.4.6 | Apache-2.0 | yes |
| @firebase/storage-types | 0.8.5 | Apache-2.0 | yes |
| @firebase/util | 1.15.3 | Apache-2.0 | yes |
| @firebase/webchannel-wrapper | 1.0.7 | Apache-2.0 | yes |
| @grpc/grpc-js | 1.14.7 | Apache-2.0 | yes |
| @grpc/proto-loader | 0.8.1 | Apache-2.0 | yes |
| @grpc/proto-loader | 0.7.15 | Apache-2.0 | yes |
| @js-sdsl/ordered-map | 4.4.2 | MIT | yes |
| @opentelemetry/api | 1.9.1 | Apache-2.0 | yes |
| @opentelemetry/api-logs | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/browser-instrumentation | 0.6.0 | Apache-2.0 | yes |
| web-vitals | 5.3.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.10.0 | Apache-2.0 | yes |
| @opentelemetry/exporter-logs-otlp-http | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/exporter-trace-otlp-proto | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/instrumentation | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/instrumentation-document-load | 0.65.0 | Apache-2.0 | yes |
| @opentelemetry/instrumentation-fetch | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace-base | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace-web | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/instrumentation-xml-http-request | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace-base | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace-web | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/otlp-exporter-base | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/otlp-transformer | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.10.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-logs | 0.220.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-metrics | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace-base | 2.10.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace | 2.10.0 | Apache-2.0 | yes |
| @opentelemetry/sdk-trace-web | 2.10.0 | Apache-2.0 | yes |
| @opentelemetry/core | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/resources | 2.9.0 | Apache-2.0 | yes |
| @opentelemetry/semantic-conventions | 1.43.0 | Apache-2.0 | yes |
| @protobufjs/aspromise | 1.1.2 | BSD-3-Clause | yes |
| @protobufjs/base64 | 1.1.2 | BSD-3-Clause | yes |
| @protobufjs/codegen | 2.0.5 | BSD-3-Clause | yes |
| @protobufjs/eventemitter | 1.1.1 | BSD-3-Clause | yes |
| @protobufjs/fetch | 1.1.1 | BSD-3-Clause | yes |
| @protobufjs/float | 1.0.2 | BSD-3-Clause | yes |
| @protobufjs/path | 1.1.2 | BSD-3-Clause | yes |
| @protobufjs/pool | 1.1.0 | BSD-3-Clause | yes |
| @protobufjs/utf8 | 1.1.2 | BSD-3-Clause | yes |
| @types/node | 26.6.6 | MIT | yes |
| ansi-regex | 5.0.1 | MIT | yes |
| ansi-styles | 4.3.0 | MIT | yes |
| cjs-module-lexer | 2.3.0 | MIT | yes |
| cliui | 8.0.1 | ISC | yes |
| color-convert | 2.0.1 | MIT | yes |
| color-name | 1.1.4 | MIT | yes |
| debug | 4.4.3 | MIT | yes |
| emoji-regex | 8.0.0 | MIT | yes |
| es-module-lexer | 3.0.4 | MIT | yes |
| escalade | 3.2.0 | MIT | yes |
| faye-websocket | 0.11.4 | Apache-2.0 | yes |
| firebase | 13.2.0 | Apache-2.0 | yes |
| get-caller-file | 2.0.5 | ISC | yes |
| http-parser-js | 0.5.10 | MIT | yes |
| idb | 7.1.1 | ISC | yes |
| import-in-the-middle | 3.6.0 | Apache-2.0 | yes |
| is-fullwidth-code-point | 3.0.0 | MIT | yes |
| lodash.camelcase | 4.3.0 | MIT | yes |
| long | 5.3.2 | Apache-2.0 | yes |
| module-details-from-path | 1.0.4 | MIT | yes |
| ms | 2.1.3 | MIT | yes |
| protobufjs | 7.6.6 | BSD-3-Clause | yes |
| re2js | 2.10.0 | MIT | yes |
| require-directory | 2.1.1 | MIT | yes |
| require-in-the-middle | 8.0.1 | MIT | yes |
| safe-buffer | 5.2.1 | MIT | yes |
| string-width | 4.2.3 | MIT | yes |
| strip-ansi | 6.0.1 | MIT | yes |
| tslib | 2.9.1 | 0BSD | yes |
| undici-types | 8.9.0 | MIT | yes |
| web-vitals | 4.2.4 | Apache-2.0 | yes |
| websocket-driver | 0.7.5 | Apache-2.0 | yes |
| websocket-extensions | 0.1.4 | Apache-2.0 | yes |
| wrap-ansi | 7.0.0 | MIT | yes |
| y18n | 5.0.8 | ISC | yes |
| yargs | 17.7.3 | MIT | yes |
| yargs-parser | 21.1.1 | ISC | yes |

## Assets

| Asset | Use / evidence | Disposition |
|---|---|---|
| public/veil-proof.svg | Original simple VP geometry created in this recovery | Active favicon; Apache-2.0 |
| public/favicon.svg | Vite template mark; previously active favicon; still copied into the original dist by Vite | Rights unverified; preserve privately, exclude from publication candidate |
| src/assets/vite.svg, src/assets/javascript.svg | Unused starter brand artwork, no retained per-asset license proof | Preserve privately, exclude from publication candidate |
| public/icons.svg | Unused starter/social symbols; Vite still copies this public file into the original dist | Rights unverified; preserve privately, exclude from publication candidate |
| src/assets/hero.png | Pre-existing raster with no retained authorship/license record | Preserved privately; excluded from all public history because rights remain unknown |

The source-history disclosure must retain these facts. Do not claim that the raster or every third-party icon is original or verified MIT artwork. Later authorized sanitized publication excluded these originals; no rights to them are claimed.

November 20 final closeout: the review distribution is prepared as an independent filtered snapshot, with no imported original Git objects. The five unverified graphics and the private planning DOCX are omitted from its tree and history. `public/veil-proof.svg` and the three project UI screenshots are the only approved file assets. No fonts, audio or video files are tracked. The original DOCX has no embedded media but is conservatively kept private. See [asset audit](ASSET-AUDIT.md); closeout originals remain private.
