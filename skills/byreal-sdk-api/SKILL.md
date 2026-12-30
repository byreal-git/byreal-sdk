---
name: byreal-sdk-api
description: Configure Byreal SDK or direct API requests for community scripts and AI integrations, including the API domain, User-Agent, and byreal-device-id headers.
---

# Byreal SDK API Configuration

Use `https://api.byreal.io` for programmatic requests. Keep the existing endpoint
paths; `api2.byreal.io` is the website API entry.

## Prefer the SDK

```ts
import { ApiClient, API_ENDPOINTS } from "@byreal-io/byreal-sdk/api";

const client = new ApiClient({ baseUrl: "https://api.byreal.io" });
const result = await client.get(API_ENDPOINTS.OVERVIEW_GLOBAL);
```

The SDK automatically sends `User-Agent: byreal-sdk/<installed SDK version>`
and `byreal-device-id`. Multiple clients and requests in one process, page, or
worker reuse the same default ID. A restart, page reload, or new worker gets a
new ID. No hardware information or persistent storage is required.

## Direct Requests

When constructing requests yourself:

- Set `User-Agent` to `byreal-sdk/<version>` when using the SDK integration;
  read the version from the installed `@byreal-io/byreal-sdk/package.json`.
  An independent client should use its own honest `client-name/<version>`.
- Use the exact header name `byreal-device-id`.
- Generate 13 random lowercase hexadecimal characters, split them into 7 and
  6 characters, and insert the fixed middle segment `aa762d`.
  Validation: `^[0-9a-f]{7}-aa762d-[0-9a-f]{6}$`.
- Generate once outside the request function and reuse it. For longer-lived
  identity, the host application may persist it and supply it through
  `ApiClientConfig.headers`. The ID is an association hint, not a credential.

Node.js generation example:

```ts
import { randomBytes } from "node:crypto";

const suffix = randomBytes(7).toString("hex").slice(0, 13);
const deviceId = `${suffix.slice(0, 7)}-aa762d-${suffix.slice(7)}`;
// Reuse deviceId for every request: headers["byreal-device-id"] = deviceId.
```

In browsers, use `crypto.getRandomValues()` for generation and let the browser
manage User-Agent; custom User-Agent may be ignored. Cross-origin requests
need CORS permission for `byreal-device-id` and any other custom headers.
Node.js scripts do not need to copy website cookies or Referer. These headers
do not guarantee CDN approval: on 403, check the API domain, headers and CDN
configuration; on 429, respect Retry-After instead of rotating the ID.
