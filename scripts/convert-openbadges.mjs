#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const OB3_CONTEXT = [
  "https://www.w3.org/ns/credentials/v2",
  "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
];

const CATEGORY_TO_OB_TYPE = {
  diploma: "Diploma",
  degree: "Degree",
  certificate: "Certificate",
  microcredential: "MicroCredential",
  fellowship: "Fellowship",
  apprenticeship: "ApprenticeshipCertificate",
  other: "Achievement",
};

const OB_TYPE_TO_CATEGORY = Object.fromEntries(
  Object.entries(CATEGORY_TO_OB_TYPE).map(([k, v]) => [v.toLowerCase(), k]),
);

/**
 * Convert an `education/credential` statement from a `.hari` record into an
 * unsigned Open Badges 3.0 / W3C Verifiable Credential 2.0 JSON-LD document.
 * Per GOVERNANCE.md, returns `{ credential, lost }` listing everything that
 * could not be carried across losslessly.
 */
export function toOpenBadge(record, statementIndex) {
  const env = record.statements[statementIndex];
  if (!env) throw new Error(`No statement at index ${statementIndex}`);
  const { statement, signatures } = env;
  if (statement.predicateType !== "https://w3id.org/hari/education/credential/v0.1") {
    throw new Error(`Expected education/credential, got ${statement.predicateType}`);
  }

  const p = statement.predicate;
  const lost = [];

  // Resolve party names from any core/party statements in the record
  const partyNames = new Map();
  let learnerParty = null;
  for (const item of record.statements) {
    if (item.statement.predicateType === "https://w3id.org/hari/core/party/v0.1") {
      const pp = item.statement.predicate;
      partyNames.set(pp.party.id, pp.name);
      if (pp.capacity === "learner") learnerParty = pp;
    }
  }

  const achievement = {
    type: ["Achievement"],
    achievementType: CATEGORY_TO_OB_TYPE[p.category] || "Achievement",
    name: p.title,
    description: p.note || p.title,
  };
  if (p.field) achievement.fieldOfStudy = p.field;
  if (p.level) achievement.specialization = p.level;
  if (p.honors) {
    achievement.criteria = { narrative: `Awarded with honors: ${p.honors}` };
  }
  if (Array.isArray(p.codes) && p.codes.length > 0) {
    achievement.alignment = p.codes.map((c) => ({
      type: ["Alignment"],
      targetName: c.value,
      targetFramework: c.scheme,
      ...(c.issuer ? { targetDescription: `Issued by ${c.issuer}` } : {}),
    }));
  }

  const credentialSubject = {
    id: record.id,
    type: ["AchievementSubject"],
    achievement,
  };
  if (learnerParty) {
    credentialSubject.identifier = [
      {
        type: "IdentityObject",
        hashed: false,
        identityType: "name",
        identityHash: learnerParty.name,
      },
    ];
  }

  const issuerName = partyNames.get(p.issuer.id) || p.issuer.id;
  const credential = {
    "@context": OB3_CONTEXT,
    id: p.identifier
      ? `urn:hari:identifier:${encodeURIComponent(p.identifier.scheme)}:${encodeURIComponent(p.identifier.value)}`
      : `${record.id}#statement-${statementIndex}`,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    issuer: {
      id: `urn:hari:party:${encodeURIComponent(p.issuer.id)}`,
      type: ["Profile"],
      name: issuerName,
    },
    validFrom: p.occurredAt || (p.occurredOn ? `${p.occurredOn.length === 10 ? p.occurredOn : `${p.occurredOn}-01-01`.slice(0, 10)}T00:00:00Z` : p.recordedAt),
    ...(p.expiresOn ? { validUntil: `${p.expiresOn.length === 10 ? p.expiresOn : `${p.expiresOn}-01-01`.slice(0, 10)}T00:00:00Z` } : {}),
    credentialSubject,
  };

  if (signatures && signatures.length > 0) {
    lost.push("DSSE/Ed25519 .hari signatures are not converted to W3C Data Integrity proofs; re-sign the exported VC.");
  }
  if (p.holderCommitment) {
    lost.push("holderCommitment has no standard Open Badges 3.0 field.");
  }
  if (p.marks) {
    lost.push("marks (redaction labels) are not represented in Open Badges 3.0.");
  }
  if (p.attachments && p.attachments.length > 0) {
    lost.push(`${p.attachments.length} SHA-256 attachment reference(s) were not embedded in JSON-LD.`);
  }
  if (record.withheld && record.withheld.length > 0) {
    lost.push(`${record.withheld.length} withheld statement digest(s) on the record were not carried across.`);
  }
  const otherStatements = record.statements.length - 1;
  if (otherStatements > 0) {
    lost.push(`${otherStatements} other statement(s) in the .hari record were not included in this single credential export.`);
  }

  return { credential, lost };
}

/**
 * Convert an Open Badges 3.0 / W3C VC 2.0 JSON-LD object into an unsigned
 * `.hari` `education/credential` predicate (`method: "imported"`).
 * Returns `{ predicate, lost }`.
 */
export function fromOpenBadge(badge, opts = {}) {
  const lost = [];
  const subj = badge.credentialSubject || {};
  const ach = subj.achievement || {};

  const issuerIdRaw = typeof badge.issuer === "string" ? badge.issuer : badge.issuer?.id || badge.issuer?.name || "unknown-issuer";
  const issuerId = issuerIdRaw.startsWith("urn:hari:party:")
    ? decodeURIComponent(issuerIdRaw.slice("urn:hari:party:".length))
    : issuerIdRaw;

  const category =
    OB_TYPE_TO_CATEGORY[(ach.achievementType || "").toLowerCase()] || "other";

  const predicate = {
    nonce: opts.nonce || crypto.randomBytes(16).toString("hex"),
    recordedAt: opts.recordedAt || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    method: "imported",
    issuer: { id: issuerId.slice(0, 200), kind: "organization" },
    category,
    title: (ach.name || badge.name || "Imported credential").slice(0, 300),
  };

  if (badge.validFrom && /^\d{4}-\d{2}-\d{2}/.test(badge.validFrom)) {
    predicate.occurredOn = badge.validFrom.slice(0, 10);
  }
  if (badge.validUntil && /^\d{4}-\d{2}-\d{2}/.test(badge.validUntil)) {
    predicate.expiresOn = badge.validUntil.slice(0, 10);
  }
  if (ach.fieldOfStudy) predicate.field = String(ach.fieldOfStudy).slice(0, 200);
  if (
    ach.specialization &&
    [
      "primary",
      "secondary",
      "vocational",
      "associate",
      "bachelor",
      "master",
      "doctorate",
      "postgraduate",
      "continuing",
      "other",
    ].includes(ach.specialization)
  ) {
    predicate.level = ach.specialization;
  } else if (ach.specialization) {
    lost.push(`Unmapped achievement.specialization '${ach.specialization}'.`);
  }

  if (typeof badge.id === "string" && badge.id.startsWith("urn:hari:identifier:")) {
    const rest = badge.id.slice("urn:hari:identifier:".length);
    const sep = rest.indexOf(":");
    if (sep > 0) {
      predicate.identifier = {
        scheme: decodeURIComponent(rest.slice(0, sep)),
        value: decodeURIComponent(rest.slice(sep + 1)),
      };
    }
  } else if (badge.id) {
    predicate.identifier = { scheme: "vc.id", value: String(badge.id).slice(0, 200) };
  }

  if (Array.isArray(ach.alignment) && ach.alignment.length > 0) {
    const codes = ach.alignment
      .filter((a) => a.targetFramework && a.targetName)
      .map((a) => ({
        scheme: String(a.targetFramework).slice(0, 80),
        value: String(a.targetName).slice(0, 200),
      }));
    if (codes.length > 0) predicate.codes = codes;
  }

  if (badge.proof) {
    lost.push("W3C VC proof was not converted; attach the original JSON-LD as application/vc+ld+json and sign the imported statement.");
  }
  if (badge.credentialStatus) {
    lost.push("W3C credentialStatus was not mapped onto education/credential.");
  }
  if (ach.image) {
    lost.push("achievement.image was not downloaded; pack images as SHA-256 attachments.");
  }

  return { predicate, lost };
}

export function runConverterSelfTest() {
  const learner = JSON.parse(
    fs.readFileSync(path.join(ROOT, "test/vectors/learner.hari"), "utf8"),
  );
  const credIdx = learner.statements.findIndex(
    (s) => s.statement.predicateType === "https://w3id.org/hari/education/credential/v0.1",
  );
  if (credIdx < 0) throw new Error("learner.hari has no education/credential");

  const { credential, lost: exportLost } = toOpenBadge(learner, credIdx);
  if (!credential.type.includes("OpenBadgeCredential")) {
    throw new Error("Exported VC missing OpenBadgeCredential type");
  }
  if (exportLost.length === 0) {
    throw new Error("Converter must report lost fields per GOVERNANCE.md");
  }

  const { predicate } = fromOpenBadge(credential, {
    recordedAt: "2027-01-01T12:00:00Z",
  });
  const orig = learner.statements[credIdx].statement.predicate;
  if (predicate.title !== orig.title || predicate.category !== orig.category || predicate.issuer.id !== orig.issuer.id) {
    throw new Error("Round-trip mismatch in Open Badges converter");
  }
  return { credential, predicate, exportLost };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    console.log(
      "Usage:\n  node scripts/convert-openbadges.mjs --test\n  node scripts/convert-openbadges.mjs <openbadge.json> [--out <predicate.json>]",
    );
    process.exit(0);
  }
  if (args.includes("--test")) {
    const res = runConverterSelfTest();
    console.log(
      `PASS Open Badges 3.0 round-trip converter (title="${res.predicate.title}", reported ${res.exportLost.length} lost items)`,
    );
    process.exit(0);
  }
  const inputPath = args[0];
  const outIdx = args.indexOf("--out");
  const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
  if (outIdx >= 0 && !outPath) {
    console.error("Error: --out requires a file path.");
    process.exit(1);
  }
  const badge = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const result = fromOpenBadge(badge);
  const output = `${JSON.stringify(result, null, 2)}\n`;
  if (outPath) {
    fs.writeFileSync(outPath, output);
    console.log(
      `Wrote education/credential predicate + lost report to ${outPath} (${result.lost.length} lost item(s))`,
    );
  } else {
    process.stdout.write(output);
  }
}
