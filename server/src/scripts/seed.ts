import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import {
  Category,
  MediaAsset,
  Product,
  SiteSettings,
  User
} from '../models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogImagesDir = path.resolve(__dirname, '../../../client/public/images/catalog');

interface SeedAssetDef {
  key: string;
  filename: string;
  altText: string;
}

const seedAssets: SeedAssetDef[] = [
  {
    key: 'erp',
    filename: 'erp-suite.jpg',
    altText: 'Synexus Core ERP displayed on an aluminum laptop on a warm stone desk'
  },
  {
    key: 'cloud',
    filename: 'edge-cloud-node.jpg',
    altText: 'Synexus Edge Node brushed graphite cloud server appliance'
  },
  {
    key: 'pos',
    filename: 'pos-terminal.jpg',
    altText: 'Synexus Retail POS matte charcoal aluminum touchscreen terminal'
  },
  {
    key: 'analytics',
    filename: 'analytics-suite.jpg',
    altText: 'Synexus Pulse Analytics dashboard displayed on a studio monitor'
  },
  {
    key: 'field',
    filename: 'field-ops-tablet.jpg',
    altText: 'Synexus FieldOps tablet workstation showing scheduling interface'
  }
];

async function runSeed() {
  await connectDatabase();

  const existingOwner = await User.findOne({ role: 'OWNER' }).lean();
  const actorId = existingOwner?._id ?? null;

  // 1. Seed local editorial product images
  const assetByKey = new Map<string, string>();
  for (const def of seedAssets) {
    const filePath = path.join(catalogImagesDir, def.filename);
    const bytes = fs.existsSync(filePath) ? fs.statSync(filePath).size : 102400;
    const publicId = `local_seed/${def.filename.replace(/\.[^.]+$/, '')}`;
    const doc = await MediaAsset.findOneAndUpdate(
      { publicId },
      {
        $setOnInsert: {
          provider: 'local_seed',
          publicId,
          secureUrl: `/images/catalog/${def.filename}`,
          format: 'jpeg',
          bytes: Math.min(bytes, 5 * 1024 * 1024),
          width: 1200,
          height: 900,
          originalFilename: def.filename,
          defaultAltText: def.altText,
          status: 'READY',
          uploadedBy: actorId
        }
      },
      { upsert: true, new: true }
    );
    assetByKey.set(def.key, String(doc._id));
  }

  // 2. Seed flat categories
  const categoryDefs = [
    {
      name: 'Enterprise Software',
      slug: 'enterprise-software',
      description: 'Core operational systems for finance, procurement, inventory visibility, and cross-team workflows.',
      imageKey: 'erp',
      displayOrder: 1
    },
    {
      name: 'Cloud & Edge Infrastructure',
      slug: 'cloud-edge-infrastructure',
      description: 'On-premise and hybrid compute nodes built for resilient deployment and low-latency operations.',
      imageKey: 'cloud',
      displayOrder: 2
    },
    {
      name: 'Retail & Point of Sale',
      slug: 'retail-point-of-sale',
      description: 'Integrated countertop terminals and back-office management modules for modern retail stores.',
      imageKey: 'pos',
      displayOrder: 3
    },
    {
      name: 'Data & Analytics',
      slug: 'data-analytics',
      description: 'Reporting pipelines, operational dashboards, and structured business intelligence platforms.',
      imageKey: 'analytics',
      displayOrder: 4
    },
    {
      name: 'Field Operations',
      slug: 'field-operations',
      description: 'Mobile scheduling, dispatch, and inspection tools designed for distributed service teams.',
      imageKey: 'field',
      displayOrder: 5
    }
  ];

  const categoryBySlug = new Map<string, string>();
  for (const cat of categoryDefs) {
    const doc = await Category.findOneAndUpdate(
      { slug: cat.slug },
      {
        $setOnInsert: {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          imageId: assetByKey.get(cat.imageKey) ?? null,
          displayOrder: cat.displayOrder,
          isActive: true
        }
      },
      { upsert: true, new: true }
    );
    categoryBySlug.set(cat.slug, String(doc._id));
  }

  // 3. Seed realistic Synexus Softwares products across price modes & availability states
  const productDefs = [
    {
      title: 'Synexus Core ERP',
      slug: 'synexus-core-erp',
      sku: 'SYN-ERP-100',
      categorySlug: 'enterprise-software',
      brand: 'Synexus Softwares',
      description:
        'A modular enterprise resource planning platform covering procurement, vendor management, multi-branch accounting ledgers, and role-based approval workflows.\n\nDesigned for mid-sized organizations seeking clean audit trails, predictable deployment costs, and straightforward integration with existing databases.',
      specifications: [
        { key: 'Deployment', value: 'Self-hosted Linux or Managed Cloud', searchable: true },
        { key: 'Database Support', value: 'PostgreSQL 15+ / MongoDB 7+', searchable: true },
        { key: 'Authentication', value: 'SSO (SAML 2.0 / OIDC) & TOTP MFA', searchable: true },
        { key: 'Licensing', value: 'Annual or perpetual site license', searchable: true }
      ],
      priceMode: 'ON_REQUEST' as const,
      priceAmountMinor: null,
      currency: 'PKR',
      availability: 'AVAILABLE' as const,
      images: [
        { key: 'erp', altText: 'Synexus Core ERP workspace running on a laptop', isCover: true },
        { key: 'analytics', altText: 'Executive reporting module paired with Synexus Core ERP', isCover: false }
      ],
      isFeatured: true,
      status: 'PUBLISHED' as const
    },
    {
      title: 'Synexus Edge Node X1',
      slug: 'synexus-edge-node-x1',
      sku: 'SYN-EDG-201',
      categorySlug: 'cloud-edge-infrastructure',
      brand: 'Synexus Hardware',
      description:
        'Compact fanless edge compute appliance engineered for branch offices, warehouses, and retail locations requiring local processing during intermittent internet connectivity.\n\nShips pre-configured with encrypted local storage, remote telemetry hooks, and automatic container sync.',
      specifications: [
        { key: 'Chassis', value: 'Brushed anodized aluminum, fanless', searchable: true },
        { key: 'Connectivity', value: 'Dual 2.5GbE LAN, Wi-Fi 6 optional', searchable: true },
        { key: 'Storage', value: '1 TB NVMe SSD (RAID-1 option)', searchable: true },
        { key: 'Power Draw', value: '18W typical / 35W peak', searchable: true }
      ],
      priceMode: 'FIXED' as const,
      priceAmountMinor: 14500000, // PKR 145,000
      currency: 'PKR',
      availability: 'AVAILABLE' as const,
      images: [
        { key: 'cloud', altText: 'Synexus Edge Node X1 brushed graphite server enclosure', isCover: true }
      ],
      isFeatured: true,
      status: 'PUBLISHED' as const
    },
    {
      title: 'Synexus Retail POS Terminal',
      slug: 'synexus-retail-pos-terminal',
      sku: 'SYN-POS-310',
      categorySlug: 'retail-point-of-sale',
      brand: 'Synexus Hardware',
      description:
        'Industrial touchscreen point-of-sale station combining offline-capable billing software with a rigid aluminum countertop stand.\n\nSupports barcode scanners, thermal receipt printers, multi-counter synchronization, and daily settlement reporting without relying on unstable broadband links.',
      specifications: [
        { key: 'Display', value: '15.6" anti-glare capacitive touchscreen', searchable: true },
        { key: 'Offline Mode', value: 'Full local queue with automatic sync', searchable: true },
        { key: 'Peripherals', value: 'USB-C, Serial RJ12, Ethernet', searchable: true },
        { key: 'Enclosure', value: 'Matte charcoal aluminum', searchable: true }
      ],
      priceMode: 'FIXED' as const,
      priceAmountMinor: 9200000, // PKR 92,000
      currency: 'PKR',
      availability: 'AVAILABLE' as const,
      images: [
        { key: 'pos', altText: 'Synexus Retail POS Terminal on an oak and stone counter', isCover: true }
      ],
      isFeatured: true,
      status: 'PUBLISHED' as const
    },
    {
      title: 'Synexus Pulse Analytics',
      slug: 'synexus-pulse-analytics',
      sku: 'SYN-ANL-405',
      categorySlug: 'data-analytics',
      brand: 'Synexus Softwares',
      description:
        'Operational reporting suite that consolidates database snapshots, spreadsheet imports, and REST API streams into role-scoped dashboards.\n\nBuilt for operations leads who need scheduled CSV/PDF summaries and reliable KPI definitions without complex warehouse overhead.',
      specifications: [
        { key: 'Connectors', value: 'PostgreSQL, MySQL, MongoDB, REST, CSV', searchable: true },
        { key: 'Exports', value: 'Scheduled PDF, CSV, and JSON', searchable: true },
        { key: 'Access Control', value: 'Workspace and row-level permissions', searchable: true },
        { key: 'Deployment', value: 'Docker container or managed instance', searchable: true }
      ],
      priceMode: 'FIXED' as const,
      priceAmountMinor: 6500000, // PKR 65,000
      currency: 'PKR',
      availability: 'AVAILABLE' as const,
      images: [
        { key: 'analytics', altText: 'Synexus Pulse Analytics dashboard on external monitor', isCover: true },
        { key: 'erp', altText: 'Cross-module reporting workflow view', isCover: false }
      ],
      isFeatured: true,
      status: 'PUBLISHED' as const
    },
    {
      title: 'Synexus FieldOps Dispatch',
      slug: 'synexus-fieldops-dispatch',
      sku: 'SYN-FLD-512',
      categorySlug: 'field-operations',
      brand: 'Synexus Softwares',
      description:
        'Scheduling and field technician coordination platform for installation crews, maintenance contractors, and delivery inspection teams.\n\nIncludes digital job checklists, timestamped photo notes, route grouping, and supervisor timeline views.',
      specifications: [
        { key: 'Client Apps', value: 'Responsive Web & Tablet-first UI', searchable: true },
        { key: 'Offline Capture', value: 'Local draft checklists & sync', searchable: true },
        { key: 'Notifications', value: 'Email and configurable webhook triggers', searchable: true },
        { key: 'Team Size', value: 'Supports 5 to 500+ field staff', searchable: true }
      ],
      priceMode: 'HIDDEN' as const,
      priceAmountMinor: null,
      currency: 'PKR',
      availability: 'ON_REQUEST' as const,
      images: [
        { key: 'field', altText: 'Synexus FieldOps tablet mounted on aluminum stand', isCover: true }
      ],
      isFeatured: true,
      status: 'PUBLISHED' as const
    },
    {
      title: 'Synexus Ledger Sync Connector',
      slug: 'synexus-ledger-sync-connector',
      sku: 'SYN-ENT-118',
      categorySlug: 'enterprise-software',
      brand: 'Synexus Softwares',
      description:
        'Background integration daemon that reconciles invoice exports, tax classifications, and chart-of-accounts mappings between point-of-sale branches and headquarters accounting software.',
      specifications: [
        { key: 'Protocol', value: 'REST JSON & SFTP batch mode', searchable: true },
        { key: 'Retry Strategy', value: 'Dead-letter queue with exponential backoff', searchable: true },
        { key: 'Audit Trail', value: 'Immutable transaction checksum logs', searchable: true }
      ],
      priceMode: 'ON_REQUEST' as const,
      priceAmountMinor: null,
      currency: 'PKR',
      availability: 'AVAILABLE' as const,
      images: [
        { key: 'erp', altText: 'Synexus Ledger Sync running alongside enterprise modules', isCover: true }
      ],
      isFeatured: false,
      status: 'PUBLISHED' as const
    },
    {
      title: 'Synexus Vault Gateway (Draft)',
      slug: 'synexus-vault-gateway-draft',
      sku: 'SYN-CLD-900',
      categorySlug: 'cloud-edge-infrastructure',
      brand: 'Synexus Softwares',
      description:
        'Internal draft specification for an upcoming mutual-TLS reverse proxy and certificate rotation utility.',
      specifications: [
        { key: 'Status', value: 'Internal beta preparation', searchable: false }
      ],
      priceMode: 'HIDDEN' as const,
      priceAmountMinor: null,
      currency: 'PKR',
      availability: 'UNAVAILABLE' as const,
      images: [
        { key: 'cloud', altText: 'Synexus Vault Gateway hardware reference', isCover: true }
      ],
      isFeatured: false,
      status: 'DRAFT' as const
    }
  ];

  const featuredIds: string[] = [];
  for (const p of productDefs) {
    const existing = await Product.findOne({ slug: p.slug }).lean();
    if (existing) {
      if (p.isFeatured && p.status === 'PUBLISHED') featuredIds.push(String(existing._id));
      continue;
    }
    const catId = categoryBySlug.get(p.categorySlug);
    if (!catId) continue;

    const images = p.images
      .map((img, idx) => {
        const assetId = assetByKey.get(img.key);
        if (!assetId) return null;
        return { assetId, altText: img.altText, order: idx, isCover: img.isCover };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const created = await Product.create({
      title: p.title,
      slug: p.slug,
      sku: p.sku,
      categoryId: catId,
      brand: p.brand,
      description: p.description,
      specifications: p.specifications,
      priceMode: p.priceMode,
      priceAmountMinor: p.priceAmountMinor,
      currency: p.currency,
      availability: p.availability,
      images,
      isFeatured: p.isFeatured,
      status: p.status,
      publishedAt: p.status === 'PUBLISHED' ? new Date() : null,
      version: 1,
      createdBy: actorId,
      updatedBy: actorId
    });
    if (p.isFeatured && p.status === 'PUBLISHED') {
      featuredIds.push(String(created._id));
    }
  }

  // 4. Ensure default site settings exist
  await SiteSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        businessName: 'Synexus Softwares',
        tagline: 'Reliable software systems built for modern teams.',
        companyDescription:
          'Synexus Softwares builds practical digital systems, cloud appliances, and operational platforms tailored for growing organizations. Browse specifications and reach out directly for licensing or consultation.',
        publicEmail: 'inquiries@synexussoftwares.com',
        phone: '+92 300 0000000',
        whatsappNumber: '+923000000000',
        businessHours: 'Mon – Fri, 9:00 AM – 6:00 PM PKT',
        address: 'Lahore, Pakistan',
        homepageHeadline: 'Structured software products for teams that value reliability.',
        homepageSubheadline:
          'Explore our catalog of enterprise software, edge cloud infrastructure, retail terminals, and analytics tools. Connect directly with our team for pricing, specs, and deployment guidance.',
        homepageBannerAssetId: assetByKey.get('erp') ?? null,
        featuredProductIds: featuredIds.slice(0, 6),
        defaultCurrency: 'PKR',
        seoDefaultTitle: 'Synexus Softwares — Product Catalog',
        seoTitleTemplate: '%s | Synexus Softwares',
        seoDefaultDescription:
          'Explore software products, edge infrastructure, retail terminals, and analytics platforms from Synexus Softwares.'
      }
    },
    { upsert: true, new: true }
  );

  console.log('Seed complete: media assets, categories, sample products, and default site settings created.');
  console.log('Note: Sample contact values in SiteSettings can be updated anytime via /admin/settings.');
  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
