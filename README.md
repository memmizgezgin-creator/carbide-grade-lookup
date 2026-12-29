# carbide-grade-lookup

Look up carbide insert grade equivalents across brands, from the command line or from a Google Sheet. It is a thin client for the free CuttingToolsAI JSON API: no key, no signup, CORS enabled.

The API returns every other-brand grade that sits at the same ISO 513 application position as the grade you ask about, with a verification flag per row. Same ISO position is a starting point. Coating, substrate and edge prep still differ, so prove any substitution on a sample part.

## Python CLI

Standard library only, Python 3.8+.

```
python3 carbide_grade_lookup.py GC4325
python3 carbide_grade_lookup.py GC4325 --target Kennametal
python3 carbide_grade_lookup.py GC4325 --verified-only --json
```

## Google Sheets

Open Extensions > Apps Script, paste `apps-script/Code.gs`, save. Then:

```
=XREF("GC4325")
=XREF("GC4325", "Kennametal")
```

Packaged add-on source (for the Google Workspace Marketplace listing): `sheets-addon/`.

## Raw API

```
curl "https://cuttingtoolsai.eu/api/xref?grade=GC4325"
```

Full field description and sources: https://cuttingtoolsai.eu/api

## Related

- Grade reference pages: https://cuttingtoolsai.eu/ref/
- Insert code decoder (ISO 1832 / ANSI B212.4): https://cuttingtoolsai.eu/insert-decoder

## Open dataset

The grade data behind the API is also published as a free dataset (561 grades, 15 manufacturers, ISO 513 application classes, CC BY 4.0): https://cuttingtoolsai.eu/open-data/ . Mirrors: Hugging Face (mrtttt/carbide-grades-iso513), Kaggle (muratnder/carbide-grades-iso513) and Zenodo (DOI 10.5281/zenodo.24558099).

## License

MIT. Data belongs to CuttingToolsAI, see the API page for terms and sources.
