#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMA_DIR = path.join(ROOT, "schema");
const REF_PATH = path.join(ROOT, "REFERENCE.md");

const SHARED_FIELD_NAMES = [
  "nonce",
  "recordedAt",
  "method",
  "occurredOn",
  "occurredAt",
  "note",
  "marks",
  "attachments",
  "codes",
];
const SHARED_SET = new Set(SHARED_FIELD_NAMES);

const PARTIAL_DATE_PATTERN = "^\\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\\d|3[01]))?)?$";
const SHA256_PATTERN = "^[0-9a-f]{64}$";
const RECORD_ID_PATTERN = "^urn:hari:sha256:[0-9a-f]{64}$";

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function describeType(prop) {
  if (prop.$ref) {
    const def = prop.$ref.replace(/^#\/\$defs\//, "");
    return `[${def}](#${def})`;
  }
  if (prop.type === "boolean") return "true or false";
  if (prop.type === "integer") return "whole number";
  if (prop.type === "number") return "number";
  if (prop.type === "array") {
    const max = prop.maxItems ? `, up to ${prop.maxItems}` : "";
    if (prop.items?.$ref) {
      const def = prop.items.$ref.replace(/^#\/\$defs\//, "");
      return `list of [${def}](#${def})${max}`;
    }
    if (prop.items?.type === "object") return `list of groups of fields${max}`;
    if (prop.items?.pattern === SHA256_PATTERN) return `list of SHA-256 fingerprints${max}`;
    if (prop.items?.enum) return `list of words${max}`;
    return `list${max}`;
  }
  if (prop.type === "object") return "group of fields";
  if (prop.const !== undefined || prop.enum) return "word";
  if (prop.format === "date-time") return "date and time (UTC)";
  if (prop.format === "date") return "day";
  if (prop.format === "base64") return "base64";
  if (prop.pattern === PARTIAL_DATE_PATTERN) return "day, month or year";
  if (prop.pattern === SHA256_PATTERN) return "SHA-256 fingerprint";
  if (prop.pattern === RECORD_ID_PATTERN) return "record id";
  if (prop.type === "string" && prop.maxLength) return `text, up to ${prop.maxLength}`;
  return "text";
}

function describeAllowed(prop) {
  if (prop.const !== undefined) return `\`${prop.const}\``;
  if (prop.enum) return prop.enum.map((v) => `\`${v}\``).join(", ");
  if (prop.type === "array" && prop.items?.enum) {
    return prop.items.enum.map((v) => `\`${v}\``).join(", ");
  }
  if (
    prop.pattern &&
    prop.format !== "date-time" &&
    prop.format !== "date" &&
    prop.format !== "base64" &&
    prop.pattern !== PARTIAL_DATE_PATTERN &&
    prop.pattern !== SHA256_PATTERN &&
    prop.pattern !== RECORD_ID_PATTERN
  ) {
    return `\`${prop.pattern}\``;
  }
  if ((prop.type === "integer" || prop.type === "number") && prop.minimum === 0) {
    return "0 or more";
  }
  return "";
}

function renderTable(rows) {
  const headers = ["Field", "Type", "Required", "Allowed", "What it holds"];
  const lines = [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
  ];
  for (const r of rows) {
    lines.push(`| ${r.join(" | ")} |`);
  }
  return lines.join("\n");
}

function collectPropertyRows(properties, requiredList, skipShared) {
  const req = new Set(requiredList || []);
  const rows = [];
  let ownCount = 0;
  for (const [name, prop] of Object.entries(properties)) {
    if (skipShared && SHARED_SET.has(name)) continue;
    ownCount++;
    rows.push([
      `\`${name}\``,
      describeType(prop),
      req.has(name) ? "yes" : "no",
      describeAllowed(prop),
      prop.description || "",
    ]);
    if (prop.type === "array" && prop.items?.type === "object" && prop.items.properties) {
      const subReq = new Set(prop.items.required || []);
      for (const [subName, subProp] of Object.entries(prop.items.properties)) {
        ownCount++;
        rows.push([
          `\`${name}[].${subName}\``,
          describeType(subProp),
          subReq.has(subName) ? "yes" : "no",
          describeAllowed(subProp),
          subProp.description || "",
        ]);
        if (subProp.type === "object" && subProp.properties) {
          const nestedReq = new Set(subProp.required || []);
          for (const [nName, nProp] of Object.entries(subProp.properties)) {
            ownCount++;
            rows.push([
              `\`${name}[].${subName}.${nName}\``,
              describeType(nProp),
              nestedReq.has(nName) ? "yes" : "no",
              describeAllowed(nProp),
              nProp.description || "",
            ]);
          }
        }
      }
    }
  }
  return { rows, ownCount };
}

export function generateReference() {
  const manifest = readJson(path.join(ROOT, "vocabularies.json"));
  const recordSchema = readJson(path.join(SCHEMA_DIR, "record/v0.1.json"));

  let totalKinds = 0;
  let totalOwnFields = 0;
  const vocabBlocks = [];

  for (const vocab of manifest.vocabularies) {
    const statusBadge = vocab.status === "proposal" ? " *(proposal)*" : "";
    let block = `## \`${vocab.name}\`${statusBadge}\n\n${vocab.summary}\n\n`;

    for (const kind of vocab.kinds) {
      const fullKind = `${vocab.name}/${kind}`;
      const relSchemaPath = `schema/${fullKind}/v0.1.json`;
      const schema = readJson(path.join(ROOT, relSchemaPath));
      totalKinds++;

      block += `### \`${fullKind}\`\n\n${schema.description}\n\n`;
      block += `[JSON Schema](${relSchemaPath}) · \`${schema.$id}\`\n\n`;

      if (fullKind === "core/genesis") {
        const { rows } = collectPropertyRows(
          schema.properties,
          schema.required,
          false,
        );
        totalOwnFields += 2; // vocabulary + subjectKind
        block += renderTable(rows) + "\n\n";

        const pairs = manifest.vocabularies
          .filter((v) => v.name !== "core")
          .map(
            (v) =>
              `\`${v.name}\`: ${v.subjectKinds.map((s) => `\`${s}\``).join(", ")}`,
          )
          .join("; ");
        block += `These are all its fields: it takes none of the shared ones below. Known \`vocabulary\` and \`subjectKind\` pairs (from \`vocabularies.json\`): ${pairs}.\n\n`;
      } else {
        const { rows, ownCount } = collectPropertyRows(
          schema.properties,
          schema.required,
          true,
        );
        totalOwnFields += ownCount;
        block += renderTable(rows) + "\n\n";
      }
    }

    vocabBlocks.push(block);
  }

  // Extract shared fields & shared shapes from canonical schemas
  const sampleSharedSchema = readJson(
    path.join(SCHEMA_DIR, "education/credential/v0.1.json"),
  );
  const sharedProps = {};
  for (const name of SHARED_FIELD_NAMES) {
    sharedProps[name] = sampleSharedSchema.properties[name];
  }
  const { rows: sharedRows } = collectPropertyRows(
    sharedProps,
    ["nonce", "recordedAt", "method"],
    false,
  );

  const shapeOrder = [
    ["party", sampleSharedSchema.$defs.party],
    ["identifier", sampleSharedSchema.$defs.identifier],
    ["attachment", sampleSharedSchema.$defs.attachment],
    ["commitment", sampleSharedSchema.$defs.commitment],
    ["signed", recordSchema.$defs.signed],
  ];

  let shapesBlock = "## Shared shapes\n\n";
  for (const [shapeName, def] of shapeOrder) {
    const { rows } = collectPropertyRows(def.properties, def.required, false);
    shapesBlock += `### ${shapeName}\n\n${def.description}\n\n${renderTable(rows)}\n\n`;
  }

  const { rows: recordRows } = collectPropertyRows(
    recordSchema.properties,
    recordSchema.required,
    false,
  );

  const nonSchemaLines = [
    "| Where | Rule |",
    "| --- | --- |",
    ...manifest.nonSchemaRules.map((r) => `| ${r.where} | ${r.rule} |`),
  ].join("\n");

  const doc = `# \`.hari\` reference, v${manifest.specVersion} (draft)

<!-- Generated from schema/ and vocabularies.json by scripts/generate-reference.mjs. Do not edit by hand. -->

Every kind of statement and every field: ${totalKinds} kinds, ${totalOwnFields} fields of their own and ${SHARED_FIELD_NAMES.length} shared ones. How the format works is in [SPEC.md](SPEC.md).

${vocabBlocks.join("")}## Shared fields

Every kind takes these, except \`core/genesis\`.

${renderTable(sharedRows)}

${shapesBlock}## The record

What a \`.hari\` file holds. [JSON Schema](schema/record/v0.1.json).

${renderTable(recordRows)}

## What the JSON Schemas can't check

A statement can fit its JSON Schema and still be refused. A reader checks these itself:

${nonSchemaLines}

And these, about the record as a whole:

- The record's \`id\` is the SHA-256 of the first statement in canonical form, and the first statement is \`core/genesis\`. No later one is.
- Every other statement's \`subject\` is that \`id\`.
- A statement's kind is in \`core\` or in the vocabulary its genesis names.
- No statement appears twice, and no JSON object repeats a key.
- A retraction counts only when the party that made the statement signed it.
- When a statement names the authority that issued or created it (\`issuer\`, \`institution\`, \`body\` or \`maker\`), a qualified role only lifts it to level 3 if the signer's party matches that party id.
`;

  return { doc, totalKinds, totalOwnFields };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("generate-reference.mjs")) {
  const { doc, totalKinds, totalOwnFields } = generateReference();
  if (process.argv.includes("--check")) {
    const current = fs.existsSync(REF_PATH) ? fs.readFileSync(REF_PATH, "utf8") : "";
    if (current !== doc) {
      console.error("REFERENCE.md is out of date. Run: node scripts/generate-reference.mjs");
      process.exit(1);
    }
    console.log(`REFERENCE.md is up to date (${totalKinds} kinds, ${totalOwnFields} own fields).`);
  } else {
    fs.writeFileSync(REF_PATH, doc);
    console.log(`Wrote REFERENCE.md (${totalKinds} kinds, ${totalOwnFields} own fields).`);
  }
}
