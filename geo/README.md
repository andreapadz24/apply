# Offline location search data

Contains an adapted snapshot of **GeoNames** geographical data, licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Attribution: GeoNames contributors — https://www.geonames.org/

Source files: https://download.geonames.org/export/dump/ (cities500.zip, countryInfo.txt, admin1CodesASCII.txt).

Changes by Apply: extracted populated-place names, country and region codes, population and normalized name aliases; omitted unused columns; generated a compressed JSON search index. This dataset is not covered by Apply's MIT license. It is supplied as-is, may contain errors and is not an authoritative address or administrative boundary service.

The exact snapshot and input checksums are recorded in `metadata.json`. To regenerate, download the three source files, extract cities500.zip, put the three extracted text files in the ignored `.geo-import/` directory at the checkout root, and run `node scripts/import-geonames.mjs`. Remove the temporary inputs after regenerating. The importer accepts no path arguments and refuses symlinked inputs. No network access or API account is needed to search the bundled snapshot at runtime. Missing places can always be entered manually.
