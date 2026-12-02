import { inflateRawSync } from "node:zlib";

// ZIP data descriptors can leave local-file header sizes empty. Read the
// central directory, and inflate only the root manifest within a fixed limit.
export function packageManifestVersion(bytes, browser) {
  try {
    let end = -1;
    for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset--) {
      if (bytes.readUInt32LE(offset) === 0x06054b50 && offset + 22 + bytes.readUInt16LE(offset + 20) === bytes.length) {
        end = offset;
        break;
      }
    }
    if (end < 0 || bytes.readUInt16LE(end + 4) !== 0 || bytes.readUInt16LE(end + 6) !== 0) throw new Error();
    const count = bytes.readUInt16LE(end + 10);
    let offset = bytes.readUInt32LE(end + 16);
    let version;
    for (let entry = 0; entry < count; entry++) {
      if (bytes.readUInt32LE(offset) !== 0x02014b50) throw new Error();
      const nameLength = bytes.readUInt16LE(offset + 28);
      const name = bytes.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
      if (name === "manifest.json") {
        if (version !== undefined || bytes.readUInt16LE(offset + 8) & 1) throw new Error();
        const method = bytes.readUInt16LE(offset + 10);
        const size = bytes.readUInt32LE(offset + 24);
        if (size > 1024 * 1024) throw new Error();
        const local = bytes.readUInt32LE(offset + 42);
        if (bytes.readUInt32LE(local) !== 0x04034b50) throw new Error();
        const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
        const data = bytes.subarray(start, start + bytes.readUInt32LE(offset + 20));
        let manifest;
        if (method === 0) manifest = data;
        else if (method === 8) manifest = inflateRawSync(data, { maxOutputLength: 1024 * 1024 });
        else throw new Error();
        if (manifest.length !== size) throw new Error();
        version = JSON.parse(manifest.toString("utf8")).version;
        if (typeof version !== "string" || !/^\d+(?:\.\d+){0,3}$/.test(version)) throw new Error();
      }
      offset += 46 + nameLength + bytes.readUInt16LE(offset + 30) + bytes.readUInt16LE(offset + 32);
    }
    if (!version) throw new Error();
    return version;
  } catch {
    throw new Error(`${browser} package must be a valid ZIP with one root manifest.json and a valid version.`);
  }
}
