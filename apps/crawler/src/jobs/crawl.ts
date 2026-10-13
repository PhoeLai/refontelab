/**
 * CRAWL job — US-01, US-02, US-05
 * Uses Playwright to load the homepage + key pages, capture HTML, headers,
 * screenshot, and detect the tech stack (CMS, frameworks, server).
 *
 * Key pages crawled automatically:
 *   - Homepage (always)
 *   - Contact page (if detected)
 *   - Mentions légales (if detected)
 *   - Privacy policy (if detected)
 *   - Services/Produits page (if detected)
 */
import { chromium, type Page } from 'playwright'
import type { CrawlResult, StackDetection, PageInfo } from '@refontelab/types'

// CMS / framework fingerprints: [name, test function]
type Fingerprint = { name: string; version?: (html: string, headers: Record<string, string>) => string | undefined; obsoleteVersions?: string[] }

const CMS_FINGERPRINTS: Array<{ matcher: (html: string, headers: Record<string, string>) => boolean; info: Fingerprint }> = [
  {
    matcher: (html) => html.includes('/wp-content/') || html.includes('wp-json'),
    info: {
      name: 'WordPress',
      version: (html) => {
        const m = html.match(/ver=(\d+\.\d+\.?\d*)/); return m?.[1]
      },
      obsoleteVersions: ['5.', '4.', '3.', '2.', '1.'],
    },
  },
  {
    matcher: (html) => html.includes('Joomla') || html.includes('/media/jui/'),
    info: { name: 'Joomla', obsoleteVersions: ['3.', '2.', '1.'] },
  },
  {
    matcher: (html) => html.includes('data-drupal') || html.includes('Drupal.settings'),
    info: { name: 'Drupal', obsoleteVersions: ['7.', '6.'] },
  },
  {
    matcher: (html) => html.includes('X-Wix-Published-Version') || html.includes('wix.com'),
    info: { name: 'Wix' },
  },
  {
    matcher: (html) => html.includes('squarespace') || html.includes('Squarespace'),
    info: { name: 'Squarespace' },
  },
  {
    matcher: (html) => html.includes('shopify') || html.includes('Shopify.theme'),
    info: { name: 'Shopify' },
  },
  {
    matcher: (html) => html.includes('__NEXT_DATA__'),
    info: { name: 'Next.js' },
  },
  {
    matcher: (html) => html.includes('ng-version') || html.includes('ng-app'),
    info: { name: 'Angular' },
  },
  {
    matcher: (html) => html.includes('data-reactroot') || html.includes('__reactFiber'),
    info: { name: 'React' },
  },
  {
    matcher: (html) => html.includes('data-v-app') || html.includes('__vue__'),
    info: { name: 'Vue.js' },
  },
]

const FRAMEWORK_FINGERPRINTS: Array<{ name: string; matcher: (html: string, headers: Record<string, string>) => boolean }> = [
  { name: 'jQuery', matcher: (html) => html.includes('jquery') },
  { name: 'Bootstrap', matcher: (html) => html.includes('bootstrap.min.css') || html.includes('bootstrap.min.js') },
  { name: 'Tailwind CSS', matcher: (html) => html.includes('tailwind') },
  { name: 'Font Awesome', matcher: (html) => html.includes('font-awesome') || html.includes('fontawesome') },
]

/**
 * Patterns for detecting key page links in the homepage HTML.
 * Each entry defines a slug category and matching regexes.
 */
const KEY_PAGE_PATTERNS = [
  {
    category: 'contact',
    patterns: [
      /href=["']([^"']*\/contact[^"']*?)["']/gi,
      /href=["']([^"']*nous-contacter[^"']*?)["']/gi,
      /href=["']([^"']*contactez[^"']*?)["']/gi,
    ],
  },
  {
    category: 'mentions-legales',
    patterns: [
      /href=["']([^"']*mentions[^"']*?l.gales[^"']*?)["']/gi,
      /href=["']([^"']*mentions-legales[^"']*?)["']/gi,
      /href=["']([^"']*legal[^"']*?)["']/gi,
    ],
  },
  {
    category: 'privacy',
    patterns: [
      /href=["']([^"']*confidentialit[^"']*?)["']/gi,
      /href=["']([^"']*privacy[^"']*?)["']/gi,
      /href=["']([^"']*donn.es-personnelles[^"']*?)["']/gi,
    ],
  },
  {
    category: 'services',
    patterns: [
      /href=["']([^"']*\/services?[^"']*?)["']/gi,
      /href=["']([^"']*\/prestations?[^"']*?)["']/gi,
      /href=["']([^"']*\/offres?[^"']*?)["']/gi,
    ],
  },
]

const MAX_EXTRA_PAGES = 4  // max pages en plus de la homepage

/**
 * Extract unique internal links matching key page patterns from homepage HTML.
 * Returns resolved absolute URLs, one per category max.
 */
function extractKeyPageUrls(html: string, baseUrl: string): Array<{ category: string; url: string }> {
  const base = new URL(baseUrl)
  const seen = new Set<string>()
  const result: Array<{ category: string; url: string }> = []

  for (const { category, patterns } of KEY_PAGE_PATTERNS) {
    for (const pattern of patterns) {
      pattern.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = pattern.exec(html)) !== null) {
        const href = match[1]
        if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) continue
        try {
          const resolved = new URL(href, base).toString()
          // Only follow internal links on same hostname
          if (new URL(resolved).hostname !== base.hostname) continue
          if (seen.has(resolved)) continue
          seen.add(resolved)
          result.push({ category, url: resolved })
          break // one URL per category is enough
        } catch {
          // invalid URL, skip
        }
      }
      if (result.find(r => r.category === category)) break
    }
  }

  return result.slice(0, MAX_EXTRA_PAGES)
}

function detectStack(html: string, headers: Record<string, string>): StackDetection {
  const raw: Record<string, string> = {}

  // Server detection
  const server = headers['server']
  const poweredBy = headers['x-powered-by']
  if (server) raw['server'] = server
  if (poweredBy) raw['x-powered-by'] = poweredBy

  // CMS detection
  let cms: string | undefined
  let cmsVersion: string | undefined
  let isObsolete = false

  for (const fp of CMS_FINGERPRINTS) {
    if (fp.matcher(html, headers)) {
      cms = fp.info.name
      if (fp.info.version) {
        cmsVersion = fp.info.version(html, headers)
      }
      if (cmsVersion && fp.info.obsoleteVersions) {
        isObsolete = fp.info.obsoleteVersions.some(v => cmsVersion!.startsWith(v))
      }
      break
    }
  }

  // Framework detection
  const frameworks = FRAMEWORK_FINGERPRINTS
    .filter(fp => fp.matcher(html, headers))
    .map(fp => fp.name)

  // CDN detection
  let cdn: string | undefined
  if (headers['cf-ray']) cdn = 'Cloudflare'
  else if (headers['x-amz-cf-id']) cdn = 'AWS CloudFront'
  else if (headers['x-cache'] || headers['via']?.includes('nginx')) cdn = 'Nginx Cache'

  return { cms, cmsVersion, isObsolete: isObsolete || undefined, frameworks, server: server || poweredBy, cdn, raw }
}

async function crawlSinglePage(
  page: Page,
  url: string,
  options: { waitUntil?: 'load' | 'domcontentloaded'; timeout?: number } = {},
): Promise<{ pageInfo: PageInfo; html: string; headers: Record<string, string> }> {
  const { waitUntil = 'load', timeout = 20_000 } = options
  let httpHeaders: Record<string, string> = {}

  const onResponse = (response: any) => {
    if (response.request().resourceType() === 'document') {
      const u = response.url()
      if (u === url || u.startsWith(url.split('?')[0])) {
        httpHeaders = { ...response.headers() }
      }
    }
  }
  page.on('response', onResponse)

  const startMs = Date.now()
  const response = await page.goto(url, { waitUntil, timeout })
  const loadTimeMs = Date.now() - startMs

  const statusCode = response?.status() ?? 0
  const title = await page.title()
  const html = await page.content()

  const screenshotBuf = await page.screenshot({ type: 'jpeg', quality: 70, fullPage: false })
  const screenshotBase64 = screenshotBuf.toString('base64')

  page.off('response', onResponse)

  return {
    pageInfo: {
      url,
      title,
      statusCode,
      contentType: httpHeaders['content-type'] || 'text/html',
      loadTimeMs,
      screenshotBase64,
    },
    html,
    headers: httpHeaders,
  }
}

export async function runCrawlJob(url: string): Promise<CrawlResult> {
  const executablePath = process.env.PLAYWRIGHT_BROWSERS_PATH
    ? `${process.env.PLAYWRIGHT_BROWSERS_PATH}/chromium`
    : undefined

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  })

  const pages: PageInfo[] = []
  let rawHtml = ''
  let screenshotBase64: string | undefined
  let httpHeaders: Record<string, string> = {}
  // HTML de toutes les pages combinées — utilisé par les jobs pour détecter mentions légales, RGPD, etc.
  let combinedHtml = ''

  try {
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (compatible; RefonteLab/1.0; +https://refontelab.io)',
      viewport: { width: 1440, height: 900 },
    })

    // --- 1. Homepage ---
    const homePage = await context.newPage()
    const homeResult = await crawlSinglePage(homePage, url)
    await homePage.close()

    rawHtml = homeResult.html
    httpHeaders = homeResult.headers
    screenshotBase64 = homeResult.pageInfo.screenshotBase64
    pages.push(homeResult.pageInfo)
    combinedHtml += homeResult.html

    // --- 2. Detect and crawl key pages (budget temps global : 20s max) ---
    const keyPages = extractKeyPageUrls(rawHtml, url)
    const EXTRA_PAGES_BUDGET_MS = 20_000
    const extraDeadline = Date.now() + EXTRA_PAGES_BUDGET_MS

    for (const { category, url: keyUrl } of keyPages) {
      if (Date.now() >= extraDeadline) break  // budget épuisé
      if (keyUrl === url || keyUrl === url + '/') continue
      try {
        const remaining = extraDeadline - Date.now()
        const keyPage = await context.newPage()
        // Pages secondaires : domcontentloaded suffit (HTML brut) + timeout du budget restant
        const result = await crawlSinglePage(keyPage, keyUrl, {
          waitUntil: 'domcontentloaded',
          timeout: Math.min(10_000, remaining),
        })
        await keyPage.close()

        if (result.pageInfo.statusCode < 400) {
          // Store category on the pageInfo for reporting
          pages.push({ ...result.pageInfo, category } as PageInfo & { category: string })
          combinedHtml += '\n' + result.html
        }
      } catch {
        // Page failed to load — skip silently, don't block other pages
      }
    }

    await context.close()
  } finally {
    await browser.close()
  }

  const stack = detectStack(rawHtml, httpHeaders)

  return {
    auditId: '', // filled by orchestrator
    homepageUrl: url,
    pages,
    stack,
    httpHeaders,
    rawHtml,         // homepage only — pour screenshot et stack detection
    combinedHtml,    // toutes pages fusionnées — pour les checks cross-pages (RGPD, mentions légales…)
    screenshotBase64,
  }
}
