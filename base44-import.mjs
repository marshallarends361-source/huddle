const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
const MAX_JSON_BYTES = 5 * 1024 * 1024;
const BASE44_NETWORKS_FILE = "data/Network.json";
const BASE44_CHANNELS_FILE = "data/Channel.json";

function readEntry(view, bytes, offset, decoder) {
  if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) {
    throw new Error("The archive has an invalid ZIP directory.");
  }

  const flags = view.getUint16(offset + 8, true);
  const method = view.getUint16(offset + 10, true);
  const compressedSize = view.getUint32(offset + 20, true);
  const size = view.getUint32(offset + 24, true);
  const nameLength = view.getUint16(offset + 28, true);
  const extraLength = view.getUint16(offset + 30, true);
  const commentLength = view.getUint16(offset + 32, true);
  const localOffset = view.getUint32(offset + 42, true);
  const recordLength = 46 + nameLength + extraLength + commentLength;

  if (offset + recordLength > bytes.length) throw new Error("The archive has a truncated ZIP directory.");
  if (flags & 1) throw new Error("Password-protected ZIP files are not supported.");
  if (compressedSize === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff) {
    throw new Error("ZIP64 archives are not supported.");
  }

  return {
    name: decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)),
    method,
    compressedSize,
    size,
    localOffset,
    nextOffset: offset + recordLength,
  };
}

async function readEntryText(view, bytes, entry) {
  if (entry.size > MAX_JSON_BYTES) throw new Error(`${entry.name} is too large to import.`);
  const offset = entry.localOffset;
  if (offset + 30 > bytes.length || view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error(`The archive entry ${entry.name} is invalid.`);
  }

  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const start = offset + 30 + nameLength + extraLength;
  const end = start + entry.compressedSize;
  if (end > bytes.length) throw new Error(`The archive entry ${entry.name} is truncated.`);

  const compressed = bytes.subarray(start, end);
  let content;
  if (entry.method === 0) {
    content = compressed;
  } else if (entry.method === 8 && typeof DecompressionStream !== "undefined") {
    try {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      content = new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
      throw new Error(`Could not decompress ${entry.name} from this ZIP archive.`);
    }
  } else {
    throw new Error(`The ZIP compression used for ${entry.name} is not supported.`);
  }

  if (content.length !== entry.size) throw new Error(`The extracted size of ${entry.name} is invalid.`);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(content);
  } catch {
    throw new Error(`${entry.name} is not valid UTF-8 text.`);
  }
}

export async function parseBase44Archive(file) {
  if (!file || !Number.isFinite(file.size) || file.size < 22 || file.size > MAX_ARCHIVE_BYTES) {
    throw new Error("Choose a ZIP archive smaller than 25 MB.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let endRecord = -1;
  const searchStart = Math.max(0, bytes.length - 22 - 65535);
  for (let offset = bytes.length - 22; offset >= searchStart; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      endRecord = offset;
      break;
    }
  }
  if (endRecord < 0) throw new Error("The selected file is not a valid ZIP archive.");

  const entryCount = view.getUint16(endRecord + 10, true);
  const directorySize = view.getUint32(endRecord + 12, true);
  const directoryOffset = view.getUint32(endRecord + 16, true);
  if (entryCount > 1000 || directoryOffset + directorySize > endRecord) {
    throw new Error("The archive has an invalid ZIP directory.");
  }

  const decoder = new TextDecoder("utf-8", { fatal: true });
  const entries = new Map();
  let offset = directoryOffset;
  for (let index = 0; index < entryCount; index += 1) {
    const entry = readEntry(view, bytes, offset, decoder);
    if ([BASE44_NETWORKS_FILE, BASE44_CHANNELS_FILE].includes(entry.name)) {
      if (entries.has(entry.name)) throw new Error(`The archive contains duplicate ${entry.name} files.`);
      entries.set(entry.name, entry);
    }
    offset = entry.nextOffset;
  }

  const networksEntry = entries.get(BASE44_NETWORKS_FILE);
  const channelsEntry = entries.get(BASE44_CHANNELS_FILE);
  if (!networksEntry || !channelsEntry) {
    throw new Error("This ZIP is missing data/Network.json or data/Channel.json.");
  }

  let networks;
  let channels;
  try {
    [networks, channels] = await Promise.all([
      readEntryText(view, bytes, networksEntry).then(JSON.parse),
      readEntryText(view, bytes, channelsEntry).then(JSON.parse),
    ]);
  } catch (error) {
    throw new Error(error.message || "The exported JSON could not be read.");
  }
  if (!Array.isArray(networks) || !Array.isArray(channels)) {
    throw new Error("The exported network and channel files must contain JSON arrays.");
  }
  return { networks, channels };
}

function importedChannelName(value) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[^a-z0-9]+/, "")
    .slice(0, 30);
}

function importedText(value, maxLength, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : fallback;
}

function importedImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function importedInteger(value, max = 100000) {
  return Number.isInteger(value) && value >= 0 ? Math.min(value, max) : 0;
}

export function planBase44Import({ networks, channels }) {
  if (!Array.isArray(networks) || !Array.isArray(channels)) {
    throw new Error("The archive must include network and channel lists.");
  }
  if (networks.length > 500 || channels.length > 10000) {
    throw new Error("The archive contains more records than this importer allows.");
  }

  const ids = new Set();
  const normalizedNetworks = networks.map((network) => {
    if (!network || typeof network.id !== "string" || !/^[a-f0-9]{24}$/i.test(network.id)) {
      throw new Error("A network is missing a valid Base44 ID.");
    }
    const name = typeof network.name === "string" ? network.name.trim() : "";
    if (name.length < 2 || name.length > 60) throw new Error(`Network ${network.id} has an invalid name.`);
    if (ids.has(network.id)) throw new Error(`The archive repeats network ${network.id}.`);
    ids.add(network.id);
    return {
      sourceId: network.id.toLowerCase(),
      name,
      description: importedText(network.description, 2000),
      category: importedText(network.category, 40, "community") || "community",
      visibility: network.visibility === "public" ? "public" : "private",
      iconUrl: importedImageUrl(network.icon_url),
      bannerUrl: importedImageUrl(network.banner_url),
      features: Array.isArray(network.features)
        ? network.features.filter((feature) => typeof feature === "string").map((feature) => feature.trim().slice(0, 60)).filter(Boolean).slice(0, 12)
        : [],
    };
  });

  const networkIds = new Set(normalizedNetworks.map((network) => network.sourceId));
  const seenChannels = new Set();
  let skippedChannels = 0;
  const normalizedChannels = [];
  for (const channel of channels) {
    const networkId = typeof channel?.network_id === "string" ? channel.network_id.toLowerCase() : "";
    const name = importedChannelName(channel?.name);
    if (!networkIds.has(networkId) || !/^[a-z0-9][a-z0-9_-]{0,29}$/.test(name)) {
      skippedChannels += 1;
      continue;
    }
    const key = `${networkId}:${name}`;
    if (seenChannels.has(key)) {
      skippedChannels += 1;
      continue;
    }
    seenChannels.add(key);
    const channelType = ["text", "voice", "video", "announcement", "flash"].includes(
      String(channel.type || "").toLowerCase(),
    ) ? String(channel.type).toLowerCase() : "text";
    normalizedChannels.push({
      sourceNetworkId: networkId,
      name,
      kind: ["voice", "video"].includes(channelType) ? "voice" : "text",
      channelType,
      category: importedText(channel.category, 50)
        || (["voice", "video"].includes(channelType) ? "Voice Channels" : "Text Channels"),
      description: importedText(channel.description, 1000),
      sortOrder: importedInteger(channel.position),
      isPrivate: channel.is_private === true,
      isNsfw: channel.is_nsfw === true,
      slowmodeSeconds: importedInteger(channel.slowmode_seconds),
      autoDeleteHours: importedInteger(channel.auto_delete_hours),
    });
  }

  return { networks: normalizedNetworks, channels: normalizedChannels, skippedChannels };
}

export async function importBase44Data(client, userId, archive) {
  const plan = planBase44Import(archive);
  if (!userId) throw new Error("Sign in before importing an archive.");
  if (!globalThis.crypto?.subtle) throw new Error("Secure import is unavailable in this browser.");
  const progress = { createdServers: 0, reusedServers: 0, importedChannels: 0 };
  const channelsByNetwork = new Map();
  for (const channel of plan.channels) {
    const list = channelsByNetwork.get(channel.sourceNetworkId) || [];
    list.push(channel);
    channelsByNetwork.set(channel.sourceNetworkId, list);
  }

  try {
    for (const network of plan.networks) {
      const digest = await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(`${userId}:${network.sourceId}`),
      );
      const inviteCode = [...new Uint8Array(digest).slice(0, 12)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const { data: existing, error: lookupError } = await client
        .from("huddle_servers")
        .select("id, owner_id")
        .eq("invite_code", inviteCode)
        .maybeSingle();
      if (lookupError) throw lookupError;

      let serverId;
      if (existing) {
        if (existing.owner_id !== userId) {
          throw new Error(`Imported server "${network.name}" is linked to a different account.`);
        }
        serverId = existing.id;
        progress.reusedServers += 1;
      } else {
        const { data: server, error: insertError } = await client
          .from("huddle_servers")
          .insert({
            name: network.name,
            description: network.description,
            category: network.category,
            visibility: network.visibility,
            icon_url: network.iconUrl,
            banner_url: network.bannerUrl,
            features: network.features,
            owner_id: userId,
            invite_code: inviteCode,
          })
          .select("id")
          .single();
        if (insertError) throw insertError;
        serverId = server.id;
        progress.createdServers += 1;
      }

      const importedChannels = channelsByNetwork.get(network.sourceId) || [];
      if (importedChannels.length) {
        const { data, error } = await client
          .from("huddle_channels")
          .upsert(importedChannels.map((channel) => ({
            server_id: serverId,
            name: channel.name,
            kind: channel.kind,
            channel_type: channel.channelType,
            category: channel.category,
            description: channel.description,
            sort_order: channel.sortOrder,
            is_private: channel.isPrivate,
            is_nsfw: channel.isNsfw,
            slowmode_seconds: channel.slowmodeSeconds,
            auto_delete_hours: channel.autoDeleteHours,
            created_by: userId,
          })), { onConflict: "server_id,name", ignoreDuplicates: true })
          .select("id");
        if (error) throw error;
        progress.importedChannels += data?.length || 0;
      }
    }
  } catch (error) {
    const reason = error?.message || "The server rejected an import request.";
    throw new Error(
      `Import paused after creating ${progress.createdServers} servers and ${progress.importedChannels} channels. Re-import the same ZIP to resume safely. ${reason}`,
    );
  }

  return { ...progress, skippedChannels: plan.skippedChannels };
}
