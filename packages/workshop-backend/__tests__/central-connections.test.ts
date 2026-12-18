import { describe, expect, it } from "vitest";
import type { GatewayModel } from "@gadgets/workshop-shared/api";
import { sanitizeAddedModel } from "../src/admin-config.js";
import type { AdminConfig } from "../src/storage-schema/admin-settings-storage.js";
import { AiGatewayConfig, GatewayModels, parseCentralConnections } from "../src/ai-gateway.js";
import { getModel } from "../src/ai-models.js";

// Infinigate patch: models an admin adds over a central connection (an Ollama server or an
// OpenAI-compatible API the deployment's environment defines) run direct, with the connection's own
// URL and credentials, and those credentials never leave the server.

const SECRET = "sk-very-secret";
const HEADER_SECRET = "access-client-secret";

const CONNECTIONS = {
  ollama: {
    provider: "ollama",
    apiUrl: "https://ollama.example.com",
    headers: { "CF-Access-Client-Id": "client-id", "CF-Access-Client-Secret": HEADER_SECRET },
  },
  lab: { provider: "openai", apiUrl: "https://llm.example.com/v1", apiToken: SECRET },
  openai: { provider: "openai", apiUrl: "https://api.openai.com/v1", apiToken: SECRET },
};

function env(overrides: Partial<Cloudflare.Env> = {}): Cloudflare.Env {
  return {
    CF_AI_GATEWAY: "platform-gateway",
    CF_AI_GATEWAY_ACCOUNT_ID: "account-id",
    CF_AI_GATEWAY_API_TOKEN: "gateway-token",
    CF_AI_GATEWAY_PROVIDERS: "anthropic,cloudflare",
    WORKERS_AI: {} as Ai,
    CENTRAL_MODEL_CONNECTIONS: JSON.stringify(CONNECTIONS),
    ...overrides,
  } as Cloudflare.Env;
}

type Config = Pick<AdminConfig, "modelModes" | "addedProviders" | "providerOrder" |
    "addedModels" | "modelOrder" | "userModelsEnabled" | "modelSettings" | "defaultReasoning">;
const NO_CONFIG: Config = {
  modelModes: {}, addedProviders: [], providerOrder: [], addedModels: [], modelOrder: {},
  userModelsEnabled: true, modelSettings: {}, defaultReasoning: null,
};
const models = (addedModels: GatewayModel[], deployment = env()) =>
    new GatewayModels(new AiGatewayConfig(deployment), { ...NO_CONFIG, addedModels });

const QWEN: GatewayModel = {
  provider: "ollama", id: "qwen4:35b-a3b", name: "Qwen4 35B", contextWindow: 32768,
  outputLimit: 8192, connection: "ollama",
};
const LLAMA: GatewayModel = {
  provider: "openai", id: "llama-3.3-70b", name: "Llama 3.3 70B", contextWindow: 65536,
  connection: "lab",
};

describe("parseCentralConnections", () => {
  it("reads an object, or one as a JSON string", () => {
    expect([...parseCentralConnections(CONNECTIONS).keys()]).toStrictEqual(["ollama", "lab", "openai"]);
    expect([...parseCentralConnections(JSON.stringify(CONNECTIONS)).keys()])
        .toStrictEqual(["ollama", "lab", "openai"]);
    expect(parseCentralConnections(CONNECTIONS).get("ollama")).toStrictEqual({
      provider: "ollama", apiUrl: "https://ollama.example.com", apiToken: "",
      headers: { "CF-Access-Client-Id": "client-id", "CF-Access-Client-Secret": HEADER_SECRET },
    });
  });

  it.each([undefined, null, "", "not json", "[]", "42", [], 7])("defines none for %j", raw => {
    expect(parseCentralConnections(raw).size).toBe(0);
  });

  it("leaves out an entry that is not well-formed, and keeps the others", () => {
    const parsed = parseCentralConnections({
      ...CONNECTIONS,
      http: { provider: "ollama", apiUrl: "http://plain.example.com" },
      anthropic: { provider: "anthropic", apiUrl: "https://api.anthropic.com" },
      noUrl: { provider: "openai" },
      badUrl: { provider: "openai", apiUrl: "not a url" },
      badToken: { provider: "openai", apiUrl: "https://x.example.com", apiToken: 5 },
      badHeaders: { provider: "openai", apiUrl: "https://x.example.com", headers: { a: 1 } },
      " padded": { provider: "openai", apiUrl: "https://x.example.com" },
      nothing: null,
    });
    expect([...parsed.keys()]).toStrictEqual(["ollama", "lab", "openai"]);
  });
});

describe("sanitizeAddedModel", () => {
  it("keeps the name of a connection, trimmed, and reads blank as none", () => {
    expect(sanitizeAddedModel({ ...QWEN, connection: " ollama " })?.connection).toBe("ollama");
    expect(sanitizeAddedModel({ ...QWEN, connection: "  " })).not.toHaveProperty("connection");
    expect(sanitizeAddedModel({ ...QWEN, connection: 5 })).not.toHaveProperty("connection");
    expect(sanitizeAddedModel({ ...QWEN, connection: "x".repeat(201) })).toBeUndefined();
  });
});

describe("models over a central connection", () => {
  it("are offered although the gateway does not serve or enable their provider", () => {
    const offered = models([QWEN, LLAMA]);
    expect(offered.get("qwen4:35b-a3b")).toMatchObject(
        { provider: "ollama", mode: "enabled", added: true, connection: "ollama" });
    expect(offered.get("llama-3.3-70b")).toMatchObject({ provider: "openai", added: true });
    expect(offered.list("language").map(({ id }) => id))
        .toEqual(expect.arrayContaining(["qwen4:35b-a3b", "llama-3.3-70b"]));
    // The gateway's own providers are unchanged by them.
    expect([...offered.addableProviders].toSorted()).toStrictEqual(["anthropic", "cloudflare"]);
  });

  it("run direct with the connection's URL and credentials", () => {
    const offered = models([QWEN, LLAMA]);
    expect(offered.runConfig("qwen4:35b-a3b")).toStrictEqual({
      provider: "ollama", model: "qwen4:35b-a3b", apiToken: "",
      apiUrl: "https://ollama.example.com",
      extraHeaders: { "CF-Access-Client-Id": "client-id", "CF-Access-Client-Secret": HEADER_SECRET },
      direct: true, contextWindow: 32768, outputLimit: 8192,
    });
    expect(offered.runConfig("llama-3.3-70b")).toStrictEqual({
      provider: "openai", model: "llama-3.3-70b", apiToken: SECRET,
      apiUrl: "https://llm.example.com/v1", direct: true, contextWindow: 65536,
    });
    expect(offered.resolve("llama-3.3-70b")?.config.direct).toBe(true);
  });

  it("keep their credentials out of everything an admin or a user is shown", () => {
    const offered = models([QWEN, LLAMA]);
    const shown = JSON.stringify([offered.all, offered.connectionViews, offered.providerSettings]);
    expect(shown).not.toContain(SECRET);
    expect(shown).not.toContain(HEADER_SECRET);
    expect(shown).not.toContain("client-id");
    expect(offered.connectionViews).toStrictEqual([
      { name: "ollama", provider: "ollama", apiUrl: "https://ollama.example.com" },
      { name: "lab", provider: "openai", apiUrl: "https://llm.example.com/v1" },
      { name: "openai", provider: "openai", apiUrl: "https://api.openai.com/v1" },
    ]);
  });

  it("are left out once their connection is gone, or speaks another provider", () => {
    const without = env({ CENTRAL_MODEL_CONNECTIONS: JSON.stringify({ lab: CONNECTIONS.lab }) });
    expect(models([QWEN, LLAMA], without).all.map(({ id }) => id)).not.toContain("qwen4:35b-a3b");
    expect(models([QWEN, LLAMA], without).get("llama-3.3-70b")).toBeDefined();
    const wrong = { ...QWEN, provider: "openai" as const };
    expect(models([wrong]).get(wrong.id)).toBeUndefined();
    expect(models([QWEN], env({ CENTRAL_MODEL_CONNECTIONS: undefined })).get(QWEN.id))
        .toBeUndefined();
  });

  it("do not displace a gateway model of the same provider and name", () => {
    const gatewayOpenAi = env({ CF_AI_GATEWAY_PROVIDERS: "anthropic,openai" });
    const offered = models([LLAMA, { ...LLAMA, id: "gpt-added", connection: undefined }],
        gatewayOpenAi);
    expect(offered.runConfig("llama-3.3-70b")?.direct).toBe(true);
    // The model added without a connection still runs through the gateway.
    expect(offered.runConfig("gpt-added")?.direct).toBeUndefined();
    expect(offered.runConfig("gpt-added")?.apiToken).toBe("");
  });

  it("can be added only over a connection that exists, for its provider, under a free ID", () => {
    const offered = models([]);
    expect(() => offered.assertAddable(QWEN)).not.toThrow();
    expect(() => offered.assertAddable(LLAMA)).not.toThrow();
    expect(() => offered.assertAddable({ ...QWEN, connection: "nope" }))
        .toThrow('No central connection named "nope" is defined on this deployment.');
    expect(() => offered.assertAddable({ ...QWEN, connection: "lab" }))
        .toThrow('The "lab" connection speaks provider "openai", not "ollama".');
    expect(() => offered.assertAddable({ ...LLAMA, id: "claude-opus-5-5" }))
        .toThrow('"claude-opus-5-5" is already a suggested model.');
    expect(() => models([QWEN]).assertAddable(QWEN))
        .toThrow('"qwen4:35b-a3b" is already an added model.');
    // Without a connection, Ollama still has no route.
    expect(() => offered.assertAddable({ ...QWEN, connection: undefined }))
        .toThrow('Provider "ollama" is not served through AI Gateway.');
  });
});

describe("getModel for a model over a central connection", () => {
  const user = { type: "user" as const, id: "u", name: "U" };
  const handleFor = (id: string, added = [QWEN, LLAMA, {
    ...LLAMA, id: "gpt-5-mini-central", name: "GPT", connection: "openai",
  }]) => {
    const deployment = env();
    const config = models(added, deployment).runConfig(id)!;
    return getModel(deployment, config, user);
  };

  it("calls the Ollama server itself, not the gateway", () => {
    const { model } = handleFor("qwen4:35b-a3b");
    expect(model.baseUrl).toBe("https://ollama.example.com/v1");
    expect(model.api).toBe("openai-completions");
    expect(model.provider).toBe("ollama");
  });

  it("speaks Chat Completions to an OpenAI-compatible server that is not OpenAI", () => {
    const { model } = handleFor("llama-3.3-70b");
    expect(model.baseUrl).toBe("https://llm.example.com/v1");
    expect(model.api).toBe("openai-completions");
    expect(model.compat).toMatchObject({ supportsDeveloperRole: false });
  });

  it("keeps the Responses API for OpenAI's own host, and still skips the gateway", () => {
    const { model } = handleFor("gpt-5-mini-central");
    expect(model.baseUrl).toBe("https://api.openai.com/v1");
    expect(model.api).toBe("openai-responses");
  });

  it("is direct also when the chatting user has connected their own Cloudflare account", () => {
    const deployment = env();
    const config = models([LLAMA], deployment).runConfig("llama-3.3-70b")!;
    const { model } = getModel(deployment, config, user, {
      userGateway: { accountId: "user-account", apiKey: "user-key" },
    });
    expect(model.baseUrl).toBe("https://llm.example.com/v1");
  });
});
