# The `.hari` format

One signed record for the whole life of an animal, property, legal case,
machine, valuable, learner, research study, curriculum, creative work,
supply-chain batch, civil structure, clinical summary, AI model, environmental
project, news capture, career logbook, organization, regulated
hardware, estate or law. It holds facts, who stands behind each one, and the files that back
them up, in a JSON file that people can read and any program can load.

**Status: v0.1, a draft.** Anything may change before v1, including the
addresses inside the file. No released app uses it yet, and it has had no
outside security review.

**[hari.wiki](https://hari.wiki)** has the guides, a page for every kind of
fact, and a page that opens a `.hari` file in your browser.

## Start here

| Read                              | For                                                       |
| --------------------------------- | --------------------------------------------------------- |
| [SPEC.md](SPEC.md)                | How the file works, and what it doesn't prove             |
| [GLOSSARY.md](GLOSSARY.md)        | Every term in plain words                                 |
| [REFERENCE.md](REFERENCE.md)      | Every kind of fact and every field                        |
| [GOVERNANCE.md](GOVERNANCE.md)    | What "supports `.hari`" means, and how it changes         |
| [vocabularies.json](vocabularies.json) | Vocabulary registry, maturity status and role rules |
| [schema/](schema)                 | JSON Schemas                                              |
| [test/vectors/](test/vectors)     | Example files to check a reader against                   |
| [scripts/](scripts)               | Generator for `REFERENCE.md`, verifier, CLI/HTML inspector (`inspect.mjs`) and Open Badges converter |

## In short

- A `.hari` file is plain JSON. Open it in any text editor and read it. Photos
  and documents can travel beside it, in a `.hari.zip`.
- Each fact is its own [in-toto](https://github.com/in-toto/attestation)
  statement, signed with Ed25519. Saving the file again in another layout
  doesn't break a signature.
- Nothing is edited. A mistake is taken back and said again.
- Each reader decides whom to trust, and works out a level from 0 to 4 for
  each fact. A file can't claim a level for itself.
- A holder can leave facts out, and the file can say that they did.

## Taking part

Open an issue, above all if you have tried to write a reader, or if you work
in one of these fields and a kind or field is wrong. Please report a security
problem privately, through the repository's Security tab.

## Licence

[Apache 2.0](LICENSE), for the text, the schemas and the example files.
