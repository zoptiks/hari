# Example files

Twenty-two `.hari` files any reader can check itself against. Everyone and
everything in them is made up.

| File                  | Shows                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `clover.hari`         | A cow: an eartag, and a vaccination signed by a vet, with its certificate                                                                  |
| `house.hari`          | A house: repairs, an inspection, and a flood answer the inspector disputes                                                                 |
| `case.hari`           | A case about both: an exhibit's custody, links to the two files above, and one privileged statement left out                               |
| `machine.hari`        | A CNC mill: maker specification, operating hours, service, and an ISO/IEC 17025 lab calibration with its certificate                       |
| `ring.hari`           | A sapphire ring: gem-lab grading report, a confidential appraisal, provenance, and a treatment disclosure the gem lab disputes             |
| `learner.hari`        | A graduate: issuer-bound party & `holderCommitment`, degree, board exam, license, employer-confirmed internship, and one withheld course   |
| `research.hari`       | A materials study: pre-registration, IRB exemption, CSV dataset, journal publication, and independent lab replication                      |
| `curriculum.hari`     | A B.S. Civil Engineering curriculum: overview with ISCED code, outcomes, syllabus attachment, and accredited status with `statusCheck`     |
| `creative.hari`       | A numbered photograph: work details, contributor credit, edition size, rights, museum exhibition, and archive master-file attribution      |
| `supply.hari`         | A coffee lot: origin, HS-coded specification, ISO/IEC 17025 lab COA, organic certification, and sealed shipment custody                    |
| `infrastructure.hari` | A highway bridge: stamped design & HL-93 load rating, biennial inspection with report, and renewed DOT operating permit with `statusCheck` |
| `health.hari`         | A patient summary: clinician-bound party, `holderCommitment` allergy & Tdap vaccine, lab A1c with LOINC code, and one withheld condition   |
| `ai.hari`             | An AI model: model card, independent red-team evaluation report, disclosure, and EU AI Act conformity with `statusCheck`                   |
| `environment.hari`    | A reforestation project: site baseline, carbon credit issuance, ISO 14064-3 MRV audit attachment, and wildfire reversal                    |
| `media.hari`          | A news photo: capture with C2PA summary, independent geolocation verification, publication, and one privileged source withheld             |
| `logbook.hari`        | A pilot logbook: examiner-bound party, IFR flight entry with `holderCommitment`, and Instrument Proficiency Check                          |
| `organization.hari`   | A cooperative: formation, board security resolution, and independent SOC 2 Type II unqualified audit report                                |
| `hardware.hari`       | An HSM: build with CycloneDX HBOM attachment, FIPS 140-3 lab attestation, firmware digest, tamper seal, and VEX vulnerability notice       |
| `estate.hari`         | An estate: executed will, notarized witness attestation, inventory linked to `house.hari`, and probate Letters Testamentary                |
| `cross-issuer.hari`   | A negative trust test: a trusted `institution` signing a degree claiming a different `issuer` stays at level 1 instead of rising to level 3 |
| `checkpoint.hari`     | Completeness check: `core/checkpoint`, `codes`, and `statusCheck` on a machinery record so silent omission by a holder is caught           |
| `key-lifecycle.hari`  | Key lifecycle: a rotated key with a pre-rotation RFC 3161 timestamp stays level 3, while an untimestamped compromised key drops to level 0 |

Each also comes as a `.hari.zip`, packed with any files it names.

`keys.json` has each signer's Ed25519 public key (raw, base64), party and
roles. `<name>.expected.json` has what a reader that trusts those keys should
find: the id, the attachments, and each fact's digest, trust level and
signers.

The private keys weren't kept.
