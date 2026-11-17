/**
 * CRAWL job — fetches the homepage + up to 5 key pages with Playwright,
 * detects the tech stack from HTTP headers and HTML patterns, and stores
 * the result so downstream jobs can read it without re-fetching.
 */
import { chromium } from 'playwright'
import type { CrawlResult, PageInfo, StackDetection } from '@refontelab/types'

const KEY_PATHS = ['/', '/contact', '/about', '/nous-contacter', '/services']
const MAX_PAGES = 5
const TIMEOUT_MS = 15_000

// ── Stack detection helpers ──────────────────────────────────────────────────

function detectStack(headers: Record<string, string>, html: string): StackDetection {
  const h = (k: string) => headers[k.toLowerCase()] ?? ''
  const frameworks: string[] = []

  // CMS detection
  let cms: string | undefined
  let cmsVersion: string | undefined
  let isObsolete: boolean | undefined

  if (html.includes('/wp-content/') || html.includes('wp-json')) {
    cms = 'WordPress'
    const m = html.match(/WordPress\s+([\d.]+)/)
    if (m) {
      cmsVersion = m[1]
      isObsolete = parseInt(cmsVersion.split('.')[0]) < 6
    }
  } else if (html.includes('Drupal') || html.includes('drupal')) {
    cms = 'Drupal'
  } else if (html.includes('Joomla') || html.includes('joomla')) {
    cms = 'Joomla'
  } else if (html.includes('shopify') || h('x-shopid')) {
    cms = 'Shopify'
  } else if (html.includes('wixsite.com') || html.includes('_wix_')) {
    cms = 'Wix'
  } else if (html.includes('squarespace')) {
    cms = 'Squarespace'
  }

  // JS frameworks
  if (html.includes('__NEXT_DATA__')) frameworks.push('Next.js')
  if (html.includes('__nuxt') || html.includes('__NUXT_')) frameworks.push('Nuxt.js')
  if (html.includes('ng-version') || html.includes('ng-app')) frameworks.push('Angular')
  if (html.includes('data-reactroot') || html.includes('__reactFiber')) frameworks.push('React')
  if (html.includes('vue-app') || html.includes('data-v-')) frameworks.push('Vue.js')

  // Server / CDN
  const server = h('server') || undefined
  const cdn = h('x-served-by') || h('x-cache') || h('cf-cache-status') ? 'Cloudflare' :
    h('x-amz-cf-id') ? 'CloudFront' :
    h('x-fastly-request-id') ? 'Fastly' : undefined

  return {
    cms,
    cmsVersion,
    isObsolete,
    frameworks,
    server,
    cdn,
    raw: headers,
  }
}

// ── Main crawl function ──────────────────────────────────────────────────────

export async function runCrawl(auditId: string, targetUrl: string): Promise<CrawlResult> {
  const baseUrl = new URL(targetUrl)
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] })

  const pages: PageInfo[] = []
  let rawHtml = ''
  let screenshotBase64: string | undefined
  let httpHeaders: Record<string, string> = {}
  const combinedHtmlParts: string[] = []

  try {
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (compatible; PropulseBot/1.0; +https://propulse.io)',
      viewport: { width: 1280, height: 800 },
    })

    for (const path of KEY_PATHS.slice(0, MAX_PAGES)) {
      const url = new URL(path, baseUrl.origin).href
      const page = await context.newPage()

      try {
        const startMs = Date.now()
        const response = await page.goto(url, {
          waitUntil: 'networkidle',
          timeout: TIMEOUT_MS,
        })

        const loadTimeMs = Date.now() - startMs
        const statusCode = response?.status() ?? 0
        const contentType = response?.headers()['content-type'] ?? ''

        if (path === '/') {
          httpHeaders = Object.fromEntries(
            Object.entries(response?.headers() ?? {}).map(([k, v]) => [k, String(v)])
          ) as Record<string, string>
          rawHtml = await page.content()
          screenshotBase64 = (await page.screenshot({ fullPage: true })).toString('base64')
        }

        const html = await page.content()
        combinedHtmlParts.push(html)

        const title = await page.title()
        pages.push({ url, title, statusCode, contentType, loadTimeMs })
      } catch {
        // skip unreachable sub-pages
      } finally {
        await page.close()
      }
    }

    await context.close()
  } finally {
    await browser.close()
  }

  const stack = detectStack(httpHeaders, rawHtml)

  return {
    auditId,
    homepageUrl: baseUrl.origin,
    pages,
    stack,
    httpHeaders,
    rawHtml,
    combinedHtml: combinedHtmlParts.join('\n'),
    screenshotBase64,
  }
}
