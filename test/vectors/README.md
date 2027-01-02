# Example files

Twenty-six `.hari` files covering **all 21 vocabularies**, **all 169 fact
kinds (100% coverage)**, and **all five trust levels (0 through 4)**. Everyone
and everything in them is made up.

| File                  | Shows                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `clover.hari`         | A cow: an ear tag and a vet-signed vaccination with its certificate                                                                        |
| `dog.hari`            | A Border Collie: microchip, typo + `core/retraction`, **level 4 Proven** DNA genetic test, parentage, care, welfare, litter, custody, death |
| `house.hari`          | A house: repairs, an inspection, and a flood answer the inspector disputes                                                                 |
| `building.hari`       | A mixed-use building: description, closed solar/seismic permit, easement, recorded sale transfer, and occupancy                            |
| `case.hari`           | A case about Clover and the house: exhibit custody, links to both files, and one privileged statement withheld                             |
| `suit.hari`           | A civil contract suit: mediation hearing, settlement stipulation event, and stipulated dismissal outcome                                   |
| `machine.hari`        | A CNC mill: all 9 `machinery/*` kinds from spec, hours, service, ISO 17025 calibration, safety inspection, retrofit, incident, lien, sale, retirement |
| `ring.hari`           | A sapphire ring: all 10 `valuable/*` kinds—creation, gem-lab grading, condition, service, provenance, disputed disclosure, lien, confidential appraisal, loss/recovery |
| `learner.hari`        | A graduate: all 9 `education/*` kinds—issuer-bound party, `holderCommitment`, coursework (+ withheld), degree, FE exam, EIT license, internship, capstone, honor, standing |
| `research.hari`       | A materials study: all 9 `research/*` kinds—preregistration, IRB exemption, funding, contributor, CSV dataset, journal article, peer review, lab replication, erratum |
| `curriculum.hari`     | A B.S. Civil Engineering program: all 9 `curriculum/*` kinds—overview (ISCED), outcomes, module, syllabus, capstone assessment, ABET accreditation, alignment, revision, retirement |
| `creative.hari`       | A numbered photograph: all 8 `creative/*` kinds—work, contributor, edition, rights, portfolio release, museum exhibition, master-file attribution, derivative |
| `supply.hari`         | A coffee lot: all 8 `supply/*` kinds—origin, HS-coded spec, processing, ISO 17025 COA, organic cert, custody, EUDR disclosure, cleared recall |
| `infrastructure.hari` | A highway bridge: all 8 `infrastructure/*` kinds—stamped design, commissioning, HL-93 load rating, biennial inspection, maintenance, impact incident, DOT permit, decommissioning |
| `health.hari`         | A patient summary: all 9 `health/*` kinds—clinician-bound party, conditions (+ withheld), `holderCommitment` allergy & vaccine, meds, ECG, LOINC A1c, encounter, care plan, directive |
| `ai.hari`             | An AI model: all 8 `ai/*` kinds—model card, lineage, DPO training, red-team eval, copyright disclosure, EU AI Act compliance, security incident, deprecation |
| `environment.hari`    | A reforestation project: all 8 `environment/*` kinds—site, LiDAR baseline, planting, ISO 14064-3 MRV audit, credit issuance, retirement, wildfire reversal, conservation easement |
| `media.hari`          | A news photo: all 7 `media/*` kinds—C2PA capture, public + withheld privileged source, geolocation verification, IFCN fact-check, publication, clarification, WORM archive custody |
| `logbook.hari`        | A pilot logbook: all 7 `logbook/*` kinds—examiner-bound party, profile, IFR flight (`holderCommitment`), sign-off, IPC checkride, currency, incident, verified summary |
| `organization.hari`   | A cooperative: all 7 `organization/*` kinds—formation, bylaws, board resolution, elected officer, SOC 2 Type II audit, annual good-standing filing, conversion |
| `hardware.hari`       | An HSM: all 7 `hardware/*` kinds—build with CycloneDX HBOM, FIPS 140-3 attestation, signed firmware, tamper seal, custody, patched CVE VEX, zeroized decommission |
| `estate.hari`         | An estate: all 7 `estate/*` kinds—executed will, notarized witness, qualified executor, inventory + `core/link` to `house.hari`, probate letters, confidential distribution, closure |
| `law.hari`            | One section of a law: all 4 `law/*` kinds—the official wording at **level 3**, a later copy by a library at level 1, the act that changed it, and a court striking down one part |
| `cross-issuer.hari`   | A negative trust test: a trusted `institution` signing a degree claiming a different `issuer` stays at level 1 instead of rising to level 3 |
| `checkpoint.hari`     | Completeness check: `core/checkpoint`, `codes`, and `statusCheck` on a machinery record so silent omission by a holder is caught           |
| `key-lifecycle.hari`  | Key lifecycle: a rotated key with a pre-rotation RFC 3161 timestamp stays level 3, while an untimestamped compromised key drops to level 0 |

Each also comes as a `.hari.zip`, packed with any files it names.

`keys.json` has each signer's Ed25519 public key (raw, base64), party and
roles. `<name>.expected.json` has what a reader that trusts those keys should
find: the id, the attachments, and each fact's digest, trust level and
signers.

The private keys weren't kept.
