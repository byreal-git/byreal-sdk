import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { ApiClient } from "../../dist/esm/api/client.js";
import { getPoolsBatch } from "../../dist/esm/api/pools.js";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const createClient = () => new ApiClient({ baseUrl: "https://api.byreal.io" });
const envelope = (data, overrides = {}) => ({
  retCode: 0,
  retMsg: "",
  result: { success: true, ret_code: 0, ret_msg: null, data },
  ...overrides,
});
const respond = (data, status = 200) => {
  globalThis.fetch = async () => Response.json(data, { status });
};

test("sends a bare address array and returns transformed pools with CDN headers", async () => {
  const addresses = ["pool-one", "pool-two"];
  let requests = 0;
  globalThis.fetch = async (url, init) => {
    requests++;
    assert.equal(url, "https://api.byreal.io/byreal/api/dex/v2/pools/info/batch");
    assert.equal(init.method, "POST");
    assert.deepEqual(JSON.parse(init.body), addresses);
    assert.equal(init.headers.get("content-type"), "application/json");
    assert.match(init.headers.get("user-agent"), /^byreal-sdk\//);
    assert.match(init.headers.get("byreal-device-id"), /^[0-9a-f]{7}-aa762d-[0-9a-f]{6}$/);
    return Response.json(envelope(addresses.map((poolAddress) => ({ poolAddress }))));
  };
  const result = await getPoolsBatch(createClient(), addresses);
  assert.equal(result.ok, true);
  assert.deepEqual(
    result.value.map((pool) => pool.id),
    addresses,
  );
  assert.equal(requests, 1);
});

test("returns an empty result without sending an empty request", async () => {
  globalThis.fetch = async () => {
    assert.fail("Empty input must not send a request");
  };
  assert.deepEqual(await getPoolsBatch(createClient(), []), {
    ok: true,
    value: [],
  });
});

test("preserves a successful empty server result", async () => {
  respond(envelope([]));
  assert.deepEqual(await getPoolsBatch(createClient(), ["unknown-pool"]), {
    ok: true,
    value: [],
  });
});

test("returns an API error for an HTTP 200 business failure", async () => {
  respond(
    envelope(null, {
      result: {
        success: false,
        ret_code: 500,
        ret_msg: "JSON parse error",
        data: null,
      },
    }),
  );
  const result = await getPoolsBatch(createClient(), ["pool-one"]);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "API_ERROR");
  assert.match(result.error.message, /JSON parse error/);
});

test("rejects an outer gateway failure even when the inner payload looks successful", async () => {
  respond(envelope([], { retCode: 10001, retMsg: "Gateway rejected request" }));
  const result = await getPoolsBatch(createClient(), ["pool-one"]);
  assert.equal(result.ok, false);
  assert.match(result.error.message, /Gateway rejected request/);
});

test("rejects a nonzero inner business code even when success is true", async () => {
  respond(
    envelope([], {
      result: { success: true, ret_code: 1000, ret_msg: null, data: [] },
    }),
  );
  const result = await getPoolsBatch(createClient(), ["pool-one"]);
  assert.equal(result.ok, false);
  assert.match(result.error.message, /1000/);
});

test("rejects a missing result instead of turning it into an empty array", async () => {
  respond({ retCode: 0, retMsg: "" });
  const result = await getPoolsBatch(createClient(), ["pool-one"]);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "API_ERROR");
});

test("rejects invalid data in an otherwise successful response", async () => {
  for (const data of [null, { records: [] }]) {
    respond(envelope(data));
    const result = await getPoolsBatch(createClient(), ["pool-one"]);
    assert.equal(result.ok, false);
    assert.match(result.error.message, /expected an array/);
  }
});

test("propagates an HTTP error", async () => {
  respond({}, 403);
  const result = await getPoolsBatch(createClient(), ["pool-one"]);
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "API_ERROR");
  assert.equal(result.error.details.status_code, 403);
});
