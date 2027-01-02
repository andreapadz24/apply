# Third-party software and assets

The MIT license in the root covers original Apply code, not third-party materials.

- Native installers include Node.js, Electron and Chromium. Their notices ship with the application as NODE-LICENSE.txt, LICENSE.electron.txt and LICENSES.chromium.html.
- Package dependencies and transitive dependencies are locked in `package-lock.json`. Build output includes `dist/THIRD_PARTY_NOTICES.txt`, generated from the installed package licenses.
- PDF.js and its bundled resources retain the respective upstream license notices in `public/vendor/pdfjs/`, including the notices accompanying standard fonts, maps and WebAssembly resources.
- Inter and Newsreader retain their font notices in `public/fonts/`.
- Offline location suggestions contain adapted GeoNames geographic data, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribution, source and modifications are recorded in `geo/README.md` (included in the portable distribution).
- The original Apply icon and styling are distributed with Apply. Names of tools and companies are used for identification. The catalog uses neutral monograms rather than redistributing unverified third-party logos.
- The AI assistant settings include eight identification marks from [Lobe Icons](https://github.com/lobehub/lobe-icons) via @lobehub/icons-static-svg 1.107.0, MIT, copyright 2023 LobeHub. See [the bundled license](public/vendor/lobe-icons/LICENSE.txt). Brand rights remain with their respective owners.
- No affiliation with or endorsement by OpenAI, Google, GitHub or other named providers is implied. Their services and marks are subject to their own terms.

When adding a dependency, font, icon, dataset or other content, verify its redistribution terms and keep the required notices. Do not copy restricted or unverified assets into the project.

## Demo screenshots

The screenshots are examples captured with fictional data, using Apply’s local logo uploads. They do not represent actual vacancies, pay ranges, offers, interviews or partnerships. No logo catalog, live logo lookup or demo records are installed. Company trademarks belong to their respective owners.

Source files on Wikimedia Commons include [OpenAI](https://commons.wikimedia.org/wiki/File:OpenAI_logo_2025_%28symbol%29.svg), [Spotify](https://commons.wikimedia.org/wiki/File:Spotify_logo_without_text.svg), [Google](https://commons.wikimedia.org/wiki/File:Google_Favicon_2025.svg), [Meta](https://commons.wikimedia.org/wiki/File:Meta_Platforms_Inc._logo_%28cropped%29.svg) and [Netflix](https://commons.wikimedia.org/wiki/File:Netflix_2015_N_logo.svg). Each file page describes its copyright status and trademark considerations. These marks appear only in illustrative app screenshots and are outside the MIT license for the code.
