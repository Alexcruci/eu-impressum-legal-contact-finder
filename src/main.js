import { load } from "cheerio";

const EMAIL_RE = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]\d{3,4}[\s.-]\d{3,5}/g;
const IGNORE_EMAIL_RE = /(example\.com|sentry\.io|wixpress\.com|schema\.org|w3\.org|\.png$|\.jpg$|\.webp$)/i;
const ROLE_EMAIL_RE = /^(info|contact|hello|support|sales|admin|office|privacy|legal|noreply|no-reply|postmaster|webmaster|contatti|amministrazione)@/i;

// European VAT / Tax ID patterns (DE, AT, IT, FR, ES, NL, BE, PL, GB, CH)
const EU_VAT_RE = /\b(?:DE\s?\d{9}|ATU\s?\d{8}|IT\s?\d{11}|FR\s?[A-Z0-9]{2}\s?\d{9}|ES\s?[A-Z0-9]\d{7}[A-Z0-9]|NL\s?\d{9}B\d{2}|BE\s?0?\d{9}|PL\s?\d{10}|GB\s?\d{9}|CHE-?\d{3}\.?\d{3}\.?\d{3})\b/gi;
const PIVA_RE = /(?:P\.?\s?IVA|Partita\s+IVA|USt-?IdNr\.?|VAT\s*(?:ID|No\.?|Number)?)\s*[:#]?\s*([A-Z]{0,3}\s?[\d.\-]{8,14})/gi;
const REG_RE = /\b(?:HRB\s?\d{3,7}|HRA\s?\d{3,7}|REA\s?[A-Z]{2}[-\s]?\d{4,8}|SIRET\s?\d{14}|SIREN\s?\d{9}|KvK\s?\d{8})\b/gi;

const LEGAL_LINK_RE = /(impressum|imprint|legal|note-legali|mentions-legales|aviso-legal|colofon|rechtliches|contatti|contact|kontakt|about)/i;

function normalizeUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
}

async function fetchHtml(url, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "User-Agent": "AgentForge-EU-Legal-Finder/1.0 (+https://alexcruci.github.io/agentforge/)" },
      signal: ctrl.signal
    });
    if (!res.ok) return { ok: false, status: res.status, finalUrl: res.url, html: "" };
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (ct && !ct.includes("text/html") && !ct.includes("application/xhtml")) {
      return { ok: false, status: res.status, finalUrl: res.url, html: "" };
    }
    return { ok: true, status: res.status, finalUrl: res.url, html: await res.text() };
  } catch (err) {
    return { ok: false, status: 0, finalUrl: url, html: "", error: err.message };
  } finally {
    clearTimeout(t);
  }
}

function extractSignals(html, $doc, collector) {
  const text = $doc("body").text().replace(/\s+/g, " ");

  $doc('a[href^="mailto:"]').each((_, el) => {
    const e = ($doc(el).attr("href") || "").replace(/^mailto:/i, "").split("?")[0].trim().toLowerCase();
    if (e && !IGNORE_EMAIL_RE.test(e)) collector.emails.add(e);
  });
  for (const m of (html.match(EMAIL_RE) || [])) {
    const e = m.toLowerCase();
    if (!IGNORE_EMAIL_RE.test(e)) collector.emails.add(e);
  }

  $doc('a[href^="tel:"]').each((_, el) => {
    const p = ($doc(el).attr("href") || "").replace(/^tel:/i, "").trim();
    if (p.length >= 7) collector.phones.add(p);
  });
  if (collector.phones.size < 2) {
    for (const m of (text.match(PHONE_RE) || []).slice(0, 3)) {
      if (m.replace(/\D/g, "").length >= 8) collector.phones.add(m.trim());
    }
  }

  for (const v of (text.match(EU_VAT_RE) || [])) {
    collector.vatIds.add(v.replace(/\s+/g, "").toUpperCase());
  }
  let match;
  PIVA_RE.lastIndex = 0;
  while ((match = PIVA_RE.exec(text)) !== null) {
    if (match[1]) collector.vatIds.add(match[1].replace(/\s+/g, "").toUpperCase());
  }
  for (const r of (text.match(REG_RE) || [])) {
    collector.registryIds.add(r.trim().toUpperCase());
  }

  $doc("a[href]").each((_, el) => {
    const href = $doc(el).attr("href") || "";
    if (!collector.socials.linkedin && /linkedin\.com\/(company|in)\//i.test(href)) collector.socials.linkedin = href;
    if (!collector.socials.facebook && /facebook\.com\//i.test(href)) collector.socials.facebook = href;
    if (!collector.socials.instagram && /instagram\.com\//i.test(href)) collector.socials.instagram = href;
  });
}

function rankEmails(emailSet) {
  const arr = Array.from(emailSet);
  const direct = arr.filter((e) => !ROLE_EMAIL_RE.test(e));
  const role = arr.filter((e) => ROLE_EMAIL_RE.test(e));
  return [...direct, ...role];
}

export async function findEuLegalContacts(rawUrl, timeoutMs = 10000) {
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) return { inputUrl: rawUrl, error: "Invalid URL" };

  const home = await fetchHtml(parsed.href, timeoutMs);
  if (!home.ok || !home.html) {
    return {
      auditedAt: new Date().toISOString(),
      url: parsed.href,
      hostname: parsed.hostname,
      httpStatus: home.status,
      error: home.error || `HTTP ${home.status}`
    };
  }

  const $home = load(home.html);
  const collector = {
    emails: new Set(),
    phones: new Set(),
    vatIds: new Set(),
    registryIds: new Set(),
    socials: {}
  };

  extractSignals(home.html, $home, collector);

  // Discover up to 3 same-origin legal/impressum/contact pages
  const candidateUrls = new Set();
  const origin = new URL(home.finalUrl).origin;

  $home("a[href]").each((_, el) => {
    const rawHref = ($home(el).attr("href") || "").trim();
    const label = $home(el).text().trim();
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;
    if (!LEGAL_LINK_RE.test(`${rawHref} ${label}`)) return;
    try {
      const abs = new URL(rawHref, home.finalUrl);
      if (abs.origin === origin && abs.href !== home.finalUrl) {
        candidateUrls.add(abs.href);
      }
    } catch { /* ignore invalid href */ }
  });

  // Prioritize impressum/legal over generic contact/about
  const sortedCandidates = Array.from(candidateUrls)
    .sort((a, b) => {
      const aLegal = /(impressum|imprint|legal|note-legali|mentions-legales|aviso-legal)/i.test(a) ? 0 : 1;
      const bLegal = /(impressum|imprint|legal|note-legali|mentions-legales|aviso-legal)/i.test(b) ? 0 : 1;
      return aLegal - bLegal;
    })
    .slice(0, 3);

  const crawledLegalPages = [];
  await Promise.all(
    sortedCandidates.map(async (subUrl) => {
      const sub = await fetchHtml(subUrl, timeoutMs);
      if (sub.ok && sub.html) {
        crawledLegalPages.push(sub.finalUrl);
        extractSignals(sub.html, load(sub.html), collector);
      }
    })
  );

  const rankedEmails = rankEmails(collector.emails);

  return {
    auditedAt: new Date().toISOString(),
    url: home.finalUrl,
    hostname: parsed.hostname,
    companyTitle: $home("title").first().text().trim(),
    legalPagesCrawled: crawledLegalPages,
    vatIds: Array.from(collector.vatIds).slice(0, 5),
    primaryVatId: Array.from(collector.vatIds)[0] || null,
    registryIds: Array.from(collector.registryIds).slice(0, 5),
    primaryEmail: rankedEmails[0] || null,
    directEmails: rankedEmails.filter((e) => !ROLE_EMAIL_RE.test(e)).slice(0, 5),
    allEmails: rankedEmails.slice(0, 8),
    phones: Array.from(collector.phones).slice(0, 4),
    ...collector.socials
  };
}

if (process.argv.includes("--local")) {
  const target = process.argv[process.argv.indexOf("--local") + 1] || "https://alexcruci.github.io/agentforge/";
  console.log(JSON.stringify(await findEuLegalContacts(target, 10000), null, 2));
} else {
  const { Actor } = await import("apify");
  await Actor.init();
  const input = (await Actor.getInput()) || {};
  const urls = Array.isArray(input.urls) ? input.urls : [];
  const concurrency = Math.max(1, Math.min(20, Number(input.concurrency) || 5));
  const timeoutMs = Math.max(3000, Math.min(30000, (Number(input.timeoutSecs) || 10) * 1000));

  for (let i = 0; i < urls.length; i += concurrency) {
    const batch = urls.slice(i, i + concurrency);
    const results = await Promise.all(batch.map((u) => findEuLegalContacts(u, timeoutMs)));
    await Actor.pushData(results);
  }
  await Actor.exit();
}
