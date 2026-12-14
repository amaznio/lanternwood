<div align="center">

<img src="https://github.com/user-attachments/assets/f3327f7f-5a19-403d-b881-d540287cdf14" width="120" height="120" alt="Voyage WZ Extractor logo" />

# Voyage WZ Extractor: Version 83 WZ File Extractor

**A pure Node.js WZ extractor for version 83 game files.** It turns `.wz` files into JSON, PNG, MP3 and WAV.

<br />

![License](https://img.shields.io/github/license/comcad/Voyage-Wz-Extractor?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2018-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)

[![Stars](https://img.shields.io/github/stars/comcad/Voyage-Wz-Extractor?style=flat-square&logo=github)](https://github.com/comcad/Voyage-Wz-Extractor/stargazers)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square)
[![Discord](https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white)](https://discord.gg/SCVxm6tB4g)

</div>

<br />

An open-source **WZ extractor** for **version 83** game files. It reads a folder of `*.wz` files and writes plain JSON, PNG and MP3/WAV files that your engine or **web client** can load directly. It is one Node.js file with no dependencies, and it makes the assets folder that [**Voyage Client**](https://github.com/comcad/Voyage-Client), [Voyage-Server](https://github.com/comcad/Voyage-Server), [Voyage-Editor](https://github.com/comcad/Voyage-Editor) and [Voyage-Bots](https://github.com/comcad/Voyage-Bots) read.

## 🚀 Usage

Requires **Node.js ≥ 18**. Nothing to install.

```sh
git clone https://github.com/comcad/Voyage-Wz-Extractor
cd Voyage-Wz-Extractor
node wz-extract.mjs <path-to-wz-folder> ../voyage-assets
```

This writes the assets folder beside the extractor (`voyage-assets`), where Voyage Client, Voyage-Server, Voyage-Editor and Voyage-Bots look for it by default.

> 📝 **Note:** Use the `.wz` files provided by [Cosmic](https://github.com/P0nk/Cosmic) for full compatibility.

### Current client installs (split WZs)

A client's `Data` folder (`Data/<Category>/[<Sub>/]<Name>.wz`, `<Name>_000.wz` and a `_Canvas` folder) works too. Point the extractor at that `Data` folder:

```sh
node wz-extract.mjs "C:/Nexon/Library/maplestorycw/appdata/Data" ../voyage-assets UI
```

- Strings are read with the GMS key or, when a file has none, as unencrypted text. The extractor picks the one that decodes each file.
- Sub-folders keep their place (`Character/Hair/<id>.img.json`).
- Images stored as links into a `_Canvas` WZ (`_outlink`) are extracted there and the JSON nodes are pointed at the PNG, with its real size.
- Names that Windows can't use as file names (`button:select`) are written with `_` in place of `:` in PNG and sound paths.
- `RawData` nodes (fonts, lookup tables) are saved as `.bin` files. BC7 images decode.
- The encrypted `.ms` packs in `Packs/` (Mob and Skill data) are read too (`ms-pack.mjs`, ChaCha20 "v2" format). Their images are ordinary WZ images and are written next to the WZ ones (`Mob/0000001.img.json`, `Skill/100.img.json`).

**After a client patch**, re-run with `--update`. Only WZ files whose size or modified time changed are read again:

```sh
node wz-extract.mjs "C:/Nexon/Library/maplestorycw/appdata/Data" ../voyage-assets --update
```

Every client run ends with a report (also saved as `extract-report.json` in the output folder). It prints `OK`, or lists failed WZ files, unknown image format IDs and unresolved `_outlink`s, and exits with code 1. A new format or layout in a patch shows up there by name. Files a patch removed are not deleted from the output.

<details>
<summary><b>Extra options</b></summary>

<br />

```sh
# Only specific WZ files
node wz-extract.mjs ./wz ./assets Character Mob Map

# One IMG (fast)
node wz-extract.mjs ./wz ./assets --only=Character/00002000

# JSON only (skip PNG/WAV output)
node wz-extract.mjs ./wz ./assets --json-only

# Re-run after a failure: skip already-extracted IMGs
node wz-extract.mjs ./wz ./assets --resume
```

</details>

## 💬 Community

[![Discord](https://img.shields.io/badge/Discord-discord.gg%2FSCVxm6tB4g-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/SCVxm6tB4g)

## 📄 License

- **License:** [PolyForm Noncommercial License 1.0.0](LICENSE)


## ⚠️ Disclaimer

### No Game Assets Included
This repository contains **no** copyrighted game assets: no `.wz` files, extracted images, audio, maps or any other game data. It contains only source code.

To use this software, you must supply your own legally obtained copy of the game files. You are solely responsible for making sure you have the legal right to possess and use them. The contributors do not provide, host, link to or distribute these files, and will not help anyone obtain them.

### Intended Use
This software is provided for educational, research and interoperability purposes, and for use with self-hosted servers on a private, non-commercial basis. It is not intended to circumvent any technological protection measure, to replace or compete with any official product or service, or to be used for commercial gain.

The contributors do not sell this software, charge for access or accept payment for in-game items or advantages. Anyone who does so with this software acts on their own account and at their own risk.

### License Scope
The MIT license in this repository applies **only** to the source code written by the contributors. It grants no rights to any third party's trademarks, assets or other intellectual property.

### No Warranty
THIS SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR CONTRIBUTORS BE LIABLE FOR ANY CLAIM, DAMAGES, OR OTHER LIABILITY ARISING FROM THE USE OF THIS SOFTWARE.

### Your Responsibility
You are responsible for complying with all applicable laws, and with any license or terms of service that apply to the game files and servers you use.
