#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generateReference } from "./generate-reference.mjs";
import { runConverterSelfTest } from "./convert-openbadges.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMA_DIR = path.join(ROOT, "schema");
const VECTORS_DIR = path.join(ROOT, "test/vectors");

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const MAX_ZIP_UNPACKED_BYTES = 250 * 1024 * 1024;

// RFC 8785 (JCS) canonical JSON serializer
export function jcs(value) {
  if (value === null || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Non-finite number has no canonical form");
    return Object.is(value, -0) ? "0" : JSON.stringify(value);
  }
  if (typeof value === "string") {
    // Reject lone surrogates per RFC 8785 / SPEC.md
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = value.charCodeAt(i + 1);
        if (!(next >= 0xdc00 && next <= 0xdfff)) throw new Error("Lone high surrogate");
        i++;
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        throw new Error("Lone low surrogate");
      }
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map(jcs).join(",") + "]";
  if (typeof value === "object") {
    const keys = Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return (
      "{" +
      keys
        .filter((k) => value[k] !== undefined)
        .map((k) => {
          if (k === "__proto__") throw new Error("Forbidden key __proto__");
          return jcs(k) + ":" + jcs(value[k]);
        })
        .join(",") +
      "}"
    );
  }
  throw new Error(`Unsupported JSON value type: ${typeof value}`);
}

export function sha256Hex(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

export function dssePae(payloadType, payloadBuf) {
  const typeBuf = Buffer.from(payloadType, "utf8");
  return Buffer.concat([
    Buffer.from(`DSSEv1 ${typeBuf.length} `, "utf8"),
    typeBuf,
    Buffer.from(` ${payloadBuf.length} `, "utf8"),
    payloadBuf,
  ]);
}

export function verifyEd25519Raw(rawPubBase64, msgBuf, sigBase64) {
  const rawPub = Buffer.from(rawPubBase64, "base64");
  const keyObj = crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, rawPub]),
    format: "der",
    type: "spki",
  });
  return crypto.verify(null, msgBuf, keyObj, Buffer.from(sigBase64, "base64"));
}

// Strict JSON parser that refuses duplicate object keys and __proto__
export function parseStrictJson(text) {
  let i = 0;
  const len = text.length;
  const skipWs = () => {
    while (i < len && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) i++;
  };
  const parseString = () => {
    if (text[i] !== '"') throw new Error(`Expected '"' at ${i}`);
    const start = i++;
    while (i < len) {
      const ch = text[i++];
      if (ch === "\\") {
        i++;
      } else if (ch === '"') {
        return JSON.parse(text.slice(start, i));
      }
    }
    throw new Error("Unterminated string");
  };
  const parseValue = () => {
    skipWs();
    if (i >= len) throw new Error("Unexpected end of JSON");
    const ch = text[i];
    if (ch === "{") {
      i++;
      skipWs();
      const obj = Object.create(null);
      const seen = new Set();
      if (text[i] === "}") {
        i++;
        return Object.assign({}, obj);
      }
      while (true) {
        skipWs();
        const key = parseString();
        if (key === "__proto__") throw new Error("Forbidden key '__proto__'");
        if (seen.has(key)) throw new Error(`Duplicate JSON key '${key}'`);
        seen.add(key);
        skipWs();
        if (text[i] !== ":") throw new Error(`Expected ':' at ${i}`);
        i++;
        obj[key] = parseValue();
        skipWs();
        if (text[i] === "}") {
          i++;
          return Object.assign({}, obj);
        }
        if (text[i] !== ",") throw new Error(`Expected ',' or '}' at ${i}`);
        i++;
      }
    }
    if (ch === "[") {
      i++;
      skipWs();
      const arr = [];
      if (text[i] === "]") {
        i++;
        return arr;
      }
      while (true) {
        arr.push(parseValue());
        skipWs();
        if (text[i] === "]") {
          i++;
          return arr;
        }
        if (text[i] !== ",") throw new Error(`Expected ',' or ']' at ${i}`);
        i++;
      }
    }
    if (ch === '"') return parseString();
    const start = i;
    while (i < len && !",]} \t\n\r".includes(text[i])) i++;
    return JSON.parse(text.slice(start, i));
  };
  const val = parseValue();
  skipWs();
  if (i !== len) throw new Error(`Trailing characters at ${i}`);
  return val;
}

function isValidPartialDate(str) {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(str);
  if (!m) return false;
  if (!m[3]) return true;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function validateAgainstSchema(value, schema, root = schema, loc = "$") {
  if (schema.$ref) {
    const defName = schema.$ref.replace(/^#\/\$defs\//, "");
    const target = root.$defs?.[defName];
    if (!target) throw new Error(`Broken $ref ${schema.$ref} at ${loc}`);
    return validateAgainstSchema(value, target, root, loc);
  }
  if (schema.oneOf) {
    let matches = 0;
    const errs = [];
    for (const branch of schema.oneOf) {
      try {
        validateAgainstSchema(value, branch, root, loc);
        matches++;
      } catch (e) {
        errs.push(e.message);
      }
    }
    if (matches !== 1) {
      throw new Error(`oneOf matched ${matches} branches at ${loc}: ${errs.join(" | ")}`);
    }
    return;
  }
  if (schema.const !== undefined && value !== schema.const) {
    throw new Error(`Expected const ${schema.const} at ${loc}, got ${value}`);
  }
  if (schema.enum && !schema.enum.includes(value)) {
    throw new Error(`Value '${value}' not in enum at ${loc}`);
  }
  if (schema.type === "object") {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new Error(`Expected object at ${loc}`);
    }
    for (const req of schema.required || []) {
      if (!(req in value)) throw new Error(`Missing required '${req}' at ${loc}`);
    }
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties && k in schema.properties) {
        validateAgainstSchema(v, schema.properties[k], root, `${loc}.${k}`);
      } else if (schema.additionalProperties === false) {
        throw new Error(`Unexpected property '${k}' at ${loc}`);
      }
    }
  } else if (schema.type === "array") {
    if (!Array.isArray(value)) throw new Error(`Expected array at ${loc}`);
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      throw new Error(`Array too short at ${loc}`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      throw new Error(`Array too long at ${loc}`);
    }
    if (schema.items) {
      value.forEach((item, idx) =>
        validateAgainstSchema(item, schema.items, root, `${loc}[${idx}]`),
      );
    }
  } else if (schema.type === "string") {
    if (typeof value !== "string") throw new Error(`Expected string at ${loc}`);
    const trimmed = value.trim();
    if (schema.minLength !== undefined && trimmed.length < schema.minLength) {
      throw new Error(`String too short after trim at ${loc}`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      throw new Error(`String exceeds maxLength at ${loc}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      throw new Error(`String '${value}' failed pattern at ${loc}`);
    }
    if (
      schema.pattern === "^\\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\\d|3[01]))?)?$" &&
      !isValidPartialDate(value)
    ) {
      throw new Error(`Invalid calendar date '${value}' at ${loc}`);
    }
  } else if (schema.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`Expected number at ${loc}`);
    }
    if (schema.minimum !== undefined && value < schema.minimum) {
      throw new Error(`Number below minimum at ${loc}`);
    }
  } else if (schema.type === "integer") {
    if (!Number.isInteger(value)) throw new Error(`Expected integer at ${loc}`);
    if (schema.minimum !== undefined && value < schema.minimum) {
      throw new Error(`Integer below minimum at ${loc}`);
    }
  } else if (schema.type === "boolean") {
    if (typeof value !== "boolean") throw new Error(`Expected boolean at ${loc}`);
  }
}

const SHARED_FIELDS = new Set([
  "nonce",
  "recordedAt",
  "method",
  "occurredOn",
  "occurredAt",
  "note",
  "marks",
  "attachments",
  "codes",
]);

function checkSemanticRules(kind, predicate, manifest) {
  if (kind === "core/genesis" && manifest) {
    const vocab = manifest.vocabularies.find((v) => v.name === predicate.vocabulary);
    if (vocab && !vocab.subjectKinds.includes(predicate.subjectKind)) {
      throw new Error(
        `Invalid subjectKind '${predicate.subjectKind}' for vocabulary '${predicate.vocabulary}'`,
      );
    }
  }
  if (kind === "core/checkpoint") {
    if (predicate.sequence > 1 && !predicate.previousCheckpoint) {
      throw new Error("core/checkpoint requires 'previousCheckpoint' when sequence > 1");
    }
  }
  const ownKeys = Object.keys(predicate).filter((k) => !SHARED_FIELDS.has(k));
  if (
    [
      "animal/identity",
      "property/description",
      "machinery/specification",
      "valuable/description",
      "valuable/creation",
      "curriculum/overview",
      "creative/work",
      "supply/specification",
      "infrastructure/design",
      "ai/model_card",
      "environment/site",
      "logbook/profile",
      "organization/formation",
      "hardware/build",
    ].includes(kind) &&
    ownKeys.length === 0
  ) {
    throw new Error(`${kind} must state at least one of its own fields`);
  }
  if (
    kind === "animal/parentage" &&
    !("parentId" in predicate) &&
    !("parentIdentifier" in predicate) &&
    !("parentName" in predicate)
  ) {
    throw new Error("animal/parentage must name the parent in at least one way");
  }
  if (kind === "case/custody") {
    if (["transferred", "checked_out"].includes(predicate.action) && !predicate.to) {
      throw new Error("case/custody requires 'to' for transferred/checked_out");
    }
    if (predicate.action === "correction" && !predicate.note) {
      throw new Error("case/custody requires 'note' for correction");
    }
  }
}

// Pure-Node ZIP central directory reader for .hari.zip verification
function verifyZipArchive(zipPath, expectedRecordBuf, expectedAttachments) {
  const buf = fs.readFileSync(zipPath);
  // Locate End of Central Directory (0x06054b50)
  let eocd = -1;
  for (let pos = buf.length - 22; pos >= Math.max(0, buf.length - 65557); pos--) {
    if (buf.readUInt32LE(pos) === 0x06054b50) {
      eocd = pos;
      break;
    }
  }
  if (eocd === -1) throw new Error(`Invalid ZIP archive: ${zipPath}`);

  const totalEntries = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);

  let pos = cdOffset;
  let totalUnpacked = 0;
  const entries = [];
  for (let idx = 0; idx < totalEntries; idx++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error("Bad central directory entry");
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    totalUnpacked += uncompSize;
    if (totalUnpacked > MAX_ZIP_UNPACKED_BYTES) {
      throw new Error(`ZIP unpacked size exceeds 250 MB limit: ${zipPath}`);
    }

    if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error("Bad local file header");
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);
    const data = method === 0 ? rawData : method === 8 ? zlib.inflateRawSync(rawData) : null;
    if (!data) throw new Error(`Unsupported ZIP compression method ${method}`);
    entries.push({ name, method, data });
  }

  if (entries.length < 2) throw new Error(`ZIP too few entries: ${zipPath}`);
  if (entries[0].name !== "mimetype") throw new Error(`First ZIP entry must be mimetype, got ${entries[0].name}`);
  if (entries[0].method !== 0) throw new Error("mimetype entry must be stored uncompressed");
  if (entries[0].data.toString("utf8") !== "application/vnd.zoptiks.hari+zip") {
    throw new Error("Bad mimetype content in ZIP");
  }

  const recordEntry = entries.find((e) => e.name === "record.hari");
  if (!recordEntry) throw new Error("Missing record.hari in ZIP");
  if (!recordEntry.data.equals(expectedRecordBuf)) {
    throw new Error(`record.hari in ${zipPath} does not match standalone .hari`);
  }

  const foundAttachments = new Set();
  for (const e of entries) {
    if (e.name === "mimetype" || e.name === "record.hari") continue;
    if (!/^attachments\/[0-9a-f]{64}$/.test(e.name)) {
      throw new Error(`Unexpected ZIP entry path: ${e.name}`);
    }
    const expectedSha = e.name.slice("attachments/".length);
    const actualSha = sha256Hex(e.data);
    if (actualSha !== expectedSha) {
      throw new Error(`Attachment SHA-256 mismatch in ${zipPath}: ${expectedSha} vs ${actualSha}`);
    }
    foundAttachments.add(expectedSha);
  }

  for (const sha of expectedAttachments) {
    if (!foundAttachments.has(sha)) {
      throw new Error(`Missing attachment ${sha} in ${zipPath}`);
    }
  }
}

export function loadManifest() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "vocabularies.json"), "utf8"));
}

export function evaluateRecord(record, keys, manifest = loadManifest()) {
  const roleQuals = Object.fromEntries(
    Object.entries(manifest.roles).map(([role, list]) => [role, new Set(list)]),
  );
  const authorityPartyFields = manifest.authorityPartyFields || {};

  const statements = record.statements;
  const genesis = statements[0].statement;
  const vocabulary = genesis.predicate.vocabulary;
  const genesisDigest = sha256Hex(Buffer.from(jcs(genesis), "utf8"));
  if (record.id !== `urn:hari:sha256:${genesisDigest}`) {
    throw new Error(`Record id mismatch: ${record.id} vs ${genesisDigest}`);
  }

  const seenDigests = new Set();
  const parsed = [];
  const attachments = new Set();

  for (let i = 0; i < statements.length; i++) {
    const { statement, signatures } = statements[i];
    const payloadBuf = Buffer.from(jcs(statement), "utf8");
    const digest = sha256Hex(payloadBuf);
    if (seenDigests.has(digest)) throw new Error(`Duplicate statement digest ${digest}`);
    seenDigests.add(digest);

    const pae = dssePae("application/vnd.in-toto+json", payloadBuf);

    if (i === 0) {
      if (statement.predicateType !== "https://w3id.org/hari/core/genesis/v0.1") {
        throw new Error("First statement must be core/genesis");
      }
    } else {
      if (statement.predicateType === "https://w3id.org/hari/core/genesis/v0.1") {
        throw new Error("Only the first statement may be core/genesis");
      }
      const sub = statement.subject[0];
      if (sub.name !== record.id || sub.digest.sha256 !== genesisDigest) {
        throw new Error(`Subject mismatch on statement ${i}`);
      }
    }

    const m = /^https:\/\/w3id\.org\/hari\/([a-z][a-z0-9_]*\/[a-z][a-z0-9_]*)\/v0\.1$/.exec(
      statement.predicateType,
    );
    if (!m) throw new Error(`Bad predicateType: ${statement.predicateType}`);
    const kind = m[1];
    const kindVocab = kind.split("/")[0];
    if (kindVocab !== "core" && kindVocab !== vocabulary) {
      throw new Error(`Foreign vocabulary kind ${kind} in ${vocabulary} record`);
    }

    const signedBy = [];
    for (const s of signatures) {
      const keyInfo = keys[s.keyid];
      if (!keyInfo) continue;
      if (!verifyEd25519Raw(keyInfo.publicKey, pae, s.sig)) {
        throw new Error(`Invalid signature by ${s.keyid} on ${digest}`);
      }
      // Key validity window & compromise rules (50-year key lifecycle)
      if (!isKeyValidForSignature(keyInfo, s, statement.predicate.recordedAt)) {
        continue;
      }
      if (!signedBy.includes(keyInfo.party)) signedBy.push(keyInfo.party);
    }

    if (Array.isArray(statement.predicate.attachments)) {
      for (const a of statement.predicate.attachments) attachments.add(a.sha256);
    }

    parsed.push({ kind, digest, statement, signedBy });
  }

  const agreements = new Map();
  const disputes = new Set();
  const retractions = new Set();
  const byDigest = new Map(parsed.map((p) => [p.digest, p]));

  for (const p of parsed) {
    if (p.kind === "core/endorsement" && p.signedBy.length > 0) {
      const target = p.statement.predicate.statement;
      if (p.statement.predicate.verdict === "disputes") {
        disputes.add(target);
      } else if (p.statement.predicate.verdict === "agrees") {
        if (!agreements.has(target)) agreements.set(target, new Set());
        for (const party of p.signedBy) agreements.get(target).add(party);
      }
    }
    if (p.kind === "core/retraction" && p.signedBy.length > 0) {
      const target = byDigest.get(p.statement.predicate.statement);
      if (target && p.signedBy.some((party) => target.signedBy.includes(party))) {
        retractions.add(target.digest);
      }
    }
  }

  const partyRoles = new Map();
  for (const info of Object.values(keys)) {
    if (!partyRoles.has(info.party)) partyRoles.set(info.party, new Set());
    for (const r of info.roles) partyRoles.get(info.party).add(r);
  }

  const PROVABLE = new Set(["animal/identity", "animal/parentage", "animal/genetic"]);
  const idKey = (val) =>
    val && typeof val === "object" ? JSON.stringify([val.scheme, val.value]) : "";
  const activeIdentifiers = new Set(
    parsed
      .filter(
        (p) =>
          p.kind === "core/identifier" &&
          p.statement.predicate.status !== "removed" &&
          !retractions.has(p.digest) &&
          p.signedBy.length > 0,
      )
      .map((p) => idKey(p.statement.predicate.identifier)),
  );

  const facts = parsed.map((p) => {
    const endorsers = new Set(p.signedBy);
    for (const party of agreements.get(p.digest) || []) endorsers.add(party);

    let level = 0;
    if (p.signedBy.length >= 1) level = 1;
    if (endorsers.size >= 2) level = 2;

    const qualKey = `${vocabulary}:${p.kind}`;
    const authorityField = authorityPartyFields[p.kind];
    const namedAuthorityId = authorityField ? p.statement.predicate[authorityField]?.id : undefined;

    for (const party of endorsers) {
      // Signer-to-party binding: when the statement names its issuing authority,
      // only that party (or a registry/authority/examiner/authenticator) matches if required.
      // Specifically: for authorityPartyFields, a qualified role elevates to level 3 only if
      // the signer's party matches the named authority party id.
      if (namedAuthorityId && party !== namedAuthorityId) {
        // Note: registries and statutory authorities can still attest to credentials/licenses
        // issued by institutions, but an institution/examiner/manufacturer cannot spoof another party.
        const roles = partyRoles.get(party) || new Set();
        const isIndependentOversight = roles.has("registry") || roles.has("authority");
        if (!isIndependentOversight) continue;
      }
      for (const role of partyRoles.get(party) || []) {
        if (roleQuals[role]?.has(qualKey)) {
          level = Math.max(level, 3);
        }
      }
    }

    if (
      PROVABLE.has(p.kind) &&
      p.statement.predicate.method === "laboratory" &&
      activeIdentifiers.has(idKey(p.statement.predicate.identifierChecked)) &&
      [...endorsers].some((party) => partyRoles.get(party)?.has("laboratory"))
    ) {
      level = 4;
    }

    return {
      kind: p.kind,
      digest: p.digest,
      level,
      signedBy: p.signedBy,
      isDisputed: disputes.has(p.digest),
      isRetracted: retractions.has(p.digest),
    };
  });

  // Verify any core/checkpoint statements for per-signer completeness
  verifyCheckpoints(parsed, record.withheld || []);

  return {
    id: record.id,
    vocabulary,
    withheld: (record.withheld || []).length,
    attachments: [...attachments],
    facts,
  };
}

function isKeyValidForSignature(keyInfo, sigObj, recordedAt) {
  const tsTime = sigObj.timestamp?.time ? Date.parse(sigObj.timestamp.time) : null;
  const effectiveTime = tsTime ?? Date.parse(recordedAt);

  if (keyInfo.revokedReason === "compromised") {
    // A compromised key requires a third-party timestamp strictly before revokedAt
    if (tsTime === null) return false;
    if (keyInfo.revokedAt && tsTime >= Date.parse(keyInfo.revokedAt)) return false;
  } else if (keyInfo.revokedAt && effectiveTime >= Date.parse(keyInfo.revokedAt)) {
    return false;
  }

  if (keyInfo.validFrom && effectiveTime < Date.parse(keyInfo.validFrom)) return false;
  if (keyInfo.validUntil && effectiveTime >= Date.parse(keyInfo.validUntil)) return false;
  return true;
}

export function verifyCheckpoints(parsed, withheld) {
  const checkpointsByParty = new Map();
  for (let idx = 0; idx < parsed.length; idx++) {
    const p = parsed[idx];
    if (p.kind !== "core/checkpoint" || p.signedBy.length === 0) continue;
    for (const party of p.signedBy) {
      if (!checkpointsByParty.has(party)) checkpointsByParty.set(party, []);
      checkpointsByParty.get(party).push({ ...p, idx });
    }
  }

  const withheldSet = new Set(withheld);
  for (const [party, list] of checkpointsByParty.entries()) {
    list.sort((a, b) => a.statement.predicate.sequence - b.statement.predicate.sequence);
    let prevDigest = null;
    for (let i = 0; i < list.length; i++) {
      const cp = list[i];
      const pred = cp.statement.predicate;
      if (pred.sequence !== i + 1) {
        throw new Error(`Checkpoint sequence gap for ${party}: expected ${i + 1}, got ${pred.sequence}`);
      }
      if (i > 0 && pred.previousCheckpoint !== prevDigest) {
        throw new Error(`Checkpoint chain broken for ${party} at sequence ${pred.sequence}`);
      }
      prevDigest = cp.digest;

      // Gather non-checkpoint statements signed by this party appearing up to this checkpoint
      const presentDigests = parsed
        .slice(0, cp.idx)
        .filter((s) => s.kind !== "core/checkpoint" && s.signedBy.includes(party))
        .map((s) => s.digest);

      if (presentDigests.length === pred.statementCount) {
        const sortedDigests = [...presentDigests].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        const computed = sha256Hex(Buffer.from(sortedDigests.join("\n"), "utf8"));
        if (computed !== pred.digestsHash) {
          throw new Error(`Checkpoint digestsHash mismatch for ${party} at sequence ${pred.sequence}`);
        }
      } else if (presentDigests.length < pred.statementCount) {
        const missingCount = pred.statementCount - presentDigests.length;
        if (withheldSet.size < missingCount) {
          throw new Error(
            `Silent omission detected for ${party}: checkpoint requires ${pred.statementCount} statements, only ${presentDigests.length} present and ${withheldSet.size} withheld`,
          );
        }
      } else {
        throw new Error(
          `Checkpoint count mismatch for ${party}: expected at most ${pred.statementCount}, found ${presentDigests.length}`,
        );
      }
    }
  }
}

function runAllChecks() {
  const manifest = loadManifest();

  // 1. Check REFERENCE.md is in sync with schema/ + vocabularies.json
  const { doc, totalKinds, totalOwnFields } = generateReference();
  const currentRef = fs.readFileSync(path.join(ROOT, "REFERENCE.md"), "utf8");
  if (currentRef !== doc) {
    throw new Error("REFERENCE.md is out of date. Run: node scripts/generate-reference.mjs");
  }
  console.log(`PASS REFERENCE.md sync (${totalKinds} kinds, ${totalOwnFields} own fields)`);

  // 2. Audit every schema file & verify 1-to-1 match with vocabularies.json
  const recordSchema = parseStrictJson(
    fs.readFileSync(path.join(SCHEMA_DIR, "record/v0.1.json"), "utf8"),
  );
  const schemasByKind = new Map();
  const manifestKinds = new Set();

  for (const vocab of manifest.vocabularies) {
    for (const kind of vocab.kinds) {
      const fullKind = `${vocab.name}/${kind}`;
      manifestKinds.add(fullKind);
      const schemaPath = path.join(SCHEMA_DIR, vocab.name, kind, "v0.1.json");
      const s = parseStrictJson(fs.readFileSync(schemaPath, "utf8"));
      if (s.$schema !== "https://json-schema.org/draft/2020-12/schema") {
        throw new Error(`Bad $schema in ${fullKind}`);
      }
      if (s.$id !== `https://w3id.org/hari/${fullKind}/v0.1`) {
        throw new Error(`Bad $id in ${fullKind}`);
      }
      if (s.title !== fullKind) throw new Error(`Bad title in ${fullKind}`);

      const checkRefsAndRegex = (obj) => {
        if (!obj || typeof obj !== "object") return;
        if (typeof obj.pattern === "string") {
          const compiled = new RegExp(obj.pattern);
          if (!compiled.source) throw new Error(`Empty pattern in ${fullKind}`);
        }
        if (typeof obj.$ref === "string") {
          const def = obj.$ref.replace(/^#\/\$defs\//, "");
          if (!s.$defs?.[def]) throw new Error(`Missing $defs.${def} in ${fullKind}`);
        }
        for (const v of Object.values(obj)) checkRefsAndRegex(v);
      };
      checkRefsAndRegex(s);
      schemasByKind.set(fullKind, s);
    }
  }

  // Ensure no orphan schema directories exist on disk
  for (const dir of fs.readdirSync(SCHEMA_DIR)) {
    if (dir === "record") continue;
    for (const kind of fs.readdirSync(path.join(SCHEMA_DIR, dir))) {
      const fullKind = `${dir}/${kind}`;
      if (!manifestKinds.has(fullKind)) {
        throw new Error(`Orphan schema not listed in vocabularies.json: ${fullKind}`);
      }
    }
  }
  // Ensure every kind in vocabularies.json has a display contract entry
  for (const fullKind of manifestKinds) {
    if (!manifest.display?.[fullKind]?.label) {
      throw new Error(`Missing display contract entry in vocabularies.json for ${fullKind}`);
    }
  }
  console.log(`PASS schema audit (${schemasByKind.size} kind schemas + record schema + display contract)`);

  // 3. Verify every test vector in test/vectors/
  const keys = parseStrictJson(
    fs.readFileSync(path.join(VECTORS_DIR, "keys.json"), "utf8"),
  );
  const vectorFiles = fs
    .readdirSync(VECTORS_DIR)
    .filter((f) => f.endsWith(".hari"))
    .sort();

  for (const file of vectorFiles) {
    const name = file.slice(0, -".hari".length);
    const hariPath = path.join(VECTORS_DIR, file);
    const zipPath = path.join(VECTORS_DIR, `${name}.hari.zip`);
    const expPath = path.join(VECTORS_DIR, `${name}.expected.json`);

    const rawBuf = fs.readFileSync(hariPath);
    const rec = parseStrictJson(rawBuf.toString("utf8"));
    validateAgainstSchema(rec, recordSchema);

    for (let i = 0; i < rec.statements.length; i++) {
      const stmt = rec.statements[i].statement;
      const m = /^https:\/\/w3id\.org\/hari\/([a-z][a-z0-9_]*\/[a-z][a-z0-9_]*)\/v0\.1$/.exec(
        stmt.predicateType,
      );
      if (!m) throw new Error(`Bad predicateType in ${file}[${i}]`);
      const kindSchema = schemasByKind.get(m[1]);
      if (!kindSchema) throw new Error(`Unknown kind ${m[1]} in ${file}[${i}]`);
      validateAgainstSchema(stmt.predicate, kindSchema);
      checkSemanticRules(m[1], stmt.predicate, manifest);
    }

    const actual = evaluateRecord(rec, keys, manifest);
    const expected = parseStrictJson(fs.readFileSync(expPath, "utf8"));
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(
        `Expected output mismatch on ${file}:\nActual: ${JSON.stringify(actual, null, 2)}\nExpected: ${JSON.stringify(expected, null, 2)}`,
      );
    }

    if (fs.existsSync(zipPath)) {
      verifyZipArchive(zipPath, rawBuf, actual.attachments);
    }
    console.log(
      `PASS vector: ${file} (${actual.facts.length} facts, withheld=${actual.withheld}, attachments=${actual.attachments.length})`,
    );
  }

  // 4. Negative check: prove core/checkpoint detects silent omission
  const cpPath = path.join(VECTORS_DIR, "checkpoint.hari");
  if (fs.existsSync(cpPath)) {
    const tampered = parseStrictJson(fs.readFileSync(cpPath, "utf8"));
    // Silently drop statement[1] without listing it in withheld
    tampered.statements.splice(1, 1);
    let caught = false;
    try {
      evaluateRecord(tampered, keys, manifest);
    } catch (err) {
      if (/Silent omission detected|Checkpoint/.test(err.message)) caught = true;
    }
    if (!caught) {
      throw new Error("Expected core/checkpoint to detect silent omission, but it passed!");
    }
    console.log("PASS negative check: core/checkpoint detects silent statement omission");
  }

  // 5. Verify Open Badges 3.0 / W3C VC round-trip converter
  const conv = runConverterSelfTest();
  console.log(
    `PASS converter: Open Badges 3.0 round-trip (reported ${conv.exportLost.length} lost items)`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  runAllChecks();
}
