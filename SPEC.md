# The `.hari` format, v0.1 (draft)

One signed record for the whole life of an animal, a property or a legal
case, in a file any program can read and check. One reader opens all three.

This is a draft. Anything in it may change before v1, so don't rely on a v0.1
file lasting. It takes its approach to JSON from
[CycloneDX](https://cyclonedx.org): one readable file, signed where it stands.

- [REFERENCE.md](REFERENCE.md): every kind and field, written from the code.
- [GLOSSARY.md](GLOSSARY.md): the words used here, in plain language.
- [GOVERNANCE.md](GOVERNANCE.md): who decides what changes.
- [`schema/`](schema): a JSON Schema for the record and for each kind.
- [`test/vectors/`](test/vectors): example files to check a reader against.

It borrows its shape from software supply chains:

| Software                                    | `.hari`                                                |
| ------------------------------------------- | ------------------------------------------------------ |
| SBOM: what is this made of, and where from? | What it is, where it came from, what it's been through |
| in-toto attestation: one signed claim       | One signed statement about one fact                    |
| SLSA level: how far can this be trusted?    | Trust level 0 to 4, per fact                           |
| VEX: a later word on an earlier finding     | Endorsement, dispute, retraction                       |

One difference matters. An SBOM describes a build, which is finished. A life,
a house or a case goes on, so a record is never edited: it grows, one
statement at a time.

## The file

A `.hari` file is a JSON file. Open it in a text editor and read it, or load
it with any JSON library. It is UTF-8, and its media type is
`application/vnd.zoptiks.hari+json`.

```json
{
  "$schema": "https://w3id.org/hari/record/v0.1",
  "format": "hari",
  "specVersion": "0.1",
  "id": "urn:hari:sha256:<64 hex digits>",
  "statements": [
    {
      "statement": {
        "_type": "https://in-toto.io/Statement/v1",
        "subject": [
          { "name": "urn:hari:sha256:…", "digest": { "sha256": "…" } }
        ],
        "predicateType": "https://w3id.org/hari/animal/health/v0.1",
        "predicate": {
          "nonce": "5f0c…",
          "recordedAt": "2027-01-01T12:00:00Z",
          "occurredOn": "2026-12-30",
          "method": "observed",
          "category": "vaccination",
          "title": "Rabies",
          "batch": "A1234",
          "nextDueOn": "2027-12-30",
          "identifierChecked": {
            "scheme": "iso11784",
            "value": "985112003456789"
          }
        }
      },
      "signatures": [{ "keyid": "example-vet", "sig": "<base64>" }]
    }
  ],
  "withheld": ["<digest of a statement not shared here>"]
}
```

Each `statement` is an
[in-toto Statement v1](https://github.com/in-toto/attestation/blob/main/spec/v1/statement.md):
`subject` says whose record it belongs to, `predicateType` says what kind of
fact it is, and `predicate` holds the fact. `$schema` is optional, and lets an
editor check the file as you type.

`signatures` can be empty. A system with no keys can still export a record:
its facts are read at level 0 until someone who can sign takes them in.

### Photos and documents

A statement names its attachments by SHA-256, so the signature covers them
too: swap a photo and it no longer matches. The files themselves stay out of
the JSON. To send them along, pack a `.hari.zip`, which any computer opens:

```
mimetype               application/vnd.zoptiks.hari+zip, first and uncompressed
record.hari            the record
attachments/<sha256>   photos, certificates and filings the record names
```

Names for people to read live in the statement, never in the ZIP. A reader
ignores any other path, and refuses a file that would unpack to more than
250 MB. Given a `.hari` alone, it says which attachments it doesn't have.

### Signing

JSON can be written many ways, and a signature needs exactly one. So both the
signature and the digest are over the statement's canonical form, as
[RFC 8785](https://www.rfc-editor.org/rfc/rfc8785) (JCS) defines it: keys in
order, no spaces. A file can be indented, reordered or saved again by another
program and still check out. To check a statement:

1. Write `statement`, as received, in canonical form. Those UTF-8 bytes are
   the payload. Include any field you don't know.
2. Its digest is the SHA-256 of the payload. That names the statement.
3. What was signed is `DSSEv1 28 application/vnd.in-toto+json`, a space, the
   payload's length in bytes, a space, and the payload.
4. Check each `sig` against that with Ed25519.

That is how [DSSE](https://github.com/secure-systems-lab/dsse) signs, so a
statement turns into a DSSE envelope for in-toto tools with no new signature:
the payload in base64, the type above and the same signatures.

**A reader must refuse a file in which an object repeats a key.** Programs
differ on which value they keep, so a person could read one answer while the
signature covers another. Most JSON libraries let it through unless told not
to. Text with half a surrogate pair, and numbers too large for JSON, have no
canonical form, so a statement holding one is refused. So is a statement with a
field named `__proto__`, which many programs drop without saying so.

### Taking a record in

Two copies with the same `id` are the same record. To bring an app's copy up
to date, keep every statement from both, by digest, and every signature on
each. Drop from `withheld` what has now arrived. Importing a file twice then
changes nothing.

Never match on a name or a microchip alone, and never treat a file as true
because it opened: read the levels first.

### The id

in-toto names a subject by its digest, and a dog or a house has none. So the
first statement is a `core/genesis` statement, and its digest is the record's
id. No company issues it and no database has to exist for it to stay valid.

Two people can start records for the same subject. Microchips, parcel numbers
and docket numbers are how that is noticed; joining two records is not in
v0.1.

## Vocabularies

A kind of statement is written `<vocabulary>/<kind>`, and its predicate type
is `https://w3id.org/hari/<vocabulary>/<kind>/v0.1`. Each kind has
its own version, so one can change without touching the rest.

| Vocabulary | About                              | Kinds                                                                                                           |
| ---------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `core`     | Anything                           | `genesis`, `identifier`, `measurement`, `party`, `link`, `endorsement`, `retraction`                            |
| `animal`   | An animal, or a group of them      | `identity`, `parentage`, `health`, `genetic`, `care`, `welfare`, `reproduction`, `custody`, `death`             |
| `property` | A property, building, unit or land | `location`, `description`, `work`, `permit`, `inspection`, `disclosure`, `transfer`, `encumbrance`, `occupancy` |
| `case`     | A legal matter                     | `caption`, `participant`, `filing`, `hearing`, `evidence`, `custody`, `check`, `event`, `outcome`               |

The genesis statement names the record's vocabulary, and the id is the digest
of that statement, so a record can't change what it is about. It holds `core`
kinds and its own vocabulary's kinds. A reader leaves out any other and says
so, as it does with a kind or version it doesn't know.

### One record pointing at another

`core/link` names another record by id, and can name particular statements in
it. A case can say which repair to which house it is about. The link sits in
the case's file only: the house's file, which a buyer will read, says nothing
of the case.

To hand over the other record as well, attach its `.hari` file like any
other file, or send the two side by side.

### Property

The file passes to the next owner. So no field asks for a tenant's name, the
rent or what anything cost, and `occupancy` says whether someone lives there,
never who. `location` is a statement of its own, so a copy can leave it out.
A `disclosure` can be answered "unknown"; a buyer or inspector can dispute it.

### Case

An item of evidence is named by the digest of its `evidence` statement.
`custody` and `check` point there through `statement`. Who opened or downloaded
a file is an access log, and stays in the app.

## Trust levels

Levels belong to facts, not to the record. The same record can hold a
laboratory-proven sire and an owner's guess at a birthday.

| Level | Means         | Needs                                                                     |
| ----- | ------------- | ------------------------------------------------------------------------- |
| 0     | Unverified    | No valid signature from a signer the reader knows                         |
| 1     | Claimed       | One known party signed it                                                 |
| 2     | Confirmed     | A second, different party agrees                                          |
| 3     | Authoritative | A party qualified for that kind signed or agreed                          |
| 4     | Proven        | A laboratory settled it, on a sample tied to an identifier on this record |

**A level says who stands behind a fact. It never says that the fact is true,
or that a court would admit it.** Admissibility is for a judge, and a level 1
exhibit may be the one that counts.

**The reader decides who is qualified.** A record can't say "this signer is a
vet". Each reader keeps its own list of keys and roles.

| Role         | Qualified for                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| `vet`        | Animal: identifiers, identity, health, reproduction, welfare, death                                        |
| `registry`   | Animal: identifiers, identity, parentage, custody. Property: identifiers, location, transfer, encumbrance  |
| `laboratory` | Animal: parentage, genetic. Property: disclosure                                                           |
| `authority`  | Animal: identifiers, identity, welfare, custody, death. Property: all but transfer, encumbrance, occupancy |
| `inspector`  | Property: description, work, inspection, disclosure                                                        |
| `surveyor`   | Property: identifiers, location, description                                                               |
| `court`      | Case: identifiers, caption, participant, filing, hearing, outcome                                          |

No role lifts evidence, custody or a file check above level 2. **Only an
animal's identity, parentage and genetics can reach level 4.** DNA ties a
sample to its animal; nothing does that for a paint chip or an exhibit.

**A level is never stored.** It is worked out each time from the signatures,
so nobody can write a higher one into the file.

## Leaving something out

Every fact is its own statement, so a holder can share some and not others.
`withheld` lists the digests of what was left out. The random `nonce` stops
anyone guessing a fact from its digest.

A writer leaves out more than it is asked to, because what remains could give
the rest away:

- every statement about one left out: endorsements, custody, file checks;
- the earlier versions that it corrected;
- the original, when its retraction is left out, so that nothing looks as if
  it still stood;
- the name of a party that nothing left in the copy mentions;
- anything this version can't read, since nobody can say what it gives away.

A writer sharing a case starts from `marks`: by default everything marked
`privileged` or `work_product`. It also leaves out an unmarked statement that
names a marked file, unless that statement is the correction that lifted the
mark. Something first recorded openly and later corrected to privileged is
left out in both versions.

`core/genesis` can't be left out, so it has no note and no attachments. Any
other statement can carry marks, `core` ones included: an expert's name can be
as privileged as their report.

What it can't do:

- **Read for meaning.** An unmarked note that quotes a privileged letter goes
  out. So does an unmarked copy of a marked file saved again with other bytes.
- **Hide that there is more.** The reader sees how many statements are
  missing, not what they are.
- **Call a copy back.** Marking something later changes only new copies.

Pack only the files that the statements left in the copy name.

## What a signature does not prove

- **That the statement is true.** It proves who said it, and that it hasn't
  been changed since.
- **That this is the animal, house or item in front of you.** Chips can be
  misread, moved or removed. `identifierChecked` records that someone read
  one.
- **When it was said.** `recordedAt` is the signer's own word. An evidence log
  needs better, and v0.1 doesn't have it: see below.
- **That nothing is missing.** `withheld` is the holder's own account of what
  was left out. A seller could drop the flood report and not list it. A buyer
  should ask about gaps.

## Privacy

- People and organizations appear as opaque ids. A name goes in a
  `core/party` statement of its own, which can be withheld or deleted without
  touching the facts. Whether to add one is the app's choice: a court needs
  names, and a child's pet record should have none.
- Names, emails and addresses don't belong in any other statement, `note`
  included: signed text can't be edited later. A property's `location` is the
  one exception.
- Records are not public, and there is no shared ledger. Deleting a record
  deletes it wherever its holder keeps it, but not copies already given out.

## Writing another reader

Anything that can parse JSON and check SHA-256 and Ed25519 can read a record.
There are JCS libraries for most languages. `test/vectors` holds an animal, a property and a case with the
public keys, and the facts and levels a reader should find in each. `schema/`
checks the shape of each statement; REFERENCE.md lists the rules a JSON Schema
can't express.

## Beside other standards

- **ICAR Animal Data Exchange** (ADE 1; livestock, JSON): identity,
  identifiers, weights and treatments can be carried both ways, and deaths
  out. ADE covers eight kinds of farm animal and has no signatures or trust
  levels, so a converter must list what it left behind, and what comes in is
  unsigned until the importer signs it as `imported`.
- **Spreadsheets**: one row per fact works for any record. Apply the rules
  for leaving things out before exporting.
- **ZIMS** and the official studbooks stay the official source for the
  programs they run. Their numbers are held here as identifiers.
- **W3C Verifiable Credentials** could carry the same facts to a phone
  wallet. That would be an export, not a second format.

## Open before v1

1. Registering the media types with IANA.
2. Key handling: replacing a lost key, ending a stolen one, and a trusted
   time for each signature. Without that time, a stolen key can backdate.
3. A way to show that nothing was dropped, such as a signed count of the
   statements so far. House sales and evidence logs need it most.
4. Joining two records of one subject; splitting and merging groups.
5. Code lists for species, breeds, vaccines and diagnoses, and for property
   and court terms outside the United States.
6. Encrypting a file for one reader.
