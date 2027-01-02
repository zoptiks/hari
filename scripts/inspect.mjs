#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  evaluateRecord,
  loadManifest,
  parseStrictJson,
  sha256Hex,
} from "./verify.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LEVEL_NAMES = ["Unverified", "Claimed", "Confirmed", "Authoritative", "Proven"];

function getNested(obj, dotted) {
  if (!dotted || !obj) return undefined;
  return dotted.split(".").reduce((acc, part) => (acc && typeof acc === "object" ? acc[part] : undefined), obj);
}

function readHariInput(filePath) {
  const buf = fs.readFileSync(filePath);
  if (!filePath.endsWith(".zip")) {
    return { record: parseStrictJson(buf.toString("utf8")), packedAttachments: null };
  }
  // Minimal ZIP central directory reader
  let eocd = -1;
  for (let pos = buf.length - 22; pos >= Math.max(0, buf.length - 65557); pos--) {
    if (buf.readUInt32LE(pos) === 0x06054b50) {
      eocd = pos;
      break;
    }
  }
  if (eocd === -1) throw new Error(`Not a valid .hari.zip archive: ${filePath}`);
  const totalEntries = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  let recordText = null;
  const packedAttachments = new Set();

  for (let i = 0; i < totalEntries; i++) {
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const raw = buf.subarray(localOffset + 30 + lNameLen + lExtraLen, localOffset + 30 + lNameLen + lExtraLen + compSize);
    const data = method === 0 ? raw : zlib.inflateRawSync(raw);

    if (name === "record.hari") {
      recordText = data.toString("utf8");
    } else if (name.startsWith("attachments/")) {
      const expected = name.slice("attachments/".length);
      if (sha256Hex(data) !== expected) throw new Error(`Attachment hash mismatch for ${name}`);
      packedAttachments.add(expected);
    }
  }
  if (!recordText) throw new Error("ZIP archive missing record.hari");
  return { record: parseStrictJson(recordText), packedAttachments };
}

export function inspectRecord(filePath, keysPath = path.join(ROOT, "test/vectors/keys.json")) {
  const manifest = loadManifest();
  const keys = fs.existsSync(keysPath)
    ? parseStrictJson(fs.readFileSync(keysPath, "utf8"))
    : {};
  const { record, packedAttachments } = readHariInput(filePath);
  const result = evaluateRecord(record, keys, manifest);
  const vocabMeta = manifest.vocabularies.find((v) => v.name === result.vocabulary);

  const items = result.facts.map((fact, idx) => {
    const stmt = record.statements[idx].statement;
    const pred = stmt.predicate;
    const hint = manifest.display[fact.kind] || { label: fact.kind };

    const title = getNested(pred, hint.titleField);
    const category = getNested(pred, hint.categoryField);
    const status = getNested(pred, hint.statusField);
    const summary = getNested(pred, hint.summaryField);

    return {
      index: idx,
      kind: fact.kind,
      label: hint.label,
      digest: fact.digest,
      level: fact.level,
      levelName: LEVEL_NAMES[fact.level] || "Unknown",
      signedBy: fact.signedBy,
      isDisputed: fact.isDisputed,
      isRetracted: fact.isRetracted,
      date: pred.occurredOn || pred.occurredAt || pred.recordedAt,
      title: title !== undefined ? String(title) : "",
      category: category !== undefined ? String(category) : "",
      status: status !== undefined ? String(status) : "",
      summary: summary !== undefined ? String(summary) : "",
      marks: pred.marks || [],
      statusCheck: pred.statusCheck || null,
      attachments: (pred.attachments || []).map((a) => ({
        ...a,
        presentInZip: packedAttachments ? packedAttachments.has(a.sha256) : null,
      })),
    };
  });

  const warnings = [];
  if (result.withheld > 0) {
    warnings.push(`${result.withheld} statement(s) withheld from this copy.`);
  }
  const liveUrls = items.filter((i) => i.statusCheck).map((i) => `${i.label}: ${i.statusCheck}`);
  if (liveUrls.length > 0) {
    warnings.push(
      `Offline view only; live status not checked for ${liveUrls.join("; ")}.`,
    );
  }
  if (["education", "health"].includes(result.vocabulary)) {
    const hasBoundParty = items.some((i) => i.kind === "core/party" && i.signedBy.length >= 2);
    const hasCommitment = record.statements.some((s) => Boolean(s.statement.predicate.holderCommitment));
    if (!hasBoundParty && !hasCommitment) {
      warnings.push(
        `Person-centric ${result.vocabulary} record has no issuer-signed core/party or holderCommitment.`,
      );
    }
  }

  return {
    id: result.id,
    vocabulary: result.vocabulary,
    vocabularyStatus: vocabMeta?.status || "unknown",
    subjectKind: record.statements[0].statement.predicate.subjectKind,
    withheld: result.withheld,
    attachments: result.attachments,
    warnings,
    items,
  };
}

export function renderText(report) {
  const lines = [];
  lines.push(`Record: ${report.id}`);
  lines.push(
    `Type:   ${report.vocabulary} (${report.vocabularyStatus}) / ${report.subjectKind} · ${report.items.length} facts · ${report.withheld} withheld`,
  );
  if (report.warnings.length > 0) {
    lines.push("Notes:");
    for (const w of report.warnings) lines.push(`  ! ${w}`);
  }
  lines.push("");
  for (const item of report.items) {
    const flags = [];
    if (item.isDisputed) flags.push("DISPUTED");
    if (item.isRetracted) flags.push("RETRACTED");
    if (item.marks.length) flags.push(`marks:${item.marks.join(",")}`);
    const headline = [item.category, item.title, item.status ? `[${item.status}]` : ""]
      .filter(Boolean)
      .join(" · ");
    lines.push(
      `[${item.level} ${item.levelName}] ${item.label}${headline ? ` — ${headline}` : ""}${flags.length ? ` (${flags.join(" ")})` : ""}`,
    );
    if (item.summary && item.summary !== item.title) {
      lines.push(`    ${item.summary}`);
    }
    const signers = item.signedBy.length ? item.signedBy.join(", ") : "unsigned / untrusted";
    lines.push(`    date: ${item.date} · signed by: ${signers}`);
    for (const att of item.attachments) {
      const zipNote = att.presentInZip === null ? "" : att.presentInZip ? " [in zip]" : " [missing]";
      lines.push(`    attachment: ${att.name} (${att.mediaType}, ${att.sha256.slice(0, 12)}…)${zipNote}`);
    }
  }
  return lines.join("\n");
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderHtml(report) {
  const cards = report.items
    .map((item) => {
      const badges = [
        `<span class="lvl lvl-${item.level}">${item.level} · ${esc(item.levelName)}</span>`,
        item.status ? `<span class="tag">${esc(item.status)}</span>` : "",
        item.isDisputed ? `<span class="tag warn">DISPUTED</span>` : "",
        item.isRetracted ? `<span class="tag warn">RETRACTED</span>` : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<article class="card">
  <header><strong>${esc(item.label)}</strong> <code>${esc(item.kind)}</code> ${badges}</header>
  ${item.title || item.category ? `<p class="headline">${esc([item.category, item.title].filter(Boolean).join(" — "))}</p>` : ""}
  ${item.summary && item.summary !== item.title ? `<p>${esc(item.summary)}</p>` : ""}
  <footer>${esc(item.date)} · signed by ${esc(item.signedBy.join(", ") || "none")}</footer>
</article>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>.hari inspector — ${esc(report.vocabulary)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1rem; color: #1a1a1a; line-height: 1.5; }
  code { font-size: .85em; background: #f2f4f7; padding: .1rem .35rem; border-radius: 4px; }
  .meta { color: #555; margin-bottom: 1rem; }
  .warn-box { background: #fff8e6; border-left: 4px solid #d97706; padding: .75rem 1rem; margin: 1rem 0; }
  .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 1rem; margin-bottom: .75rem; }
  .card header { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
  .card footer { color: #666; font-size: .85rem; margin-top: .5rem; }
  .headline { font-weight: 600; margin: .4rem 0; }
  .lvl, .tag { font-size: .75rem; padding: .15rem .45rem; border-radius: 999px; background: #eef2ff; color: #3730a3; }
  .lvl-0 { background: #fee2e2; color: #991b1b; }
  .lvl-2 { background: #e0f2fe; color: #075985; }
  .lvl-3, .lvl-4 { background: #dcfce7; color: #166534; }
  .tag.warn { background: #fef3c7; color: #92400e; }
</style>
</head>
<body>
<h1>.hari record · ${esc(report.vocabulary)} / ${esc(report.subjectKind)}</h1>
<p class="meta"><code>${esc(report.id)}</code> · status: <strong>${esc(report.vocabularyStatus)}</strong> · ${report.items.length} facts · ${report.withheld} withheld</p>
${report.warnings.length ? `<div class="warn-box">${report.warnings.map((w) => `<div>${esc(w)}</div>`).join("")}</div>` : ""}
${cards}
</body>
</html>\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    console.log(
      "Usage: node scripts/inspect.mjs <file.hari|file.hari.zip> [--keys keys.json | --example-keys] [--json] [--html [out.html]]",
    );
    process.exit(0);
  }
  let filePath = null;
  let keysPath = null;
  let useExampleKeys = false;
  let wantJson = false;
  let wantHtml = false;
  let htmlOutPath = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--keys") {
      keysPath = args[++i];
      if (!keysPath) {
        console.error("Error: --keys requires a path to a keys.json file.");
        process.exit(1);
      }
    } else if (arg === "--example-keys") {
      useExampleKeys = true;
    } else if (arg === "--json") {
      wantJson = true;
    } else if (arg === "--html") {
      wantHtml = true;
      if (args[i + 1] && !args[i + 1].startsWith("--")) {
        htmlOutPath = args[++i];
      }
    } else if (arg.startsWith("-")) {
      console.error(`Error: Unknown option "${arg}".`);
      process.exit(1);
    } else if (!filePath) {
      filePath = arg;
    } else {
      console.error(
        `Error: Unexpected argument "${arg}". Pass a key file with --keys ${arg}.`,
      );
      process.exit(1);
    }
  }
  if (!filePath) {
    console.error("Error: Missing input .hari or .hari.zip file.");
    process.exit(1);
  }
  if (!keysPath) {
    keysPath = path.join(ROOT, "test/vectors/keys.json");
    if (!useExampleKeys && !wantJson && !(wantHtml && !htmlOutPath)) {
      console.error(
        "Note: No --keys provided; using bundled test/vectors/keys.json (example keys).",
      );
    }
  }

  const report = inspectRecord(filePath, keysPath);
  if (wantJson) {
    console.log(JSON.stringify(report, null, 2));
  } else if (wantHtml) {
    const html = renderHtml(report);
    if (htmlOutPath) {
      fs.writeFileSync(htmlOutPath, html);
      console.log(`Wrote HTML view to ${htmlOutPath}`);
    } else {
      process.stdout.write(html);
    }
  } else {
    console.log(renderText(report));
  }
}
