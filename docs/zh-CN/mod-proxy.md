[English](../mod-proxy.md) | [简体中文](mod-proxy.md)

# Mod proxy

机器可读 API：[OpenAPI 3.1 JSON](../../contract/mod-proxy.openapi.json)。设置服务器 URL 时需包含任何部署前缀。

这是一个面向 GitHub mod release 的直通缓存与 CORS 代理。Web 应用和 CLI 共享其目录，
包括仓库 release、mod manifest、变体摘要、下载数、star 数和证明。

该 proxy 不认证目录或归档的读取者，也不验证发布者签名。
安装客户端在本地验证归档内容并验证 GitHub Actions 证明，仅信任在
`tinkerglass-org` 组织中构建的产物以及由维护者出具的证明（见 [mods](mods.md)）；proxy 只检查
证明结构和 subject 摘要。

它仅从具有 `tinkerglass-mod` 主题的 GitHub 仓库获取 release，并且只提供完整、有效的 mod
release。每次向上游查询 release 之前（包括 blob 恢复），它都会检查仓库的主题；缺少主题
时返回 HTTP 422，并提示在 GitHub 的 About 设置中添加该主题，且不获取或缓存 release 资产。
已缓存的归档仍可离线使用。该主题是一个选择性加入的标签，不是身份验证或发布者验证。

## 运行

```sh
tg mod proxy [--proxy-port=8787] [--host=127.0.0.1] [--proxy-dir=<dir>] [--proxy-config=<file>]
node host/proxy/src/main.ts [--port=8787] [--host=127.0.0.1] [--dir=<dir>] [--config=<file>] [--prefix=<path>]
```

- `tg web --local-proxy` 会随开发服务器一起运行一个（相同的 `--proxy-*` 选项）；普通的 `tg web` 不启动，
  而是将公共 proxy 的 URL，即 [`contract/mod-proxy.json`](../../contract/mod-proxy.json) 中的 `public_url`，作为
  `VITE_TG_MOD_PROXY` 传入。
- 打印 `mod proxy at <url>/repos`。SIGINT/SIGTERM 会取消未完成的上游请求、关闭打开的
  连接（卡住的下载不会延迟退出）、排空刷新并退出 0。
- `tg mod fetch` 和 `tg mod list` 默认使用短生命周期的 proxy。`--mod-proxy=<url>` 将它们
  指向正在运行的 proxy。
- 默认目录：`$XDG_CACHE_HOME/tinkerglass/mods`（未设置或为相对路径时：`~/.cache/tinkerglass/mods`）。
- 默认绑定回环地址。该 proxy 没有客户端认证。任何能访问它的人都可以宣告任意的
  仓库路径、使用配置的 GitHub token 触发对带主题仓库的元数据查询和获取，
  并列出或下载这些 token 可读取的已缓存私有 release。配置了 GitHub token 时启动日志会发出警告。
  请将启用 token 的 proxy 放在受信任网络中；如果私有 release 必须保持私有，请勿将其公开暴露。
- `--prefix` 在某个路径下提供服务；其他所有请求都返回 404 JSON。
- 在代码中：通过 HTTP 使用 `serveProxy()`（`host/proxy/src/server.ts`），或在测试中使用 `createProxy()` 和 `handle(Request)`。`fetch`、
  时钟、env 和 log 均可注入。

## HTTP API

Proxy 响应带有 CORS 头（origin `*`；方法 `GET, HEAD, POST, DELETE, OPTIONS`；允许的请求头 `accept`、
`content-type`、`authorization`、`if-none-match`；暴露的响应头 `content-length, etag, x-mod-tag, x-mod-sha256,
x-mod-release-id, x-mod-asset-id, retry-after`）；`OPTIONS` 返回 204。成功的元数据 GET/HEAD 响应使用
`cache-control: public, max-age=0, s-maxage=60, must-revalidate`：浏览器会重新验证；共享缓存可复用 60
秒。健康检查、错误、宣告、上传和预检响应使用 `cache-control: no-store`；错误为
`{ "error": msg }`。

`<forge>` 是主机。`<path>` 是 owner 加仓库。字面段 `-` 结束它，因此任何仓库名都是
无歧义的。路由仍以主机为键，以便以后添加其他适配器；目前仅支持 `github.com`。
`<tag>` 是稳定的 SemVer tag（可选 `v`，最多 64 个字符）。不接受 `latest` 作为 tag。
带 tag 的宣告要求 release 路径中有 tag；最新版本的宣告使用单独的 `/-/latest` 路由。
以前的 `POST /repos/<forge>/<path>[?tag=<tag>]` 已移除。

| 路由 | 结果 |
|---|---|
| `GET /repos` | `RepoList`：`{ repos: Repo[] }`，按 URL 排序 |
| `GET /repos/<forge>/<path>` | 一个 `Repo`；从未见过时返回 404（不接触 forge） |
| `DELETE /repos/<forge>/<path>` | 删除仓库及其 release（需要 `cache:delete`） |
| `POST /repos/<forge>/<path>/-/releases/<tag>` | 宣告：获取、验证并缓存整个 release；返回 `Repo` |
| `POST /repos/<forge>/<path>/-/latest` | 使用 proxy 凭据解析并宣告 forge 的最新稳定 release；返回 `{ tag, repo }` |
| `DELETE /repos/<forge>/<path>/-/releases/<tag>` | 删除 release 及其后代（需要 `cache:delete`） |
| `GET /repos/<forge>/<path>/-/stars` | `{ stars: number \| null }`；已缓存的 GitHub star 数 |
| `GET /repos/<forge>/<path>/-/mods/<mod-id>/downloads` | `{ downloads: number }`；所有 release 和变体的总和 |
| `GET\|HEAD /repos/<forge>/<path>/-/releases` | `{ releases: Release[] }` |
| `GET\|HEAD /repos/<forge>/<path>/-/releases/<tag>/mods` | `{ mods: { [mod-id]: Variant[] } }` |
| `GET /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/downloads` | `{ downloads: number }`；各变体的总和 |
| `DELETE /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>` | 从 release 中删除 mod 及其变体（需要 `cache:delete`） |
| `GET\|HEAD /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants` | `{ variants: Variant[] }` |
| `GET\|HEAD /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/images/<index>` | 该变体 `manifest.images` 中从零开始索引的截图 |
| `DELETE /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>` | 删除变体（需要 `cache:delete`） |
| `POST /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/yank` | 设置或更新变体的 yank（需要 `yanks:write`） |
| `DELETE /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/yank` | 清除变体的 yank（需要 `yanks:write`） |
| `GET\|HEAD /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/archive` | 所选的 zip |
| `GET /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/attestations` | 已缓存变体存储的 bundle |
| `POST /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/attestations` | 添加 bundle（需要 admin JWT） |
| `DELETE /repos/<forge>/<path>/-/releases/<tag>/mods/<mod-id>/variants/<sha256>/attestations[?log-index=<n>]` | 删除该摘要的所有 bundle 和查询状态，或仅删除 Rekor 日志索引为 `n` 的 bundle（需要 `cache:delete`；无匹配时 404） |
| `GET /health` | `{ "status": "ok" }` |

这三个列表路由只读取缓存，包括已 yank 的变体。未知仓库、tag 或 mod ID 返回 404；HEAD 具有与 GET 相同的状态和
头，但没有正文。

star 数和下载数也仅来自缓存。star 数为 null，直到记录了有效的 GitHub 计数。
Mod 下载数汇总该仓库和 mod ID 的所有变体（包括已 yank 的变体），跨所有已缓存 release
或针对单个 tag。未知仓库、tag 和 mod 返回 404。

归档响应携带 `application/zip`、`etag: "sha256-<digest>"`（`If-None-Match` 返回 304）、`x-mod-tag`（tag）、
`x-mod-sha256`、`x-mod-release-id`、`x-mod-asset-id`、
`cache-control: public, max-age=0, s-maxage=300, must-revalidate`，除 304 外还有 `content-length`。
每个源站 GET 200 都计为一次下载。计数不包括 CDN 缓存命中、GitHub 下载和通过其他
proxy 的下载；它们不是客户端总下载量。截图图像 GET/HEAD 请求仅来自缓存，使用
`.../releases/<tag>/mods/<mod-id>/variants/<sha256>/images/<index>`，其中 index 在该变体的
`manifest.images` 中从零开始。响应包含
图像内容类型、大小、SHA-256 ETag 和相同的缓存策略；匹配的 `If-None-Match` 返回 304。

| 状态 | 原因 |
|---|---|
| 400 | 路径、tag 或正文无效；嵌套 owner；解码后的段中含 `/` |
| 401 | 上传、删除或 yank 变更缺少有效 token 或所需 scope |
| 404 | 不支持的主机；未知仓库、release、mod 或摘要；管理员操作被禁用 |
| 405 | 方法不允许 |
| 410 | 已 yank |
| 413 | 归档、上传或证明 bundle 超过限制 |
| 422 | 仓库缺少 `tinkerglass-mod` 主题；不是有效的 mod release；bundle 无效 |
| 429 | 达到每 IP 上游请求限制且没有可提供的缓存；`Retry-After` 给出重试前的秒数 |
| 502 | release 在上游发生变化；GitHub 返回了不同的 tag；GitHub 不可达且无缓存 |

### 数据

- **Repo：** 仓库 `url`、`releases[]`（最新的在前）。
- **Release：** `tag`、`releaseId`、`mods`（将 manifest mod ID 映射到变体数组的对象）。
- **Variant：** `assetId`、`sha256`、`size`、`manifest`（归档的 `mod.json`）、`yanked?`。
  变体按摘要排序。下载数和证明可通过各自的路由获取。
- **Images：** 按变体和 release 存储，通过该变体从零开始的 `manifest.images` 索引寻址。
- **Attestation set：** `{ sha256, bundles: [...], githubIds: [...], github: { checkedAt, error? } | null }`；`github` 在运行
  GitHub 查询之前为 null。`githubIds[i]` 是 `bundles[i]` 的 GitHub 证明 id（取自 bundle URL，因此对上传的
  bundle 及其记录之前存储的 bundle 为 null；之后的宣告会补上），页面为 `https://github.com/<owner>/<repo>/attestations/<id>`。

例如，`releases` 中的一个条目可以包含：

```json
{
  "tag": "v1.0.0",
  "releaseId": 123,
  "mods": {
    "background": [
      {
        "assetId": 456,
        "sha256": "<64 lowercase hex characters>",
        "size": 1024,
        "manifest": { "id": "background", "version": "1.0.0", "platforms": { "zv902": "1.0.1600" } }
      }
    ]
  }
}
```

实际 manifest 是完整的。客户端选择兼容的条目并请求其确切的 mod ID 和摘要；
proxy 不会选择变体，也不验证请求设备是否兼容。

## Release

- 一个 release 有 1–32 个匹配的资产：`tinkerglass-mod.zip` 或 `tinkerglass-mod-*.zip`。其他资产被忽略。
  文件名仅用于标识候选；manifest 提供 mod ID，归档 SHA-256 区分变体。
  重复的 mod ID 与摘要对会被拒绝。所有 mod 版本都必须与 tag 匹配（可选不带 `v`）。
- 所有匹配的归档都会像安装时一样验证，之后 release 才会出现在目录中。
  一个无效归档会拒绝整个 release。处理是串行的；被中断或失败的准入可能留下
  未被引用的内容寻址 blob，它们不是目录条目。
- 大小：如果 GitHub 报告的大小超过 `maxArchiveBytes` 则拒绝，流式传输时会强制执行，并在存在时
  与报告的大小和摘要核对。缓存命中遵循当前限制。上游 JSON 限制为 2 MiB。
- 身份固定：每个 tag 的归档摘要和大小完整集合不会改变。不匹配则返回 502。如果 GitHub
  重建了 release（新的 release 和 asset ID，相同摘要），固定记录和缓存的 ID 会更新；这些 ID 只是
  提示。没有 GitHub 报告的摘要时，ID 必须匹配，且会重新下载归档以比较；如果该
  下载暂时失败，则提供缓存的归档。
- 拒绝仓库移动；请显式选择新仓库。
- 拒绝预发布和草稿。
- 已 yank 的变体返回 410 并保留在列表中，带有标记。宣告仍会索引该 release。

## 存储与缓存

- `<dir>/db.sqlite`（WAL）：元数据。`<dir>/sha256/<digest>`：归档和截图图像。`<dir>/bundles/<id>`：bundle（id 是
  规范 JSON 的 SHA-256）。Blob 是不可变的，通过临时文件加 rename 写入。
- 图像元数据以仓库、release tag、mod ID、变体摘要和图像索引为键。移除变体会移除
  其图像引用；只要有缓存的归档或 release 图像引用内容寻址 blob，它们就会保留。
- 缓存的归档从磁盘流式传输并带 HTTP 背压。摘要检查异步流式进行，并在
  设备、inode、大小、mtime 和 ctime 保持不变时复用。缺失或损坏的 blob 会记录日志并重新下载，且必须
  与记录的摘要匹配。新的上游归档仍会缓冲以进行 release 验证。
- 每个显式请求或宣告的 tag 独立缓存并保留在 `releases[]` 中；proxy 不会
  枚举仓库的历史 release。如果其 mod ID 或摘要不存在，归档请求返回 404。
- 并发的相同解析（包括归档请求和对同一 tag 的宣告）、下载和
  查询共享同一个操作。
- 如果 forge 失败且 release 已缓存，则提供缓存。

### CDN

成功的元数据 GET/HEAD 响应可被共享缓存 60 秒。仓库、release、mod 和
变体列表会在添加 release 或通过管理员 API 更改 yank 时变化；star、下载数和证明
也会变化。因此 CDN 最多可能提供落后 60 秒的这些值。健康检查、错误、宣告、上传和
预检保持 `no-store`。元数据响应没有 ETag；过期会触发完整的源站响应。

配置 CDN 缓存 GET/HEAD 的归档、图像和元数据 URL，并遵守源站缓存头，包括 `s-maxage`
和 `no-store`；不要覆盖错误 TTL 或缓存 POST。如有需要，为这些路由配置 Cloudflare 的缓存资格：
其默认基于扩展名的规则不会将无扩展名的归档或 JSON URL 识别为可缓存。在缓存键中保留
完整 URL，包括查询字符串。在已部署的 CDN 上验证实际缓存命中和重新验证。
浏览器必须立即重新验证元数据；共享缓存可复用元数据 60 秒。归档可复用
300 秒，然后必须重新验证。
相同的缓存头和 ETag 适用于 200、HEAD 和 304 响应。

在源站 yank 某个变体不会使新鲜的 CDN 副本失效。在 yank 或替换缓存数据库时，
清除该归档的所有缓存 URL 变体；如果不清除，合规的共享缓存可以继续提供它，直到其 300 秒
新鲜期结束。检查 CDN 规则中更长的 TTL 或陈旧服务，它们会延长该窗口。该 proxy 没有
CDN 清除集成。公共 CDN 会暴露它能访问到的每个缓存归档，包括使用
配置的 GitHub token 获取的私有 release。

## GitHub

API 为 `https://api.github.com`。认证使用 `Authorization: Bearer`。

- 仅 HTTPS，URL 中无凭据，最多 5 次手动重定向，每个请求（包括正文）60 s 截止。
- 获取和重定向仅限于 GitHub/API 源和 GitHub release 资产源。
- token 仅发送到 GitHub 站点和 API 源；重定向目标在无认证的情况下获取。
- token 来自 `TG_PROXY_TOKEN_GITHUB_COM` 或 `GITHUB_TOKEN`，按此顺序。它们绝不会被记录或返回。

## 配置

启动时读取一次的 JSON 对象。未知键会被拒绝；所有键都是可选的。Yank 状态按变体存储在缓存
数据库中，并通过管理员 API 更改；`yanked` 不是配置键。

| 键 | 默认值 |
|---|---|
| `refreshSeconds` | 3600；star 刷新间隔为 0 到 2147483 秒的整数，0 关闭刷新 |
| `maxArchiveBytes` | `device.limits.ram_bytes`（也是最大值） |
| `adminPublicKey` | 未设置时禁用缓存删除、yank 更改和 token 上传（404），但不禁止上传待验证的 bundle；Ed25519 公钥 PEM；`TG_PROXY_ADMIN_PUBLIC_KEY` 或 `TG_PROXY_ADMIN_PUBLIC_KEY_FILE`（PEM 路径）也可用，但不能同时使用 |
| `requestsPerMinute` | 5；正整数，按客户端 IP |
| `trustedProxies` | `[]`；允许提供 `CF-Connecting-IP` 的精确 IP 地址 |
| `discordWebhookUrl` | 未设置时不发布任何内容；`https://discord.com/api/webhooks/<id>/<token>` URL（也支持 `discordapp.com`、`ptb.` 和 `canary.` 主机）；`TG_PROXY_DISCORD_WEBHOOK_URL` 也可用，配置键优先 |

### Discord 宣告

设置 `discordWebhookUrl` 后，proxy 会为每个 mod 向频道发布一条嵌入消息：

- 在仓库中首次见到的 mod ID（`owner/repo`，mod ID）；
- 仓库已经拥有的 mod 的新版本（release tag）；
- 原本不受信任、因添加证明（上传或在上游发现）而变为受信任的 mod。信任规则
  属于客户端（`isTrusted`：由 tinkerglass 组织构建，或由维护者证明）。

每条宣告在 release 被缓存后发布，因此对同一 release 的重复宣告是静默的。信任
变化对每个变体只宣告一次，由导致它的证明上传或查询触发。新的 release 携带
自己的信任状态，不会被再次宣告，但同一归档的其他已缓存 release 若因此证明而变为受信任
则会宣告。

只有匿名 GitHub 请求可读取的仓库才会被宣告，因此能访问私有仓库的 token
不会将其泄露到频道。发布是串行的，遇到 Discord 速率限制时重试一次（`retry-after` 最多
10 s），绝不会导致请求失败；失败会被记录但不包含 URL，因为 URL 是机密。最多 50 条宣告等待
投递，超过 10 分钟的会被丢弃，因此 webhook 停机或缓慢期间产生的宣告
不会稍后发布。

### 管理员 token

证明上传、缓存删除和 yank 更改需要管理员授权。生成一对 Ed25519 密钥；将
私钥保留在操作者机器上，只在 proxy 上配置公钥：

```sh
umask 077
openssl genpkey -algorithm Ed25519 -out admin-private.pem
openssl pkey -in admin-private.pem -pubout -out admin-public.pem
```

将 proxy 配置中的 `adminPublicKey` 设为公钥 PEM，或将 `TG_PROXY_ADMIN_PUBLIC_KEY` 设为其 PEM 内容，或将 `TG_PROXY_ADMIN_PUBLIC_KEY_FILE` 设为 PEM 文件路径。
用 `tg mod proxy token --key=admin-private.pem` 创建 JWT；token 默认一小时后过期。
`--expires-in=<seconds>` 可缩短生命周期（1–3600 秒）。token 使用 issuer 和 audience
`tinkerglass-mod-proxy`；默认 scope 为 `attestations:write`。仅用于删除的 token 使用 `--scope=cache:delete`，
yank 更改使用 `--scope=yanks:write`。多个 scope 用逗号分隔，例如
`--scope=attestations:write,cache:delete,yanks:write`。缓存和证明 DELETE 路由使用共享的
`cache:delete` scope。Yank 路由的 POST 和 DELETE 都使用 `yanks:write`；POST 设置或更新原因
（可选 JSON 正文 `{ "reason": "..." }`，默认为
`yanked`），DELETE 清除它。缺失变体或 yank 返回 404；成功更新返回 200 或 204。
父级缓存删除会级联；只要仍有缓存的变体引用该摘要，
摘要 blob、bundle 和查询状态就会保留。删除证明会清除该摘要的所有 bundle 和查询状态（跨变体共享）；
使用 `--log-index`（证明卡片上显示的 Rekor 日志索引）时只删除匹配的 bundle，查询
状态保留，因此 GitHub 也提供的 bundle 会在下次查询时回来。
请将打印出的 token 视为机密。绝不要将私钥复制到 proxy。移除旧的 `uploadToken` 和
`TG_PROXY_UPLOAD_TOKEN` 设置；旧配置键会被拒绝，旧环境变量现在会导致 proxy 启动失败。

CLI 可以使用私钥或现有 JWT 直接执行每个管理员操作：
在运行需要它的命令之前，将 `SHA256` 设为小写 64 字符的产物摘要。

```sh
# Set SHA256 to the lowercase 64-character artifact digest.
tg mod proxy yank add --key=admin-private.pem --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3 --mod=example --sha256="$SHA256" --reason="superseded"
tg mod proxy yank remove --token="$TG_PROXY_ADMIN_TOKEN" --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3 --mod=example --sha256="$SHA256"
tg mod proxy attestation add --key=admin-private.pem --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3 --mod=example --sha256="$SHA256" --bundle=bundle.json
tg mod proxy attestation remove --token="$TG_PROXY_ADMIN_TOKEN" --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3 --mod=example --sha256="$SHA256" [--log-index=123456]
tg mod proxy drop repo --token="$TG_PROXY_ADMIN_TOKEN" --url=https://proxy.example --repo=owner/repo
tg mod proxy drop release --token="$TG_PROXY_ADMIN_TOKEN" --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3
tg mod proxy drop mod --token="$TG_PROXY_ADMIN_TOKEN" --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3 --mod=example
tg mod proxy drop variant --token="$TG_PROXY_ADMIN_TOKEN" --url=https://proxy.example \
  --repo=owner/repo --tag=v1.2.3 --mod=example --sha256="$SHA256"
```

`--url` 是 proxy 的基础 URL，包括任何部署前缀；默认是公共 proxy（`contract/mod-proxy.json` 中的 `public_url`）。基于密钥的命令会创建仅具有该操作所需 scope 和 60 秒生命周期的内存 JWT。
删除证明会清除该摘要的所有 bundle 和查询状态；缓存删除会级联到后代。

### 迁移旧的 yanks

归档 API 和目录是破坏性变更。现有缓存数据库会自动迁移，保留
下载数和 blob。升级前请备份缓存；旧 proxy 版本无法使用迁移后的数据库。
`yanked` 配置键在启动时被拒绝，现有规则不会被导入。请在其变体缓存后
手动重建每个所需的 yank。使用仓库目录（`releases[].tag` 和
`releases[].mods[modId][].sha256`）识别变体。创建具有 `yanks:write` 的 token，然后向该变体的
`/yank` 路由 POST 原因。旧的宽泛规则必须手动解析为预期的变体。数据库 v3
为每个缓存变体添加可空的 yank 原因；数据库 v4 在删除缓存变体时保留完整的上游资产固定；
数据库 v5 使失败的归档清理可重试；数据库 v6 使进行中的证明查询跨 proxy 进程失效；
数据库 v7 跟踪 release 范围的图像；数据库 v8 跟踪变体范围的图像。
迁移会将每个 v7 release 图像集复制到该 mod 和 release 的每个缓存变体。

### 速率限制与 Cloudflare Tunnel

HTTP 服务器允许每个客户端 IP 每 60 秒窗口五次触发上游的请求。
宣告始终计数；归档请求在需要上游 release 查询或 blob 恢复时计数。
即使同时需要两者，请求也只计数一次。失败的上游请求也计数。仅缓存读取、目录和证明
读取、健康检查和 CORS 预检不计数。后台 star 刷新独立于访客请求。
超出的请求会收到 HTTP 429、可操作的错误信息和 `Retry-After`；它们不会发起上游请求。对已缓存 tag 的归档
请求仍然可用，除非 blob 恢复需要上游请求。
计数器按进程计数，重启时重置，自动过期，最多跟踪 10,000 个 IP。达到容量时，新 IP
会收到 429，而不是驱逐活动计数器。

默认情况下由 socket 对端标识客户端；转发头会被忽略。对于在同一主机上连接到 proxy 的
`cloudflared` tunnel，使用：

```json
{
  "requestsPerMinute": 5,
  "trustedProxies": ["127.0.0.1", "::1"]
}
```

只有 `trustedProxies` 中列出的对端可以提供 `CF-Connecting-IP`；格式错误的值会被拒绝。
`X-Forwarded-For` 永远不会被信任。请保持 proxy 绑定在回环地址，并让 tunnel 转发给它。
如果 tunnel 运行在其他主机或容器上，请改为列出其实际的 socket 对端 IP；不要信任任意客户端。
进程内 `handle(Request, remoteAddress)` 调用者必须提供实际的对端 IP 才能启用此限制。
这不是身份验证、磁盘配额或全局 GitHub API 配额。

## 刷新

每隔 `refreshSeconds`，proxy 在后台更新缓存仓库的 star 数。失败会被记录并在
下一周期重试，同时保留最后的值。每次 release 查询也会保存它为检查主题而获取的仓库对象中的 star 数，
因此新 mod 会立即有 star 数。proxy 不会搜索仓库；请显式宣告它们。

## 证明

- Bundle 属于某个产物摘要，并由所有具有该摘要的变体共享。重复项（规范哈希）只存储一次。
- 每个 bundle（获取或上传）都必须具有基本的 Sigstore bundle 结构，且 subject 摘要等于产物
  摘要。不进行签名、证书或身份检查：被接受意味着“证明了这个摘要”。
- GitHub 查询会请求该仓库的证明，以及 `contract/mod-proxy.json` 中列出的每个维护者账户的证明
  （`GET /users/<user>/attestations/sha256:<digest>`），因为维护者可以替自己的仓库
  为归档背书。404 表示没有；任何其他失败都会使整个查询失败，随后记录并重试。
- 自动 GitHub 查询只添加 bundle；空结果、错误和 404 绝不删除现有 bundle。管理员
  `DELETE` 显式清除摘要的所有 bundle 和查询状态。
- 证明路由要求确切的已缓存仓库、tag、mod ID 和摘要；
  读取和上传不接触 forge。读取包括已 yank 的变体。
- `GET .../attestations?after=` 返回一个 bundle 和 `next` 游标；用该游标重复直到 `next` 为 null。
  不带 `after` 时，端点返回整个集合。
- **GitHub 获取**在摘要首次缓存和宣告时运行。第一个未缓存的归档请求可以触发此
  查询并等待它；缓存命中的归档请求和列表不会。它读取内联 bundle 和会过期的
  `bundle_url`（立即下载，不带 token），每次查询最多 1 MiB 的 bundle。
  仅 URL 的 bundle 必须是 `tmaproduction.blob.core.windows.net` 上的 HTTPS `.json.sn` 文件；
  它们使用原始 Snappy 块编码。压缩和展开后的数据各限制
  为 1 MiB。超过限制或分页循环会使整个查询失败，不存储任何内容。
  记录 `github.checkedAt`（和 `error`），失败绝不会阻止提供归档。
- **上传：** `POST .../attestations`。没有 `Authorization` 头时无需 token：每个 bundle 必须
  针对该摘要通过 Sigstore public-good 根验证（否则 422），每次请求最多 8 个 bundle（413）。带有
  `Authorization: Bearer <JWT>`（scope `attestations:write`）时，bundle 仅按结构和 subject 摘要存储，这
  也接受其他 Sigstore 实例的 bundle；发送的 token 必须有效（401）。寻址的变体必须
  已缓存（404），且共享其摘要的至少一个已缓存变体不能被 yank（410）。正文是一个 bundle 或
  数组，最多 1 MiB（413）。全部成功或全部失败。幂等。返回证明集。mod 是否受信任由其
  读取者决定，而不是由上传 bundle 的人决定。删除仍需要 `cache:delete`。

## 安全

- 非 mod 内容在缓存前被拒绝；存储使用内容寻址，并在读取时重新检查摘要。
- Blob 名称仅为十六进制摘要；路径段经过验证。
- 日志输出到 stderr，每个事件一行，不包含机密。

## 测试

`host/proxy/test/`（proxy、GitHub 适配器、Snappy）和 `host/cli/test/mod-proxy.test.ts`（`tg mod proxy`、`tg web` 的
proxy 选项、开发服务器插件）；使用 `pnpm test` 运行。
