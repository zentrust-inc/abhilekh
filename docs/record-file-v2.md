# The record file, format abhilekh.export.v2

28 December 2026. What a patient gets from **Menu › Download my record › Make my copy › Download everything (data and photos)**.
The point of this file: her record must be usable without Abhilekh.

## In the ZIP

| File | What it is |
|---|---|
| `record.json` | The whole record of one person, UTF-8 JSON |
| `photos/<paper>.jpg` (png, webp, heic, pdf) | Each original, byte for byte. Its SHA-256 is in `record.json` and is checked before the file is saved |
| `READ ME.txt` | A short explanation in English and Nepali |

The ZIP is not locked. Anyone who opens it can read it.

## record.json

- `format`, `made_at`, `stamp`: the copy was made by the patient and is not verified by any institution.
- `person.name`, `details_told`, `allergies_told`: told by the patient, not from a paper.
- `papers[]`, each with a `kind`:
  - `checked`: the patient confirmed it. `results`, `medicines`, `date_as_written`, `facility` and `clinician` are what she confirmed, as printed.
  - `not_checked`: nothing here has been confirmed by anyone.
  - `sample`: invented SAMPLE data.

On each checked result or medicine:

- `where`: `[left, top, right, bottom]` in pixels of the original photo; `null` when it was not found. For a medicine it is also `null` when she typed other words than the readers. For a result she corrected, it is the place of the value the readers read.
- `changed`: only the fields where she confirmed something else than the readers read, with **the readers' words**. `null` means nothing was changed, or that it is not known (next paragraph).

Papers confirmed before this version do not remember which line came from which row, so `where` and `changed` are `null` there. Their whole reading is still under `reading`.

On each paper with a reading, `reading`:

- `source` always says it was not checked by the patient. Never show these values as confirmed.
- `found`: each field with `text`, `state` (`agreed`, `confirm`, `unresolved`, `empty`) and, for a disputed field, the readers' versions `a` and `b`.
- `full_copy`: the word-for-word copy of the page. `full_copy_agreement`: what the two readers agreed on, per path.
- `text_lines`: the second reader's lines. `readers`: which models read it. `read_at`: when.

`decisions` is the paper's append-only decision log, when it has one.

## What is not in it

Who opened a share, the emergency card's choices, sign-in details, and the price of a reading.
Abhilekh cannot load this file back in yet.
