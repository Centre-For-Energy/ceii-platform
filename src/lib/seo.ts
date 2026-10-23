/**
 * Structured data. Every page emits one JSON-LD @graph that links the
 * Organization, the WebSite, the WebPage and its BreadcrumbList by @id,
 * plus page-specific nodes (NewsArticle, Dataset, Person, Article …).
 */
import { ORG, LEADERSHIP } from './site'
import { PRESS } from './press'

export const SITE = `https://${ORG.domain}`
export const ids = {
  org: `${SITE}/#organization`,
  site: `${SITE}/#website`,
  chairman: `${SITE}/about#${LEADERSHIP[0]!.id}`,
}

export interface Crumb { name: string; href: string }

export function organization() {
  return {
    '@type': ['Organization', 'ResearchOrganization'],
    '@id': ids.org,
    name: ORG.name,
    legalName: ORG.name,
    alternateName: [ORG.short, 'Centre for Energy', 'Centre for Energy (CEII)', 'CEII Centre for Energy', 'CEII Global Energy Hub'],
    identifier: [{ '@type': 'PropertyValue', propertyID: 'Wikidata', value: ORG.wikidata.split('/').pop() }],
    url: SITE,
    logo: { '@type': 'ImageObject', url: `${SITE}/brand/ceii-seal-512.png`, width: 512, height: 512 },
    image: `${SITE}/brand/ceii-seal-512.png`,
    email: ORG.email,
    telephone: ORG.phone,
    foundingDate: String(ORG.founded),
    slogan: ORG.mission,
    description:
      'CEII is a multi-disciplinary hub for energy knowledge, investment and innovation, working with experts, governments and industry across Africa and the world. At CEII, we are focused on accelerating energy sustainability, innovation, and investment to champion global development.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: ORG.offices[0]!.street,
      addressLocality: ORG.offices[0]!.locality,
      addressRegion: ORG.offices[0]!.region,
      postalCode: ORG.offices[0]!.postal,
      addressCountry: 'NG',
    },
    geo: { '@type': 'GeoCoordinates', latitude: ORG.geo.lat, longitude: ORG.geo.lng },
    hasMap: ORG.maps,
    location: ORG.offices.map((o) => ({ '@type': 'Place', name: `CEII ${o.city}`, address: { '@type': 'PostalAddress', streetAddress: o.street, addressLocality: o.locality, addressRegion: o.region, ...(o.postal ? { postalCode: o.postal } : {}), addressCountry: 'NG' } })),
    areaServed: [{ '@type': 'Place', name: 'Africa' }, { '@type': 'Place', name: 'Worldwide' }],
    knowsAbout: ['Energy investment', 'Energy transition', 'Global energy markets', 'Power sector', 'African energy sector', 'Oil and gas', 'Renewable energy', 'Decarbonisation', 'Sovereign investment funds', 'Energy policy'],
    founder: { '@id': ids.chairman },
    employee: LEADERSHIP.map((p) => ({ '@id': `${SITE}/about#${p.id}` })),
    sameAs: [ORG.wikidata, ORG.maps, ...(ORG.xActive ? [ORG.x] : []), ORG.linkedin, ORG.instagram, ORG.github],
    // Independent coverage of the organisation (see /about/media).
    /** CreativeWork, not NewsArticle: these are other outlets' stories, and Google validates any NewsArticle as an article rich result (image and author required). */
    subjectOf: PRESS.map((p) => ({ '@type': 'CreativeWork', name: p.headline, url: p.url, datePublished: p.date, publisher: { '@type': 'Organization', name: p.outlet } })),
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', email: ORG.email, telephone: ORG.phone, areaServed: ['NG', 'Worldwide'], availableLanguage: ['English'] }],
  }
}

export function website() {
  return {
    '@type': 'WebSite',
    '@id': ids.site,
    url: `${SITE}/`,
    // Google's site name: the short name people search for, with the full and informal names as alternates.
    name: ORG.short,
    alternateName: [ORG.name, 'Centre for Energy', 'Centre for Energy Investment and Innovation (CEII)', ORG.domain],
    inLanguage: ['en', 'fr', 'de', 'ar'],
    publisher: { '@id': ids.org },
  }
}

export function person(p: (typeof LEADERSHIP)[number]) {
  return {
    '@type': 'Person',
    '@id': `${SITE}/about#${p.id}`,
    name: p.name,
    jobTitle: p.role,
    image: `${SITE}${p.photo}-pp-640.jpg`,
    worksFor: { '@id': ids.org },
    ...(p.about.length ? { description: p.about.join(' ') } : p.bio ? { description: p.bio } : {}),
    ...(p.id === 'grema-sulaiman' ? { alternateName: 'Grema Sulaiman Ahmad', sameAs: ['https://www.wikidata.org/wiki/Q141728375'], knowsAbout: ['Energy investment', 'Just energy transition', 'Blended finance', 'Energy policy'] } : {}),
  }
}

export function breadcrumbs(crumbs: Crumb[]) {
  const all = [{ name: 'Home', href: '/' }, ...crumbs]
  return {
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: new URL(c.href, SITE).href })),
  }
}

export function graph(nodes: object[]) {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c')
}
