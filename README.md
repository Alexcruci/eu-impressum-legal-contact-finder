# EU Impressum, VAT Number & Company Email Scraper

Standard contact scrapers stop at the homepage footer and miss legally mandated European corporate details. This ultra-fast **HTTP + Cheerio** Actor automatically discovers localized legal pages (`/impressum`, `/imprint`, `/note-legali`, `/mentions-legales`, `/aviso-legal`, `/legal`, `/contatti`, `/contact`) across **Germany, Austria, Switzerland, Italy, France, Spain, Netherlands, Belgium, Poland, and the UK**.

## What It Extracts Per Company
- **EU VAT / Tax IDs:** `DE`, `ATU`, `IT` (P.IVA), `FR`, `ES`, `NL`, `BE`, `PL`, `GB`, `CHE` (`primaryVatId` + `vatIds`).
- **Company Registry IDs:** `HRB`, `HRA`, `REA`, `SIRET`, `SIREN`, `KvK`.
- **Ranked Contact Emails:** Automatically prioritizes direct/personal emails (`directEmails`) ahead of generic `info@` addresses (`primaryEmail`, `allEmails`).
- **Phones, Socials & Crawled Legal URLs:** `phones`, `linkedin`, `facebook`, `instagram`, `legalPagesCrawled`.

## Example Input
```json
{
  "urls": [
    "https://example-gmbh.de",
    "https://example-srl.it"
  ],
  "concurrency": 5,
  "timeoutSecs": 10
}
```

## Example Output
```json
{
  "url": "https://example-gmbh.de/",
  "companyTitle": "Example GmbH",
  "legalPagesCrawled": ["https://example-gmbh.de/impressum"],
  "primaryVatId": "DE123456789",
  "registryIds": ["HRB 123456"],
  "primaryEmail": "m.mueller@example-gmbh.de",
  "directEmails": ["m.mueller@example-gmbh.de"],
  "phones": ["+49 30 1234567"]
}
```

## Ideal for Clay, n8n, Make.com & European B2B Sales
- Chain after **Google Maps Scraper** for DACH / IT / FR / ES prospecting.
- Verify real legal entities via VAT/HRB/SIRET before enriching in Apollo or Clay.

## More B2B Lead & Audit Actors by AgentForge
- [Shopify App Detector & Store Email Scraper](https://apify.com/agent-forge/shopify-ecommerce-app-cro-auditor)
- [Website Accessibility (WCAG/ADA) & GDPR Cookie Checker](https://apify.com/agent-forge/wcag-eaa-gdpr-lead-auditor)
- [Website Tech Stack, Booking & Contact Email Enricher](https://apify.com/agent-forge/local-biz-conversion-enricher)
- [llms.txt, AI Crawler (GPTBot/Claude) & Schema Checker](https://apify.com/agent-forge/geo-llms-txt-bulk-auditor)
