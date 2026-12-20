import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '../lib/api';
import type { PublicCategoryDTO, PublicSiteDTO } from '../types/api';

interface SiteContextValue {
  site: PublicSiteDTO | null;
  categories: PublicCategoryDTO[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const DEFAULT_SITE: PublicSiteDTO = {
  businessName: 'Synexus Softwares',
  tagline: 'Reliable software systems built for modern teams.',
  logo: null,
  companyDescription:
    'Synexus Softwares designs and delivers focused software products, operational platforms, and developer infrastructure.',
  address: '',
  phone: '',
  publicEmail: '',
  whatsappNumber: '',
  businessHours: '',
  socialLinks: { linkedin: '', github: '', x: '', facebook: '', instagram: '', youtube: '' },
  homepageHeadline: 'Structured software products for teams that value reliability.',
  homepageSubheadline:
    'Browse our catalog of enterprise applications, cloud utilities, and technical platforms.',
  homepageBanner: null,
  featuredProducts: [],
  aboutTitle: 'About Synexus Softwares',
  aboutContent: '',
  contactIntro: '',
  defaultCurrency: 'PKR',
  seo: {
    defaultTitle: 'Synexus Softwares — Product Catalog',
    titleTemplate: '%s | Synexus Softwares',
    defaultDescription: 'Explore software products and digital platforms from Synexus Softwares.',
    siteUrl: '',
    ogImage: null
  }
};

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const [site, setSite] = useState<PublicSiteDTO | null>(null);
  const [categories, setCategories] = useState<PublicCategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [siteRes, catRes] = await Promise.all([
        apiRequest<{ success: true; data: PublicSiteDTO }>('/site'),
        apiRequest<{ success: true; data: PublicCategoryDTO[] }>('/categories')
      ]);
      setSite(siteRes.data);
      setCategories(catRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load site configuration.');
      setSite((prev) => prev ?? DEFAULT_SITE);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SiteContext.Provider value={{ site: site ?? DEFAULT_SITE, categories, loading, error, refresh }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used within SiteProvider');
  return ctx;
}
