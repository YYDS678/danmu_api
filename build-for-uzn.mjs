// =====================
// build-for-uzn.mjs - UZN app 单文件打包脚本
// 使用 esbuild 把 danmu_api/server.js 及其全部依赖打包成单个可直接运行的 dist/danmu_api_server.cjs
// =====================

import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev =
    process.argv.includes('--dbg') || process.env.NODE_ENV === 'development';

const ENTRY = path.join(__dirname, 'danmu_api', 'server.js');
const SRC_DIR = path.join(__dirname, 'danmu_api');
const DIST_DIR = path.join(__dirname, 'dist');
const OUTFILE = path.join(DIST_DIR, 'danmu_api_server.cjs');
const README_PATH = path.join(__dirname, 'README.md');

const UZN_README_START = '<!-- UZN-USAGE-START -->';
const UZN_README_END = '<!-- UZN-USAGE-END -->';
const UZN_README_BLOCK = `${UZN_README_START}
## UZN App 使用说明（本地弹幕服务）

> 本仓库为 [huangxd-/danmu_api](https://github.com/huangxd-/danmu_api) 的 UZN 专用自动构建分支，已针对移动端内置 Node.js 做裁剪与兼容优化（仅保留 \`dan-any\` Lite 纯 JS 引擎，兼容无 ICU 的 Node 18+），每次同步上游或推送 \`main\` 后都会自动打包并覆盖更新到固定的 [\`latest\` Release](https://github.com/YYDS678/danmu_api/releases/tag/latest)。

### 快速配置（网络订阅源）

1. 复制下方订阅链接：
   \`\`\`
   https://github.com/YYDS678/danmu_api/releases/download/latest/danmu_api_server.cjs.md5
   \`\`\`
2. 打开 UZN App 的「弹幕服务」页面，选择「本地服务」
3. 选择「网络订阅源」
4. 粘贴上述订阅链接并保存即可（App 会自动比对 \`.md5\` 检测并拉取最新版本）

### 发布产物说明

- [\`danmu_api_server.cjs\`](https://github.com/YYDS678/danmu_api/releases/download/latest/danmu_api_server.cjs)：UZN 专用单文件服务端主程序
- [\`danmu_api_server.cjs.md5\`](https://github.com/YYDS678/danmu_api/releases/download/latest/danmu_api_server.cjs.md5)：主程序 MD5 校验文件，用于网络订阅源自动检测更新

---
${UZN_README_END}`;

function injectUznReadme() {
    if (!fs.existsSync(README_PATH)) return;
    const raw = fs.readFileSync(README_PATH, 'utf8');
    const blockRegex = new RegExp(
        `${UZN_README_START}[\\s\\S]*?${UZN_README_END}\\r?\\n*`
    );
    const next = blockRegex.test(raw)
        ? raw.replace(blockRegex, `${UZN_README_BLOCK}\n\n`)
        : `${UZN_README_BLOCK}\n\n${raw}`;
    if (next !== raw) {
        fs.writeFileSync(README_PATH, next, 'utf8');
        console.log('[build] 已动态更新 README.md 顶部的 UZN 使用说明');
    } else {
        console.log('[build] README.md 顶部的 UZN 使用说明已是最新');
    }
}

// banner 注入的变量名：打包后 import.meta.url 的替代品（CJS 下 import.meta 为空）
const BUNDLE_FILE_URL_VAR = '__bundle_file_url';

// 兼容无 ICU 编译的 Node.js 18（例如简化版 nodejs-mobile）：
// @dan-uni/dan-any 在模块顶层会调用 new TextDecoder("utf-8", { fatal: true, ... })，
// 无 ICU 的 Node 18 会直接抛出 `"fatal" option is not supported on Node.js compiled without ICU`。
// 此垫片在支持 ICU 的环境下零开销跳过；仅当探测到 fatal 不受支持时才包装 TextDecoder 并补齐 UTF-8 严格校验。
const NO_ICU_TEXT_DECODER_SHIM = `(function(){try{new TextDecoder("utf-8",{fatal:true});return;}catch(_){}var O=globalThis.TextDecoder;if(typeof O!=="function")return;function ok(b){for(var i=0,n=b.length;i<n;){var c=b[i];if(c<0x80){i++;continue;}if(c>=0xC2&&c<=0xDF){if(i+1>=n||(b[i+1]&0xC0)!==0x80)return false;i+=2;continue;}if(c>=0xE0&&c<=0xEF){if(i+2>=n)return false;var b1=b[i+1],b2=b[i+2];if((b1&0xC0)!==0x80||(b2&0xC0)!==0x80)return false;if((c===0xE0&&b1<0xA0)||(c===0xED&&b1>=0xA0))return false;i+=3;continue;}if(c>=0xF0&&c<=0xF4){if(i+3>=n)return false;var x1=b[i+1],x2=b[i+2],x3=b[i+3];if((x1&0xC0)!==0x80||(x2&0xC0)!==0x80||(x3&0xC0)!==0x80)return false;if((c===0xF0&&x1<0x90)||(c===0xF4&&x1>=0x90))return false;i+=4;continue;}return false;}return true;}function W(l,o){var f=!!(o&&o.fatal),opt=o?Object.assign({},o,{fatal:false}):o;this._d=new O(l,opt);this._f=f;}W.prototype.decode=function(inp,opt){if(this._f&&inp!=null){var u=ArrayBuffer.isView(inp)?new Uint8Array(inp.buffer,inp.byteOffset,inp.byteLength):(inp instanceof ArrayBuffer?new Uint8Array(inp):null);if(u&&!ok(u))throw new TypeError("Invalid UTF-8");}return this._d.decode(inp,opt);};Object.defineProperty(W.prototype,"encoding",{get:function(){return this._d.encoding;}});Object.defineProperty(W.prototype,"fatal",{get:function(){return this._f;}});Object.defineProperty(W.prototype,"ignoreBOM",{get:function(){return this._d.ignoreBOM;}});globalThis.TextDecoder=W;})();`;

// ----------------------------------------------------------------------------
// 工具：执行字符串替换并断言命中次数（防止源码演进后正则静默失效）
// ----------------------------------------------------------------------------
function replaceAndAssert(contents, pattern, replacement, label, { minCount = 1 } = {}) {
    let count = 0;
    const next = contents.replace(pattern, (...args) => {
        count += 1;
        return replacement;
    });
    if (count < minCount) {
        throw new Error(
            `[build] 替换断言失败：${label} 期望至少命中 ${minCount} 次，实际 ${count} 次。\n` +
            `可能是源码已变更，请检查 build-for-uzn.mjs 中的正则。`
        );
    }
    return next;
}

// ----------------------------------------------------------------------------
// Plugin 1: stubEsmShim
// 把 esm-shim.cjs 的 side-effect import 置空。
// 打包后代码已统一为 CJS，运行时不再需要 ESM/CJS 兼容 hook。
// ----------------------------------------------------------------------------
function stubEsmShim() {
    return {
        name: 'stub-esm-shim',
        setup(build) {
            build.onResolve({ filter: /esm-shim\.cjs$/ }, () => ({
                path: 'stub',
                namespace: 'esm-shim-stub',
            }));
            build.onLoad({ filter: /.*/, namespace: 'esm-shim-stub' }, () => ({
                contents: '// esm-shim stubbed by build-for-uzn.mjs (bundled CJS 不再需要运行时 ESM hook)',
                loader: 'js',
            }));
        },
    };
}

// ----------------------------------------------------------------------------
// Plugin 1.5: slimDanAny
// UZN 移动端单文件打包裁剪：仅保留 @dan-uni/dan-any Lite（纯 JS，~40 KB），
// 拦截 Full 引擎（39 个 MoonBit 独立 adapter + core，约 16 MB）与 @ani-uni/dan-any（WASM，
// 单文件产物不含 .wasm 资产），大幅降低产物体积与移动端 V8 启动内存占用。
// ----------------------------------------------------------------------------
function slimDanAny() {
    const stubFullMsg = 'dan-any Full/WASM 后端已在 UZN 裁剪版构建中禁用，仅使用 Lite JS 引擎';
    return {
        name: 'slim-dan-any',
        setup(build) {
            // 1) @dan-uni/dan-any/lazy：保留 selectAdapterIdsForFilename，清空 Full loaders
            build.onResolve({ filter: /^@dan-uni\/dan-any\/lazy$/ }, () => ({
                path: '@dan-uni/dan-any/lazy',
                namespace: 'dan-any-slim-lazy',
            }));
            build.onLoad({ filter: /.*/, namespace: 'dan-any-slim-lazy' }, () => ({
                contents: `
import { adapterCatalog } from '@dan-uni/dan-any/adapters/catalog';
export const ADAPTER_LOADERS = {};
export const PLUGIN_LOADERS = {};
export function selectAdapterIdsForFilename(filename = '') {
  const lower = String(filename || '').toLowerCase().replace(/\\.(?:gz|zz|z|br)$/, '');
  const matched = adapterCatalog.filter(e => e.extensions.some(ext => ext && lower.endsWith(ext.toLowerCase())));
  return (matched.length > 0 ? matched : adapterCatalog).map(e => e.adapterId);
}
`,
                resolveDir: __dirname,
                loader: 'js',
            }));

            // 2) @dan-uni/dan-any（Full 入口）、@dan-uni/dan-any/gen/*、@ani-uni/dan-any（WASM 全部入口）
            build.onResolve(
                { filter: /^(?:@dan-uni\/dan-any(?:\/gen\/.*)?|@ani-uni\/dan-any(?:\/.*)?)$/ },
                (args) => ({
                    path: args.path,
                    namespace: 'dan-any-slim-disabled',
                })
            );
            build.onLoad({ filter: /.*/, namespace: 'dan-any-slim-disabled' }, () => ({
                contents: `
const err = () => { throw new Error(${JSON.stringify(stubFullMsg)}); };
export const createClient = err;
export const createLiteClient = err;
export default {};
`,
                loader: 'js',
            }));
        },
    };
}

// ----------------------------------------------------------------------------
// Plugin 2: rewriteSources
// 统一改写项目源码（仅 danmu_api/ 下，不动 node_modules），解决三类 CJS 打包兼容问题：
//   (A) import.meta.url 在 CJS 输出下为空 -> 替换为 banner 注入的 __bundle_file_url
//   (B) node-handler.js: 打包后 __dirname 塌缩到 dist/，config 路径需从 ../../../config 改为 ../config
//   (C) cache-util.js: getDirname() 在 CJS 下命中 __dirname 分支，强制走 process.cwd() fallback
//   (D) handler-factory.js: 拼接路径动态 import 无法被 esbuild 静态分析，改写字面量
//   (E) server.js: top-level await 在 CJS 输出下不受支持；且 esm-shim 已被 stub，
//       loadNodeFetch 预加载分支在打包产物中不可达，直接移除
// ----------------------------------------------------------------------------
function rewriteSources() {
    return {
        name: 'rewrite-sources',
        setup(build) {
            build.onLoad({ filter: /\.js$/ }, async (args) => {
                // 只处理项目源码，node_modules 原样放行
                if (!args.path.startsWith(SRC_DIR)) return undefined;

                let contents = await fs.promises.readFile(args.path, 'utf8');
                let changed = false;

                // (A) 通用：import.meta.url -> __bundle_file_url
                if (contents.includes('import.meta.url')) {
                    contents = contents.replace(
                        /\bimport\.meta\.url\b/g,
                        BUNDLE_FILE_URL_VAR
                    );
                    changed = true;
                }

                // (B) node-handler.js: config 路径深度调整
                //     B1: delEnv 的完整 .env 路径；B2: updateConfigValue 的 config 目录路径
                //     （B2 要求 'config' 后紧跟右括号，不会误匹配 B1 的五参数形状）
                if (args.path.endsWith('node-handler.js')) {
                    contents = replaceAndAssert(
                        contents,
                        /path\.join\(\s*__dirname\s*,\s*(['"])\.\.\1\s*,\s*(['"])\.\.\2\s*,\s*(['"])\.\.\3\s*,\s*(['"])config\4\s*,\s*(['"])\.env\5\s*\)/g,
                        `path.join(__dirname, '..', 'config', '.env')`,
                        'node-handler.js config .env 路径',
                        { minCount: 1 }
                    );
                    contents = replaceAndAssert(
                        contents,
                        /path\.join\(\s*__dirname\s*,\s*(['"])\.\.\1\s*,\s*(['"])\.\.\2\s*,\s*(['"])\.\.\3\s*,\s*(['"])config\4\s*\)/g,
                        `path.join(__dirname, '..', 'config')`,
                        'node-handler.js config 目录路径',
                        { minCount: 1 }
                    );
                    changed = true;
                }

                // (C) cache-util.js: getDirname() 去掉 __dirname 分支，恒返回 fallback
                if (args.path.endsWith('cache-util.js')) {
                    contents = replaceAndAssert(
                        contents,
                        /export function getDirname\(\)\s*\{[\s\S]*?return path\.join\(process\.cwd\(\),\s*(['"])danmu_api\1,\s*(['"])utils\2\);\s*\}/,
                        `export function getDirname() {\n  return path.join(process.cwd(), 'danmu_api', 'utils');\n}`,
                        'cache-util.js getDirname',
                        { minCount: 1 }
                    );
                    changed = true;
                }

                // (D) handler-factory.js: 拼接 import -> 字面量 import
                if (args.path.endsWith('handler-factory.js')) {
                    contents = replaceAndAssert(
                        contents,
                        // 匹配 import(['./node-handler', '.js'].join('')) —— 三个字符串用同一引号风格
                        /import\(\s*\[\s*(['"])\.\/node-handler\1\s*,\s*\1\.js\1\s*\]\s*\.\s*join\(\s*\1\1\s*\)\s*\)/g,
                        `import('./node-handler.js')`,
                        'handler-factory.js 拼接 import',
                        { minCount: 1 }
                    );
                    changed = true;
                }

                // (E) server.js: 移除 loadNodeFetch 预加载的 top-level await（CJS 不支持；
                //     且 esm-shim 已被 stub，该分支在打包产物中本就不可达）
                if (args.path.endsWith('server.js')) {
                    contents = replaceAndAssert(
                        contents,
                        /if \(typeof global\.loadNodeFetch === 'function'\) \{\s*await global\.loadNodeFetch\(\);\s*\}/,
                        '/* loadNodeFetch 预加载已由 build-for-uzn.mjs 移除（esm-shim 被 stub，该分支不可达） */',
                        'server.js loadNodeFetch top-level await',
                        { minCount: 1 }
                    );
                    changed = true;
                }

                // (F) dan-any.js: UZN 裁剪版强制走 Lite + JS 后端，禁用后台 Full 升级
                if (args.path.endsWith('dan-any.js')) {
                    contents = replaceAndAssert(
                        contents,
                        /export function resolveEffectiveDanAnyMode\([\s\S]*?\n\}/,
                        `export function resolveEffectiveDanAnyMode() {\n  return 'lite';\n}`,
                        'dan-any.js resolveEffectiveDanAnyMode',
                        { minCount: 1 }
                    );
                    contents = replaceAndAssert(
                        contents,
                        /export function shouldAllowBackgroundFullUpgrade\([\s\S]*?\n\}/,
                        `export function shouldAllowBackgroundFullUpgrade() {\n  return false;\n}`,
                        'dan-any.js shouldAllowBackgroundFullUpgrade',
                        { minCount: 1 }
                    );
                    contents = replaceAndAssert(
                        contents,
                        /export function selectDanAnyBackend\(\{[\s\S]*?\}\s*=\s*\{\}\)\s*\{[\s\S]*?\n\}/,
                        `export function selectDanAnyBackend() {\n  return 'js';\n}`,
                        'dan-any.js selectDanAnyBackend',
                        { minCount: 1 }
                    );
                    contents = replaceAndAssert(
                        contents,
                        /const mode = options\.mode \|\| session\?\.mode \|\| 'full';/,
                        `const mode = 'lite';`,
                        'dan-any.js importSourceDanAny 强制 lite',
                        { minCount: 1 }
                    );
                    contents = replaceAndAssert(
                        contents,
                        /const mode = options\.mode \|\| getActiveDanAnyMode\(\) \|\| 'full';/,
                        `const mode = 'lite';`,
                        'dan-any.js convertDanAny 强制 lite',
                        { minCount: 1 }
                    );
                    changed = true;
                }

                return changed ? { contents, loader: 'js' } : undefined;
            });
        },
    };
}

// ----------------------------------------------------------------------------
// Plugin 3: genMd5（可选）—— 输出产物 md5，便于发布版本校验
// ----------------------------------------------------------------------------
function genMd5() {
    return {
        name: 'gen-output-md5',
        setup(build) {
            build.onEnd(() => {
                if (!fs.existsSync(OUTFILE)) return;
                const md5 = createHash('md5')
                    .update(fs.readFileSync(OUTFILE))
                    .digest('hex');
                fs.writeFileSync(OUTFILE + '.md5', md5);
                console.log(`[build] md5: ${md5}`);
            });
        },
    };
}

// ----------------------------------------------------------------------------
// 主流程
// ----------------------------------------------------------------------------
async function main() {
    // 清理并重建 dist
    if (fs.existsSync(DIST_DIR)) {
        fs.rmSync(DIST_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(DIST_DIR, { recursive: true });

    const result = await esbuild.build({
        entryPoints: [ENTRY],
        outfile: OUTFILE,
        bundle: true,
        format: 'cjs',
        platform: 'node',
        target: 'node18',
        minify: !isDev,
        sourcemap: isDev ? 'inline' : false,
        treeShaking: true,
        metafile: true,
        write: true,
        logOverride: { 'direct-eval': 'silent' },
        // 在 bundle 顶部注入 import.meta.url 的 CJS 替代品：
        // __filename 由 Node 在 CJS 模块注入，指向 dist/danmu_api_server.cjs 本身
        banner: {
            js: `var ${BUNDLE_FILE_URL_VAR}=require("url").pathToFileURL(__filename).href;${NO_ICU_TEXT_DECODER_SHIM}`,
        },
        plugins: [stubEsmShim(), slimDanAny(), rewriteSources(), genMd5()],
    });

    // 体积护栏：确保未意外打入 dan-any Full/WASM 或 protobuf 依赖
    const allowedDanAnyEntry = /\/dist\/(?:lite\.js|runtime\.js|exports\/lite\/|exports\/adapters\/catalog\/|api-[^/]+\.js|lite-[^/]+\.js|script-convert-[^/]+\.js|watermark-[^/]+\.js|runtime-[^/]+\.js|catalog-[^/]+\.js|rolldown-runtime-[^/]+\.js|ready-[^/]+\.js|io-[^/]+\.js)/;
    const forbiddenInputs = Object.keys(result.metafile.inputs).filter((filename) =>
        /node_modules\/(?:@ani-uni\/dan-any|@bufbuild\/protobuf)\//.test(filename) ||
        (/node_modules\/@dan-uni\/dan-any\//.test(filename) && !allowedDanAnyEntry.test(filename))
    );
    if (forbiddenInputs.length > 0) {
        throw new Error(
            `[build] 裁剪护栏失败：检测到意外打入的 Full/WASM 依赖 (${forbiddenInputs.length} 个):\n` +
            forbiddenInputs.slice(0, 10).join('\n')
        );
    }

    // 输出 metafile 用于体积分析
    fs.writeFileSync(
        path.join(DIST_DIR, 'meta.json'),
        JSON.stringify(result.metafile)
    );

    // 动态在 README.md 顶部插入/更新 UZN 使用说明（幂等）
    injectUznReadme();

    const sizeKb = (fs.statSync(OUTFILE).size / 1024).toFixed(1);
    const sizeMb = (sizeKb / 1024).toFixed(2);
    console.log(`[build] ${isDev ? 'DEV' : 'PROD'} 产物: ${path.relative(__dirname, OUTFILE)} (${sizeKb} KB / ${sizeMb} MB)`);
    console.log('[build] 运行方式: 在项目根目录执行 node dist/danmu_api_server.cjs');
    console.log('[build] 注意: 需从项目根目录运行，以确保 config/.env 与 .cache 路径正确');
}

main().catch((err) => {
    console.error('[build] 打包失败:', err);
    process.exit(1);
});
