import test from "node:test";
import assert from "node:assert/strict";
import { importBase44Data, parseBase44Archive, planBase44Import } from "../base44-import.mjs";

function u16(value) {
  return [value & 0xff, (value >>> 8) & 0xff];
}

function u32(value) {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff];
}

function storedZip(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const [name, text] of Object.entries(entries)) {
    const fileName = encoder.encode(name);
    const content = encoder.encode(text);
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(0), ...u32(content.length), ...u32(content.length),
      ...u16(fileName.length), ...u16(0), ...fileName, ...content,
    ]);
    localParts.push(local);
    centralParts.push(new Uint8Array([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0),
      ...u16(0), ...u16(0), ...u32(0), ...u32(content.length), ...u32(content.length),
      ...u16(fileName.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(0), ...u32(localOffset), ...fileName,
    ]));
    localOffset += local.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const directory = new Uint8Array([
    ...centralParts.flatMap((part) => [...part]),
    ...u32(0x06054b50), ...u16(0), ...u16(0),
    ...u16(centralParts.length), ...u16(centralParts.length),
    ...u32(centralSize), ...u32(localOffset), ...u16(0),
  ]);
  const bytes = new Uint8Array([...localParts.flatMap((part) => [...part]), ...directory]);
  return { size: bytes.length, arrayBuffer: async () => bytes.buffer };
}

test("reads network and channel JSON from a Base44 ZIP", async () => {
  const archive = storedZip({
    "data/Network.json": JSON.stringify([{ id: "a".repeat(24), name: "Lightning" }]),
    "data/Channel.json": JSON.stringify([{ network_id: "a".repeat(24), name: "general", type: "text" }]),
    "manifest.json": "{}",
  });

  assert.deepEqual(await parseBase44Archive(archive), {
    networks: [{ id: "a".repeat(24), name: "Lightning" }],
    channels: [{ network_id: "a".repeat(24), name: "general", type: "text" }],
  });
});

test("rejects ZIPs without both required data collections", async () => {
  const archive = storedZip({
    "data/Network.json": "[]",
    "manifest.json": "{}",
  });

  await assert.rejects(parseBase44Archive(archive), /missing data\/Network\.json or data\/Channel\.json/);
});

test("plans safe server and channel imports, skipping orphaned and duplicate channels", () => {
  const sourceId = "a".repeat(24);
  const plan = planBase44Import({
    networks: [{ id: sourceId, name: "  Lightning  " }],
    channels: [
      { network_id: sourceId, name: "General", type: "text" },
      { network_id: sourceId, name: "voice room", type: "video" },
      { network_id: sourceId, name: "GENERAL", type: "announcement" },
      { network_id: "b".repeat(24), name: "orphan", type: "text" },
    ],
  });

  assert.deepEqual(plan, {
    networks: [{
      sourceId,
      name: "Lightning",
      description: "",
      category: "community",
      visibility: "private",
      iconUrl: null,
      bannerUrl: null,
      features: [],
    }],
    channels: [
      {
        sourceNetworkId: sourceId,
        name: "general",
        kind: "text",
        channelType: "text",
        category: "Text Channels",
        description: "",
        sortOrder: 0,
        isPrivate: false,
        isNsfw: false,
        slowmodeSeconds: 0,
        autoDeleteHours: 0,
      },
      {
        sourceNetworkId: sourceId,
        name: "voice-room",
        kind: "voice",
        channelType: "video",
        category: "Voice Channels",
        description: "",
        sortOrder: 0,
        isPrivate: false,
        isNsfw: false,
        slowmodeSeconds: 0,
        autoDeleteHours: 0,
      },
    ],
    skippedChannels: 2,
  });
});

test("preserves safe Lightning metadata without trusting imported verification flags", () => {
  const sourceId = "c".repeat(24);
  const plan = planBase44Import({
    networks: [{
      id: sourceId,
      name: "Lightning HQ",
      description: "Community hub",
      category: "technology",
      visibility: "public",
      icon_url: "https://example.com/icon.png",
      banner_url: "javascript:alert(1)",
      is_verified: true,
      features: ["Voice", 5, "Events"],
    }],
    channels: [{
      network_id: sourceId,
      name: "announcements",
      type: "announcement",
      category: "Updates",
      description: "Official news",
      position: 4,
      is_private: true,
      is_nsfw: false,
      slowmode_seconds: 10,
      auto_delete_hours: 48,
    }],
  });

  assert.equal(plan.networks[0].visibility, "public");
  assert.equal(plan.networks[0].iconUrl, "https://example.com/icon.png");
  assert.equal(plan.networks[0].bannerUrl, null);
  assert.equal(plan.networks[0].isVerified, undefined);
  assert.deepEqual(plan.networks[0].features, ["Voice", "Events"]);
  assert.deepEqual(plan.channels[0], {
    sourceNetworkId: sourceId,
    name: "announcements",
    kind: "text",
    channelType: "announcement",
    category: "Updates",
    description: "Official news",
    sortOrder: 4,
    isPrivate: true,
    isNsfw: false,
    slowmodeSeconds: 10,
    autoDeleteHours: 48,
  });
});

test("rejects malformed network identity or name before import", () => {
  assert.throws(() => planBase44Import({
    networks: [{ id: "not-an-object-id", name: "Lightning" }],
    channels: [],
  }), /valid Base44 ID/);
  assert.throws(() => planBase44Import({
    networks: [{ id: "a".repeat(24), name: "x" }],
    channels: [],
  }), /invalid name/);
});

test("imports are idempotent and do not duplicate default or exported channels", async () => {
  const userId = "supabase-user";
  const networkId = "a".repeat(24);
  const serverRows = new Map();
  const channelRows = new Set();
  let nextServerId = 1;
  const client = {
    from(table) {
      if (table === "huddle_servers") {
        return {
          select() {
            return {
              eq(_column, inviteCode) {
                return { maybeSingle: async () => ({ data: serverRows.get(inviteCode) || null, error: null }) };
              },
            };
          },
          insert(row) {
            return {
              select() {
                return {
                  single: async () => {
                    const server = { id: `server-${nextServerId++}`, owner_id: row.owner_id };
                    serverRows.set(row.invite_code, server);
                    channelRows.add(`${server.id}:general`);
                    return { data: server, error: null };
                  },
                };
              },
            };
          },
        };
      }
      return {
        upsert(rows) {
          return {
            select: async () => {
              const inserted = [];
              for (const row of rows) {
                const key = `${row.server_id}:${row.name}`;
                if (!channelRows.has(key)) {
                  channelRows.add(key);
                  inserted.push(row);
                }
              }
              return { data: inserted, error: null };
            },
          };
        },
      };
    },
  };
  const archive = {
    networks: [{ id: networkId, name: "Lightning" }],
    channels: [
      { network_id: networkId, name: "general", type: "text" },
      { network_id: networkId, name: "voice", type: "voice" },
    ],
  };

  assert.deepEqual(await importBase44Data(client, userId, archive), {
    createdServers: 1,
    reusedServers: 0,
    importedChannels: 1,
    skippedChannels: 0,
  });
  assert.deepEqual(await importBase44Data(client, userId, archive), {
    createdServers: 0,
    reusedServers: 1,
    importedChannels: 0,
    skippedChannels: 0,
  });
  assert.equal(serverRows.size, 1);
  assert.equal(channelRows.size, 2);
});
