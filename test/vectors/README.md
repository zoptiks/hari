# Example files

Three `.hari` files any reader can check itself against. Everyone and
everything in them is made up.

| File          | Shows                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| `clover.hari` | A cow: an eartag, and a vaccination signed by a vet, with its certificate                                    |
| `house.hari`  | A house: repairs, an inspection, and a flood answer the inspector disputes                                   |
| `case.hari`   | A case about both: an exhibit's custody, links to the two files above, and one privileged statement left out |

Each also comes as a `.hari.zip`, with the one text file it names.

`keys.json` has each signer's Ed25519 public key (raw, base64), party and
roles. `<name>.expected.json` has what a reader that trusts those keys should
find: the id, the attachments, and each fact's digest, trust level and
signers.

The private keys weren't kept.
