# EU Impressum, Legal Page & VAT Contact Finder

Fast, zero-browser HTTP/Cheerio Apify Actor built for **European B2B sales teams (DACH, Italy, France, Spain, Benelux, UK), Clay, n8n, and Make.com enrichment pipelines**.

Standard scrapers stop at the homepage footer. This Actor automatically discovers localized legal & imprint pages (`/impressum`, `/imprint`, `/note-legali`, `/mentions-legales`, `/aviso-legal`, `/legal`, `/contatti`, `/contact`) and extracts:
- **EU VAT / P.IVA / USt-IdNr** numbers (`DE`, `ATU`, `IT`, `FR`, `ES`, `NL`, `BE`, `PL`, `GB`, `CHE`)
- **Company Registration IDs** (`HRB`, `HRA`, `REA`, `SIRET`, `SIREN`, `KvK`)
- **Ranked Contact Emails** (prioritizing direct/personal emails over generic `info@` addresses)
- **Phones & Social Links** (`linkedin`, `facebook`, `instagram`)
