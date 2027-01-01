# `.hari` reference, v0.1 (draft)

<!-- Generated from the reference implementation. Do not edit by hand. -->

Every kind of statement and every field: 34 kinds, 125 fields of their own and 8 shared ones. How the format works is in [SPEC.md](SPEC.md).

## `core`

Kinds that any record can hold, whatever it is about.

### `core/genesis`

The first statement, which starts a record. Its fingerprint is the record's id, for good.

[JSON Schema](schema/core/genesis/v0.1.json) · `https://w3id.org/hari/core/genesis/v0.1`

| Field         | Type                | Required | Allowed                                                                 | What it holds                                                                                 |
| ------------- | ------------------- | -------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `nonce`       | text                | yes      | `^[0-9a-f]{32,}$`                                                       | Random characters, new for each statement, so nobody can guess a statement that was left out. |
| `recordedAt`  | date and time (UTC) | yes      |                                                                         | When it was written down, by the signer's own clock.                                          |
| `method`      | word                | yes      | `observed`, `reported`, `device`, `laboratory`, `imported`              | How the signer came to know it.                                                               |
| `vocabulary`  | word                | yes      | `animal`, `property`, `case`                                            | What the record is about, which decides the kinds of statement it can hold.                   |
| `subjectKind` | word                | yes      | `individual`, `group`, `property`, `building`, `unit`, `land`, `matter` | What sort of animal, property or case record this is.                                         |

These are all its fields: it takes none of the shared ones below. Which `subjectKind` goes with which vocabulary: `animal`: `individual`, `group`; `property`: `property`, `building`, `unit`, `land`; `case`: `matter`.

### `core/identifier`

A number that tells the subject apart: a chip, tag, parcel or docket number.

[JSON Schema](schema/core/identifier/v0.1.json) · `https://w3id.org/hari/core/identifier/v0.1`

| Field        | Type                      | Required | Allowed                      | What it holds                                                   |
| ------------ | ------------------------- | -------- | ---------------------------- | --------------------------------------------------------------- |
| `identifier` | [identifier](#identifier) | yes      |                              | The number or code.                                             |
| `status`     | word                      | yes      | `applied`, `read`, `removed` | Whether it was given to the subject, read on it, or taken away. |

### `core/measurement`

Something measured, with its unit.

[JSON Schema](schema/core/measurement/v0.1.json) · `https://w3id.org/hari/core/measurement/v0.1`

| Field      | Type           | Required | Allowed | What it holds                                        |
| ---------- | -------------- | -------- | ------- | ---------------------------------------------------- |
| `quantity` | text, up to 80 | yes      |         | What was measured, such as weight.                   |
| `value`    | number         | yes      |         | The number that was read.                            |
| `unit`     | text, up to 40 | yes      |         | The unit, as a UCUM code such as kg, Cel or [sft_i]. |

### `core/party`

Says who an id stands for, apart from everything else.

[JSON Schema](schema/core/party/v0.1.json) · `https://w3id.org/hari/core/party/v0.1`

| Field      | Type            | Required | Allowed | What it holds                                                                       |
| ---------- | --------------- | -------- | ------- | ----------------------------------------------------------------------------------- |
| `party`    | [party](#party) | yes      |         | The id used in other statements.                                                    |
| `name`     | text, up to 300 | yes      |         | The real name. This is the one field meant for it, so it can be left out of a copy. |
| `capacity` | text, up to 200 | no       |         | What they are here as, such as attending vet.                                       |

### `core/link`

Points at another record: the home a case is about, say.

[JSON Schema](schema/core/link/v0.1.json) · `https://w3id.org/hari/core/link/v0.1`

| Field        | Type                                    | Required | Allowed                                       | What it holds                                                                         |
| ------------ | --------------------------------------- | -------- | --------------------------------------------- | ------------------------------------------------------------------------------------- |
| `relation`   | word                                    | yes      | `concerns`, `part_of`, `continues`, `related` | How this record relates to the other one.                                             |
| `record`     | record id                               | yes      |                                               | The other record's id.                                                                |
| `statements` | list of SHA-256 fingerprints, up to 500 | no       |                                               | Fingerprints of particular statements in the other record, when only those are meant. |

### `core/endorsement`

Someone's word on a statement already made.

[JSON Schema](schema/core/endorsement/v0.1.json) · `https://w3id.org/hari/core/endorsement/v0.1`

| Field               | Type                      | Required | Allowed              | What it holds                                                            |
| ------------------- | ------------------------- | -------- | -------------------- | ------------------------------------------------------------------------ |
| `statement`         | SHA-256 fingerprint       | yes      |                      | The fingerprint of the statement being judged.                           |
| `verdict`           | word                      | yes      | `agrees`, `disputes` | Whether the signer agrees with it or disputes it.                        |
| `identifierChecked` | [identifier](#identifier) | no       |                      | The chip, tag or other number the signer read to be sure of the subject. |

### `core/retraction`

Takes back the signer's own statement. The original stays in the record.

[JSON Schema](schema/core/retraction/v0.1.json) · `https://w3id.org/hari/core/retraction/v0.1`

| Field        | Type                | Required | Allowed | What it holds                                                                   |
| ------------ | ------------------- | -------- | ------- | ------------------------------------------------------------------------------- |
| `statement`  | SHA-256 fingerprint | yes      |         | The fingerprint of the statement being taken back. It must be the signer's own. |
| `replacedBy` | SHA-256 fingerprint | no       |         | The fingerprint of the corrected statement, if there is one.                    |

## `animal`

An animal's life. In a zoo, on a farm, with a breeder or at home.

### `animal/identity`

What the animal is: species, breed, sex, birth and looks. It states at least one of these.

[JSON Schema](schema/animal/identity/v0.1.json) · `https://w3id.org/hari/animal/identity/v0.1`

| Field            | Type               | Required | Allowed                                      | What it holds                                              |
| ---------------- | ------------------ | -------- | -------------------------------------------- | ---------------------------------------------------------- |
| `scientificName` | text, up to 200    | no       |                                              | The species in Latin, such as Canis lupus familiaris.      |
| `breed`          | text, up to 200    | no       |                                              | The breed, when it has one.                                |
| `sex`            | word               | no       | `female`, `male`, `hermaphrodite`, `unknown` | The animal's sex.                                          |
| `bornOn`         | day, month or year | no       |                                              | The day, month or year of birth: only as much as is known. |
| `birthType`      | word               | no       | `captive`, `wild`, `unknown`                 | Whether it was born in human care or in the wild.          |
| `callName`       | text, up to 200    | no       |                                              | What people call it.                                       |
| `markings`       | text, up to 1000   | no       |                                              | Colors, patterns and scars that help tell it apart.        |

### `animal/parentage`

Who one of its parents is. It names the parent in at least one way.

[JSON Schema](schema/animal/parentage/v0.1.json) · `https://w3id.org/hari/animal/parentage/v0.1`

| Field              | Type                      | Required | Allowed                 | What it holds                                                   |
| ------------------ | ------------------------- | -------- | ----------------------- | --------------------------------------------------------------- |
| `role`             | word                      | yes      | `dam`, `sire`, `parent` | Mother (dam), father (sire), or a parent whose sex isn't known. |
| `parentId`         | record id                 | no       |                         | The id of the parent's own record, when it has one.             |
| `parentIdentifier` | [identifier](#identifier) | no       |                         | A chip, tag or registration number of the parent.               |
| `parentName`       | text, up to 200           | no       |                         | The parent's name, for an animal only known by name.            |

### `animal/health`

Something a vet, owner or keeper did or found about its health.

[JSON Schema](schema/animal/health/v0.1.json) · `https://w3id.org/hari/animal/health/v0.1`

| Field                   | Type                      | Required | Allowed                                                                                             | What it holds                                                      |
| ----------------------- | ------------------------- | -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `category`              | word                      | yes      | `vaccination`, `examination`, `diagnosis`, `treatment`, `medication`, `surgery`, `test`, `necropsy` | What sort of health event it was.                                  |
| `title`                 | text, up to 300           | yes      |                                                                                                     | What was done or found, in a few words.                            |
| `product`               | text, up to 300           | no       |                                                                                                     | The medicine or vaccine used.                                      |
| `batch`                 | text, up to 100           | no       |                                                                                                     | The batch or lot number on the package.                            |
| `dose`                  | text, up to 200           | no       |                                                                                                     | How much was given.                                                |
| `result`                | text, up to 1000          | no       |                                                                                                     | What came of it.                                                   |
| `nextDueOn`             | day, month or year        | no       |                                                                                                     | When it should be done again.                                      |
| `withdrawals`           | list of groups of fields  | no       |                                                                                                     | For farm animals: what can't be sold for a while after a medicine. |
| `withdrawals[].product` | word                      | yes      | `meat`, `milk`, `eggs`, `honey`, `other`                                                            | What can't be sold.                                                |
| `withdrawals[].until`   | day                       | yes      |                                                                                                     | The last day it can't be sold.                                     |
| `identifierChecked`     | [identifier](#identifier) | no       |                                                                                                     | The chip or tag read at the time, to be sure it was this animal.   |

### `animal/genetic`

A DNA test and its result.

[JSON Schema](schema/animal/genetic/v0.1.json) · `https://w3id.org/hari/animal/genetic/v0.1`

| Field               | Type                      | Required | Allowed | What it holds                                   |
| ------------------- | ------------------------- | -------- | ------- | ----------------------------------------------- |
| `test`              | text, up to 300           | yes      |         | The name of the test.                           |
| `result`            | text, up to 1000          | yes      |         | What the test found.                            |
| `identifierChecked` | [identifier](#identifier) | no       |         | The chip or tag read when the sample was taken. |

### `animal/care`

How it is looked after day to day.

[JSON Schema](schema/animal/care/v0.1.json) · `https://w3id.org/hari/animal/care/v0.1`

| Field      | Type            | Required | Allowed                                              | What it holds                             |
| ---------- | --------------- | -------- | ---------------------------------------------------- | ----------------------------------------- |
| `category` | word            | yes      | `diet`, `housing`, `enrichment`, `training`, `other` | What part of its care this is about.      |
| `title`    | text, up to 300 | yes      |                                                      | What was done or changed, in a few words. |

### `animal/welfare`

How well it is doing, judged by a named method.

[JSON Schema](schema/animal/welfare/v0.1.json) · `https://w3id.org/hari/animal/welfare/v0.1`

| Field       | Type             | Required | Allowed | What it holds                                   |
| ----------- | ---------------- | -------- | ------- | ----------------------------------------------- |
| `framework` | text, up to 200  | yes      |         | The method used to judge, such as Five Domains. |
| `result`    | text, up to 1000 | yes      |         | What the assessment found.                      |

### `animal/reproduction`

Mating, pregnancy, birth and birth control.

[JSON Schema](schema/animal/reproduction/v0.1.json) · `https://w3id.org/hari/animal/reproduction/v0.1`

| Field       | Type         | Required | Allowed                                                                               | What it holds                      |
| ----------- | ------------ | -------- | ------------------------------------------------------------------------------------- | ---------------------------------- |
| `event`     | word         | yes      | `mating`, `pregnancy`, `birth`, `egg_laid`, `hatch`, `contraception`, `sterilization` | What happened.                     |
| `offspring` | whole number | no       | 0 or more                                                                             | How many young or eggs there were. |

### `animal/custody`

The animal came to, or went from, whoever looks after it.

[JSON Schema](schema/animal/custody/v0.1.json) · `https://w3id.org/hari/animal/custody/v0.1`

| Field   | Type            | Required | Allowed                                                     | What it holds                                              |
| ------- | --------------- | -------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| `event` | word            | yes      | `acquired`, `transferred`, `loaned`, `returned`, `released` | What sort of handover it was.                              |
| `from`  | [party](#party) | no       |                                                             | Who had the animal before. Left out when that isn't known. |
| `to`    | [party](#party) | no       |                                                             | Who has the animal now.                                    |

### `animal/death`

The animal died.

[JSON Schema](schema/animal/death/v0.1.json) · `https://w3id.org/hari/animal/death/v0.1`

| Field    | Type             | Required | Allowed                                                     | What it holds              |
| -------- | ---------------- | -------- | ----------------------------------------------------------- | -------------------------- |
| `cause`  | text, up to 1000 | no       |                                                             | What it died of, if known. |
| `manner` | word             | no       | `natural`, `euthanasia`, `accident`, `slaughter`, `unknown` | How it came about.         |

## `property`

A home, building or piece of land. There is nowhere to put a tenant's name, rent or costs, because the file passes to the next owner.

### `property/location`

Where it is. Kept apart, so a copy can leave it out.

[JSON Schema](schema/property/location/v0.1.json) · `https://w3id.org/hari/property/location/v0.1`

| Field        | Type            | Required | Allowed      | What it holds                                   |
| ------------ | --------------- | -------- | ------------ | ----------------------------------------------- |
| `street`     | text, up to 300 | no       |              | House number and street.                        |
| `unit`       | text, up to 100 | no       |              | Apartment or unit number.                       |
| `city`       | text, up to 200 | yes      |              | The town or city.                               |
| `region`     | text, up to 200 | no       |              | The state, province or county.                  |
| `postalCode` | text, up to 20  | no       |              | The postal or ZIP code.                         |
| `country`    | text            | yes      | `^[A-Z]{2}$` | The country, as two capital letters such as US. |

### `property/description`

What the place is like. It states at least one thing.

[JSON Schema](schema/property/description/v0.1.json) · `https://w3id.org/hari/property/description/v0.1`

| Field       | Type               | Required | Allowed                                                       | What it holds                                                    |
| ----------- | ------------------ | -------- | ------------------------------------------------------------- | ---------------------------------------------------------------- |
| `use`       | word               | no       | `residential`, `commercial`, `mixed`, `agricultural`, `other` | What it is used for.                                             |
| `type`      | text, up to 200    | no       |                                                               | What sort of building or land it is, such as townhouse.          |
| `bedrooms`  | whole number       | no       | 0 or more                                                     | How many bedrooms.                                               |
| `bathrooms` | number             | no       | 0 or more                                                     | How many bathrooms. A half bath counts as 0.5.                   |
| `builtOn`   | day, month or year | no       |                                                               | The day, month or year it was built: only as much as is known.   |
| `summary`   | text, up to 4000   | no       |                                                               | A description in words. Nothing about the people who live there. |

### `property/work`

Something done to the place. What it cost has no place here.

[JSON Schema](schema/property/work/v0.1.json) · `https://w3id.org/hari/property/work/v0.1`

| Field           | Type               | Required | Allowed                                                                          | What it holds                       |
| --------------- | ------------------ | -------- | -------------------------------------------------------------------------------- | ----------------------------------- |
| `category`      | word               | yes      | `repair`, `maintenance`, `improvement`, `installation`, `addition`, `demolition` | What sort of work it was.           |
| `title`         | text, up to 300    | yes      |                                                                                  | What was done, in a few words.      |
| `status`        | word               | yes      | `reported`, `started`, `finished`                                                | How far the work has got.           |
| `by`            | [party](#party)    | no       |                                                                                  | Who did the work.                   |
| `warrantyUntil` | day, month or year | no       |                                                                                  | When the warranty on the work ends. |

### `property/permit`

An official permission for work or use.

[JSON Schema](schema/property/permit/v0.1.json) · `https://w3id.org/hari/property/permit/v0.1`

| Field        | Type                      | Required | Allowed                                             | What it holds                   |
| ------------ | ------------------------- | -------- | --------------------------------------------------- | ------------------------------- |
| `identifier` | [identifier](#identifier) | yes      |                                                     | The permit number.              |
| `title`      | text, up to 300           | yes      |                                                     | What it allows, in a few words. |
| `status`     | word                      | yes      | `applied`, `issued`, `closed`, `expired`, `refused` | Where the permit stands.        |

### `property/inspection`

Someone looked it over and wrote down what they found.

[JSON Schema](schema/property/inspection/v0.1.json) · `https://w3id.org/hari/property/inspection/v0.1`

| Field      | Type             | Required | Allowed                                                                                                                   | What it holds                       |
| ---------- | ---------------- | -------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `category` | word             | yes      | `general`, `structural`, `roof`, `electrical`, `plumbing`, `pest`, `septic`, `environmental`, `energy`, `safety`, `other` | What was inspected.                 |
| `title`    | text, up to 300  | yes      |                                                                                                                           | The inspection, in a few words.     |
| `standard` | text, up to 200  | no       |                                                                                                                           | The standard or checklist followed. |
| `result`   | text, up to 2000 | yes      |                                                                                                                           | What the inspector found.           |

### `property/disclosure`

Something the next owner should be told.

[JSON Schema](schema/property/disclosure/v0.1.json) · `https://w3id.org/hari/property/disclosure/v0.1`

| Field     | Type             | Required | Allowed                                                                                                                 | What it holds                                    |
| --------- | ---------------- | -------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `subject` | word             | yes      | `flood`, `fire`, `lead_paint`, `asbestos`, `mold`, `radon`, `pests`, `foundation`, `roof`, `water`, `boundary`, `other` | What the question is about.                      |
| `answer`  | word             | yes      | `yes`, `no`, `unknown`                                                                                                  | Whether it applies. Unknown is an honest answer. |
| `details` | text, up to 4000 | no       |                                                                                                                         | More about it: when, where and what was done.    |

### `property/transfer`

The property changed owners. The price has no place here.

[JSON Schema](schema/property/transfer/v0.1.json) · `https://w3id.org/hari/property/transfer/v0.1`

| Field        | Type                      | Required | Allowed                                               | What it holds                    |
| ------------ | ------------------------- | -------- | ----------------------------------------------------- | -------------------------------- |
| `event`      | word                      | yes      | `sale`, `gift`, `inheritance`, `foreclosure`, `other` | How it changed hands.            |
| `from`       | [party](#party)           | no       |                                                       | Who owned it before.             |
| `to`         | [party](#party)           | no       |                                                       | Who owns it now.                 |
| `instrument` | [identifier](#identifier) | no       |                                                       | The number of the recorded deed. |

### `property/encumbrance`

A claim or limit on the property, such as a mortgage. Amounts have no place here.

[JSON Schema](schema/property/encumbrance/v0.1.json) · `https://w3id.org/hari/property/encumbrance/v0.1`

| Field        | Type                      | Required | Allowed                                             | What it holds                              |
| ------------ | ------------------------- | -------- | --------------------------------------------------- | ------------------------------------------ |
| `type`       | word                      | yes      | `mortgage`, `lien`, `easement`, `covenant`, `other` | What sort of claim or limit it is.         |
| `status`     | word                      | yes      | `recorded`, `released`                              | Whether it now applies or has been lifted. |
| `title`      | text, up to 300           | yes      |                                                     | What it is, in a few words.                |
| `instrument` | [identifier](#identifier) | no       |                                                     | The number of the recorded document.       |

### `property/occupancy`

Whether someone lives there. Never who.

[JSON Schema](schema/property/occupancy/v0.1.json) · `https://w3id.org/hari/property/occupancy/v0.1`

| Field    | Type | Required | Allowed                           | What it holds                                    |
| -------- | ---- | -------- | --------------------------------- | ------------------------------------------------ |
| `status` | word | yes      | `owner_occupied`, `let`, `vacant` | Lived in by the owner, let to someone, or empty. |

## `case`

A legal matter and its evidence.

### `case/caption`

What the case is called, and where it is heard. Its docket number is a core/identifier.

[JSON Schema](schema/case/caption/v0.1.json) · `https://w3id.org/hari/case/caption/v0.1`

| Field          | Type            | Required | Allowed                                                                                       | What it holds                                 |
| -------------- | --------------- | -------- | --------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `title`        | text, up to 500 | yes      |                                                                                               | The name of the case.                         |
| `type`         | word            | no       | `litigation`, `transactional`, `regulatory`, `appellate`, `mediation`, `arbitration`, `other` | What sort of matter it is.                    |
| `court`        | text, up to 300 | no       |                                                                                               | The court or body hearing it.                 |
| `jurisdiction` | text, up to 200 | no       |                                                                                               | The state, country or area whose law applies. |

### `case/participant`

Someone joined or left the case.

[JSON Schema](schema/case/participant/v0.1.json) · `https://w3id.org/hari/case/participant/v0.1`

| Field        | Type            | Required | Allowed                                                                                                                                              | What it holds                                              |
| ------------ | --------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `party`      | [party](#party) | yes      |                                                                                                                                                      | Who it is, by id. The name goes in a core/party statement. |
| `role`       | word            | yes      | `plaintiff`, `defendant`, `petitioner`, `respondent`, `third_party`, `attorney`, `judge`, `witness`, `expert`, `court_reporter`, `guardian`, `other` | What they are in the case.                                 |
| `event`      | word            | yes      | `joined`, `left`                                                                                                                                     | Whether they joined or left.                               |
| `represents` | [party](#party) | no       |                                                                                                                                                      | Whom an attorney or guardian acts for.                     |

### `case/filing`

A document filed with the court, or issued by it.

[JSON Schema](schema/case/filing/v0.1.json) · `https://w3id.org/hari/case/filing/v0.1`

| Field        | Type                      | Required | Allowed                                                                          | What it holds                     |
| ------------ | ------------------------- | -------- | -------------------------------------------------------------------------------- | --------------------------------- |
| `category`   | word                      | yes      | `complaint`, `answer`, `motion`, `brief`, `notice`, `order`, `judgment`, `other` | What sort of document it is.      |
| `title`      | text, up to 500           | yes      |                                                                                  | The document's title.             |
| `filedBy`    | [party](#party)           | no       |                                                                                  | Who filed it.                     |
| `identifier` | [identifier](#identifier) | no       |                                                                                  | Its number on the court's docket. |

### `case/hearing`

A hearing, trial, deposition or meeting.

[JSON Schema](schema/case/hearing/v0.1.json) · `https://w3id.org/hari/case/hearing/v0.1`

| Field      | Type                | Required | Allowed                                                              | What it holds                                     |
| ---------- | ------------------- | -------- | -------------------------------------------------------------------- | ------------------------------------------------- |
| `category` | word                | yes      | `hearing`, `trial`, `deposition`, `mediation`, `conference`, `other` | What sort of session it is.                       |
| `title`    | text, up to 300     | yes      |                                                                      | What it is about, in a few words.                 |
| `status`   | word                | yes      | `scheduled`, `held`, `postponed`, `cancelled`                        | Whether it is planned, done, moved or called off. |
| `startsAt` | date and time (UTC) | no       |                                                                      | When it starts.                                   |
| `location` | text, up to 500     | no       |                                                                      | Where it is held.                                 |

### `case/evidence`

An item of evidence. This statement's fingerprint is how others point to the item.

[JSON Schema](schema/case/evidence/v0.1.json) · `https://w3id.org/hari/case/evidence/v0.1`

| Field           | Type                      | Required | Allowed                                                               | What it holds                                                   |
| --------------- | ------------------------- | -------- | --------------------------------------------------------------------- | --------------------------------------------------------------- |
| `type`          | word                      | yes      | `document`, `photo`, `video`, `audio`, `physical`, `digital`, `other` | What sort of item it is.                                        |
| `title`         | text, up to 255           | yes      |                                                                       | What it is, in a few words.                                     |
| `description`   | text, up to 8000          | no       |                                                                       | More about the item.                                            |
| `exhibitNumber` | text, up to 50            | no       |                                                                       | Its exhibit number or letter.                                   |
| `identifier`    | [identifier](#identifier) | no       |                                                                       | A serial number or other mark that tells it from similar items. |

### `case/custody`

One entry in an item's chain of custody: who has it and where it is.

[JSON Schema](schema/case/custody/v0.1.json) · `https://w3id.org/hari/case/custody/v0.1`

| Field       | Type                | Required | Allowed                                                                                                                               | What it holds                                               |
| ----------- | ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `statement` | SHA-256 fingerprint | yes      |                                                                                                                                       | The fingerprint of the evidence statement for the item.     |
| `action`    | word                | yes      | `collected`, `received`, `transferred`, `checked_out`, `returned`, `stored`, `examined`, `copied`, `sealed`, `unsealed`, `correction` | What happened to the item.                                  |
| `from`      | [party](#party)     | no       |                                                                                                                                       | Who handed it over.                                         |
| `to`        | [party](#party)     | no       |                                                                                                                                       | Who took it. Needed when it was transferred or checked out. |
| `location`  | text, up to 255     | no       |                                                                                                                                       | Where it is now.                                            |
| `seal`      | text, up to 100     | no       |                                                                                                                                       | The number on its seal or bag.                              |

### `case/check`

A stored file was checked against its first fingerprint.

[JSON Schema](schema/case/check/v0.1.json) · `https://w3id.org/hari/case/check/v0.1`

| Field       | Type                | Required | Allowed | What it holds                                           |
| ----------- | ------------------- | -------- | ------- | ------------------------------------------------------- |
| `statement` | SHA-256 fingerprint | yes      |         | The fingerprint of the evidence statement for the file. |
| `sha256`    | SHA-256 fingerprint | yes      |         | The SHA-256 fingerprint found this time.                |
| `isMatch`   | true or false       | yes      |         | Whether the file is still the same.                     |

### `case/event`

Something that happened, for the timeline.

[JSON Schema](schema/case/event/v0.1.json) · `https://w3id.org/hari/case/event/v0.1`

| Field         | Type             | Required | Allowed | What it holds                  |
| ------------- | ---------------- | -------- | ------- | ------------------------------ |
| `title`       | text, up to 300  | yes      |         | What happened, in a few words. |
| `description` | text, up to 8000 | no       |         | More about it.                 |

### `case/outcome`

How the case, or a part of it, ended.

[JSON Schema](schema/case/outcome/v0.1.json) · `https://w3id.org/hari/case/outcome/v0.1`

| Field      | Type            | Required | Allowed                                                                 | What it holds               |
| ---------- | --------------- | -------- | ----------------------------------------------------------------------- | --------------------------- |
| `category` | word            | yes      | `judgment`, `settled`, `dismissed`, `withdrawn`, `transferred`, `other` | How it ended.               |
| `title`    | text, up to 500 | yes      |                                                                         | The result, in a few words. |

## Shared fields

Every kind takes these, except `core/genesis`.

| Field         | Type                                        | Required | Allowed                                                    | What it holds                                                                                            |
| ------------- | ------------------------------------------- | -------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `nonce`       | text                                        | yes      | `^[0-9a-f]{32,}$`                                          | Random characters, new for each statement, so nobody can guess a statement that was left out.            |
| `recordedAt`  | date and time (UTC)                         | yes      |                                                            | When it was written down, by the signer's own clock.                                                     |
| `method`      | word                                        | yes      | `observed`, `reported`, `device`, `laboratory`, `imported` | How the signer came to know it.                                                                          |
| `occurredOn`  | day, month or year                          | no       |                                                            | The day, month or year it happened: only as much as is known.                                            |
| `occurredAt`  | date and time (UTC)                         | no       |                                                            | The exact moment it happened, when the time is known too.                                                |
| `note`        | text, up to 4000                            | no       |                                                            | Anything else worth saying. Names, emails and addresses of people don't belong here.                     |
| `marks`       | list of words, up to 3                      | no       | `privileged`, `confidential`, `work_product`               | Who shouldn't see it. Statements marked privileged or work_product are left out of a copy for outsiders. |
| `attachments` | list of [attachment](#attachment), up to 50 | no       |                                                            | Files that belong to this statement.                                                                     |

## Shared shapes

### party

A person or organization, by an id that gives nothing away.

| Field  | Type            | Required | Allowed                  | What it holds                                                                                |
| ------ | --------------- | -------- | ------------------------ | -------------------------------------------------------------------------------------------- |
| `id`   | text, up to 200 | yes      |                          | A made-up id. Never a name, email or phone number; a core/party statement may say who it is. |
| `kind` | word            | yes      | `person`, `organization` | Whether it is a person or an organization.                                                   |

### identifier

A number or code given by some outside system.

| Field    | Type            | Required | Allowed | What it holds                                                                |
| -------- | --------------- | -------- | ------- | ---------------------------------------------------------------------------- |
| `scheme` | text, up to 80  | yes      |         | The numbering system, such as iso11784 for microchips or us.parcel for land. |
| `value`  | text, up to 200 | yes      |         | The number or code itself.                                                   |
| `issuer` | text, up to 200 | no       |         | The organization that gave out the number.                                   |

### attachment

A file carried beside the record, such as a photo.

| Field       | Type                | Required | Allowed                  | What it holds                                                                         |
| ----------- | ------------------- | -------- | ------------------------ | ------------------------------------------------------------------------------------- |
| `sha256`    | SHA-256 fingerprint | yes      |                          | The SHA-256 fingerprint of the file, which is also its name inside the .hari file.    |
| `mediaType` | text                | yes      | `^[a-z]+\/[a-z0-9.+-]+$` | What sort of file it is, such as image/png.                                           |
| `name`      | text, up to 200     | yes      |                          | The file's name for people to read. It may be seen by anyone who gets this statement. |

### signed

One statement, and the signatures on it.

| Field                | Type                              | Required | Allowed | What it holds                                                                                          |
| -------------------- | --------------------------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `statement`          | group of fields                   | yes      |         | The fact itself, as an in-toto statement: whose record it belongs to, its kind, and what it says.      |
| `signatures`         | list of groups of fields, up to 8 | yes      |         | One signature for each key that signed it. Empty for a fact nobody has signed, which reads as level 0. |
| `signatures[].keyid` | text, up to 200                   | yes      |         | Which key signed it.                                                                                   |
| `signatures[].sig`   | base64                            | yes      |         | The Ed25519 signature, in base64.                                                                      |

## The record

What a `.hari` file holds. [JSON Schema](schema/record/v0.1.json).

| Field         | Type                                      | Required | Allowed                             | What it holds                                              |
| ------------- | ----------------------------------------- | -------- | ----------------------------------- | ---------------------------------------------------------- |
| `$schema`     | word                                      | no       | `https://w3id.org/hari/record/v0.1` | Where the JSON Schema is, so an editor can check the file. |
| `format`      | word                                      | yes      | `hari`                              | Says that this is a .hari record.                          |
| `specVersion` | word                                      | yes      | `0.1`                               | The version of the format it was written in.               |
| `id`          | record id                                 | yes      |                                     | The record's id: the fingerprint of its first statement.   |
| `statements`  | list of [signed](#signed), up to 50000    | yes      |                                     | The signed statements. The first is always core/genesis.   |
| `withheld`    | list of SHA-256 fingerprints, up to 50000 | no       |                                     | Fingerprints of statements left out of this copy.          |

## What the JSON Schemas can't check

A statement can fit its JSON Schema and still be refused. These rules are in the zod schemas only:

| Where                                          | Rule                                                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `occurredOn`, `bornOn` and other partial dates | A full date must be a real one. `2026-02-30` fits the pattern but isn't a day.                                                                 |
| Every text field                               | Spaces at the ends are dropped first, so text of only spaces is empty. Lengths are counted in UTF-16 units, so an emoji counts as two or more. |
| `animal/identity`                              | Must state at least one of its own fields.                                                                                                     |
| `animal/parentage`                             | Must have at least one of `parentId`, `parentIdentifier` and `parentName`.                                                                     |
| `property/description`                         | Must state at least one of its own fields.                                                                                                     |
| `case/custody`                                 | `to` is required when `action` is `transferred` or `checked_out`, and `note` when it is `correction`.                                          |

These are about the record as a whole, and `readRecord` checks them:

- The record's `id` is the SHA-256 of the first statement in canonical form, and the first statement is `core/genesis`. No later one is.
- Every other statement's `subject` is that `id`.
- A statement's kind is in `core` or in the vocabulary its genesis names.
- No statement appears twice, and no JSON object repeats a key.
- A retraction counts only when the party that made the statement signed it.
