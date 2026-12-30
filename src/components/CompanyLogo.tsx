import React from 'react';

export interface CompanyLogoMeta {
  key: string;
  label: string;
  abbr: string;
  bg: string;
  fg: string;
  glyph?:
    | 'meta'
    | 'google'
    | 'openai'
    | 'amazon'
    | 'microsoft'
    | 'apple'
    | 'netflix'
    | 'snowflake'
    | 'databricks'
    | 'uber'
    | 'airbnb'
    | 'stripe'
    | 'x'
    | 'github'
    | 'gitlab'
    | 'slack'
    | 'spotify'
    | 'cloudflare'
    | 'vercel'
    | 'datadog'
    | 'target'
    | 'mastercard'
    | 'visa'
    | 'nike'
    | 'tesla'
    | 'ibm'
    | 'paypal';
}

const RAW_COMPANY_ENTRIES: [string, string, string, string, CompanyLogoMeta['glyph']?][] = [
  ['Meta', 'M', '#0668E1', '#FFFFFF', 'meta'],
  ['Google', 'G', '#FFFFFF', '#4285F4', 'google'],
  ['OpenAI', 'AI', '#101414', '#FFFFFF', 'openai'],
  ['Zomato', 'Z', '#E23744', '#FFFFFF'],
  ['Amazon', 'a', '#131921', '#FF9900', 'amazon'],
  ['AWS', 'aw', '#232F3E', '#FF9900', 'amazon'],
  ['Jio', 'J', '#0A2885', '#FFFFFF'],
  ['Microsoft', 'MS', '#1F2937', '#FFFFFF', 'microsoft'],
  ['Slack', 'Sl', '#4A154B', '#FFFFFF', 'slack'],
  ['Square', 'Sq', '#111827', '#FFFFFF'],
  ['Snapchat', 'Sc', '#FFFC00', '#111111'],
  ['Uber', 'U', '#09090B', '#FFFFFF', 'uber'],
  ['Alibaba', 'Al', '#FF6A00', '#FFFFFF'],
  ['Apple', 'Ap', '#18181B', '#FFFFFF', 'apple'],
  ['PayPal', 'P', '#003087', '#FFFFFF', 'paypal'],
  ['Hulu', 'hu', '#1CE783', '#0B1310'],
  ['Snowflake', 'SF', '#29B5E8', '#FFFFFF', 'snowflake'],
  ['AMD', 'AM', '#18181B', '#EF4444'],
  ['Lyft', 'ly', '#FF00BF', '#FFFFFF'],
  ['Salesforce', 'SF', '#00A1E0', '#FFFFFF'],
  ['Twilio', 'Tw', '#F22F46', '#FFFFFF'],
  ['Atlassian', 'At', '#0052CC', '#FFFFFF'],
  ['JPMorgan', 'JP', '#111827', '#F5F5F4'],
  ['WellsFargo', 'WF', '#D71E28', '#FFCD41'],
  ['IBM', 'IB', '#0F62FE', '#FFFFFF', 'ibm'],
  ['Databricks', 'DB', '#FF3621', '#FFFFFF', 'databricks'],
  ['Cloudflare', 'CF', '#F38020', '#FFFFFF', 'cloudflare'],
  ['GitHub', 'GH', '#18181B', '#FFFFFF', 'github'],
  ['VMware', 'VM', '#607078', '#FFFFFF'],
  ['Bloomberg', 'BB', '#111111', '#4F46E5'],
  ['Coinbase', 'C', '#0052FF', '#FFFFFF'],
  ['Cisco', 'Ci', '#049FD9', '#FFFFFF'],
  ['Netflix', 'N', '#111111', '#E50914', 'netflix'],
  ['DoorDash', 'DD', '#FF3008', '#FFFFFF'],
  ['Airbnb', 'Ab', '#FF5A5F', '#FFFFFF', 'airbnb'],
  ['Stripe', 'S', '#635BFF', '#FFFFFF', 'stripe'],
  ['Instacart', 'Ic', '#0AAD0A', '#FFFFFF'],
  ['Walmart', 'W', '#0071CE', '#FFC220'],
  ['Flipkart', 'Fk', '#2874F0', '#FFE500'],
  ['Razorpay', 'Rz', '#072654', '#3395FF'],
  ['Shopify', 'Sh', '#5E8E3E', '#FFFFFF'],
  ['FedEx', 'FX', '#4D148C', '#FF6600'],
  ['DHL', 'DH', '#FFCC00', '#D40511'],
  ['Verizon', 'V', '#111111', '#CD040B'],
  ['AT&T', 'AT', '#00A8E0', '#FFFFFF'],
  ['Tesla', 'T', '#CC0000', '#FFFFFF', 'tesla'],
  ['Toyota', 'Ty', '#EB0A1E', '#FFFFFF'],
  ['HubSpot', 'HS', '#FF7A59', '#FFFFFF'],
  ['CrowdStrike', 'CS', '#E01F27', '#FFFFFF'],
  ['Splunk', 'Sp', '#111827', '#65A637'],
  ['PG&E', 'PG', '#005696', '#FFFFFF'],
  ['Binance', 'Bn', '#181A20', '#F0B90B'],
  ['Nike', 'Nk', '#111111', '#FFFFFF', 'nike'],
  ['United', 'UA', '#005DAA', '#FFFFFF'],
  ['Delta', 'DL', '#003A70', '#E01933'],
  ['Coursera', 'Co', '#0056D2', '#FFFFFF'],
  ['Khan Academy', 'KA', '#14BF96', '#FFFFFF'],
  ['Workday', 'Wd', '#0875E1', '#F59E0B'],
  ['SAP', 'SA', '#0FAAFF', '#FFFFFF'],
  ['Geico', 'Ge', '#003087', '#FFFFFF'],
  ['Allstate', 'Al', '#0072CE', '#FFFFFF'],
  ['Epic', 'Ep', '#C8102E', '#FFFFFF'],
  ['Cerner', 'Cr', '#0072CE', '#84BD00'],
  ['Zendesk', 'Zd', '#03363D', '#FFFFFF'],
  ['Marriott', 'Mr', '#8E1C28', '#FFFFFF'],
  ['Hilton', 'Hi', '#002F6C', '#FFFFFF'],
  ['AMC', 'AM', '#C8102E', '#FFFFFF'],
  ["McDonald's", 'Mc', '#DA291C', '#FFC72C'],
  ['Chipotle', 'Ch', '#451400', '#FFFFFF'],
  ['Target', 'Tg', '#CC0000', '#FFFFFF', 'target'],
  ['Starbucks', 'Sb', '#00704A', '#FFFFFF'],
  ['LinkedIn', 'in', '#0A66C2', '#FFFFFF'],
  ['Twitter/X', 'X', '#09090B', '#FFFFFF', 'x'],
  ['Booking.com', 'B.', '#003580', '#FFFFFF'],
  ['EA', 'EA', '#111111', '#FF4747'],
  ['Activision', 'Ac', '#111827', '#E5E7EB'],
  ['Redfin', 'Rf', '#A02021', '#FFFFFF'],
  ['Zillow', 'Zi', '#006AFF', '#FFFFFF'],
  ['Swiggy', 'Sw', '#FC8019', '#FFFFFF'],
  ['Siemens', 'Si', '#009999', '#FFFFFF'],
  ['Pinterest', 'Pi', '#E60023', '#FFFFFF'],
  ['Accenture', '>', '#111827', '#A100FF'],
  ['Adobe', 'A', '#FA0F00', '#FFFFFF'],
  ['eBay', 'eB', '#E53238', '#FFFFFF'],
  ['Datadog', 'DD', '#632CA6', '#FFFFFF', 'datadog'],
  ['Wix', 'Wx', '#111111', '#FFFFFF'],
  ['Dropbox', 'Db', '#0061FF', '#FFFFFF'],
  ['Expedia', 'Ex', '#00355F', '#FFCB05'],
  ['Vercel', 'Vc', '#09090B', '#FFFFFF', 'vercel'],
  ['Crypto.Com', 'Cr', '#002D74', '#FFFFFF'],
  ['Zscaler', 'Zs', '#0076CE', '#FFFFFF'],
  ['DeutscheBank', 'DB', '#0018A8', '#FFFFFF'],
  ['BMW', 'BW', '#1C69D4', '#FFFFFF'],
  ['Intel', 'In', '#0071C5', '#FFFFFF'],
  ['Visa', 'V', '#1A1F71', '#FFFFFF', 'visa'],
  ['GoDaddy', 'GD', '#1BDBDB', '#111111'],
  ['Samsung', 'Sm', '#1428A0', '#FFFFFF'],
  ['GitLab', 'GL', '#FC6D26', '#FFFFFF', 'gitlab'],
  ['Mastercard', 'MC', '#111827', '#EB001B', 'mastercard'],
  ['Barclays', 'Ba', '#00AEEF', '#FFFFFF'],
  ['UBS', 'UB', '#E60000', '#FFFFFF'],
  ['Revolut', 'R', '#111827', '#FFFFFF'],
  ['Capital One', 'CO', '#004977', '#D03027'],
  ['Okta', 'Ok', '#007DC1', '#FFFFFF'],
  ['Palantir', 'Pl', '#101010', '#FFFFFF'],
  ['CGI', 'CG', '#E31937', '#FFFFFF'],
  ['Ubisoft', 'Ub', '#1E3A8A', '#FFFFFF'],
  ['Nintendo', 'Ni', '#E60012', '#FFFFFF'],
  ['EY', 'EY', '#2E2E38', '#FFE600'],
  ['Kayak', 'Ky', '#FF690F', '#FFFFFF'],
  ['TCS', 'TC', '#1D4ED8', '#FFFFFF'],
  ['Spotify', 'Sp', '#191414', '#1DB954', 'spotify'],
  // Existing catalog companies
  ['Deloitte', 'D.', '#111111', '#86BC25'],
  ['Goldman Sachs', 'GS', '#7399C6', '#FFFFFF'],
  ['NielsenIQ', 'NQ', '#0F172A', '#38BDF8'],
  ['EPAM', 'EP', '#1E293B', '#39C2D7'],
  ['Robinhood', 'RH', '#00C805', '#111111'],
  ['Reddit', 'Rd', '#FF4500', '#FFFFFF'],
  ['Discord', 'Dc', '#5865F2', '#FFFFFF'],
  ['Notion', 'Nt', '#111111', '#FFFFFF'],
  ['Figma', 'Fg', '#1E1E1E', '#A259FF'],
  ['Confluent', 'Cf', '#173361', '#00BFFF'],
  ['dbt Labs', 'db', '#FF694B', '#FFFFFF'],
  ['Apache', 'Ap', '#D22128', '#FFFFFF'],
  ['General', 'DE', '#334155', '#E2E8F0'],
];

const NORMALIZE_ALIASES: Record<string, string> = {
  twitter: 'twitter/x',
  x: 'twitter/x',
  'twitter / x': 'twitter/x',
  'jp morgan': 'jpmorgan',
  'jp morgan chase': 'jpmorgan',
  'wells fargo': 'wellsfargo',
  'deutsche bank': 'deutschebank',
  'crypto.com': 'crypto.com',
  'capitalone': 'capital one',
  mcdonalds: "mcdonald's",
  'booking': 'booking.com',
  pge: 'pg&e',
  att: 'at&t',
  khan: 'khan academy',
  gs: 'goldman sachs',
  fb: 'meta',
  facebook: 'meta',
};

const COMPANY_MAP: Record<string, CompanyLogoMeta> = {};
export const ALL_COMPANY_LOGOS: CompanyLogoMeta[] = RAW_COMPANY_ENTRIES.map(
  ([label, abbr, bg, fg, glyph]) => {
    const key = label.toLowerCase();
    const meta: CompanyLogoMeta = { key, label, abbr, bg, fg, glyph };
    COMPANY_MAP[key] = meta;
    return meta;
  }
);

function hashColor(name: string): string {
  const palette = ['#2563EB', '#7C3AED', '#DB2777', '#059669', '#D97706', '#0891B2', '#4F46E5', '#DC2626'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return palette[Math.abs(h) % palette.length];
}

export function getCompanyMeta(rawName: string): CompanyLogoMeta {
  const clean = (rawName || 'General').trim();
  const lowered = clean.toLowerCase();
  const mappedKey = NORMALIZE_ALIASES[lowered] ?? lowered;
  if (COMPANY_MAP[mappedKey]) return COMPANY_MAP[mappedKey];
  const abbr = clean
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2) || 'CO';
  return {
    key: lowered,
    label: clean,
    abbr,
    bg: hashColor(clean),
    fg: '#FFFFFF',
  };
}

function renderGlyph(meta: CompanyLogoMeta) {
  switch (meta.glyph) {
    case 'meta':
      return (
        <path
          d="M4.5 14.5c0-3.2 1.8-6 3.7-6 1.5 0 2.6 1.4 3.8 3.5 1.2-2.1 2.3-3.5 3.8-3.5 1.9 0 3.7 2.8 3.7 6 0 1.8-1 2.8-2.2 2.8-1.4 0-2.5-1.3-4.1-4.1l-1.2-2.1-1.2 2.1c-1.6 2.8-2.7 4.1-4.1 4.1-1.2 0-2.2-1-2.2-2.8z"
          fill="none"
          stroke={meta.fg}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      );
    case 'google':
      return (
        <>
          <path d="M12 10.6v3h4.2c-.3 1.8-1.9 3.1-4.2 3.1a4.7 4.7 0 1 1 3-8.3l2.2-2.2A7.7 7.7 0 1 0 12 19.7c4.5 0 7.4-3.1 7.4-7.5 0-.6-.1-1.1-.2-1.6H12z" fill="#4285F4" />
        </>
      );
    case 'openai':
      return (
        <g fill="none" stroke={meta.fg} strokeWidth="1.4">
          <circle cx="12" cy="12" r="5.5" />
          <path d="M12 6.5v11M6.5 12h11M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6" strokeOpacity="0.8" />
        </g>
      );
    case 'amazon':
      return (
        <>
          <text x="12" y="13.2" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" fontFamily="Inter, sans-serif">
            a
          </text>
          <path d="M6.5 16c3.2 2.2 7.8 2.2 11 0" fill="none" stroke="#FF9900" strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'microsoft':
      return (
        <>
          <rect x="6" y="6" width="5.3" height="5.3" fill="#F25022" />
          <rect x="12.7" y="6" width="5.3" height="5.3" fill="#7FBA00" />
          <rect x="6" y="12.7" width="5.3" height="5.3" fill="#00A4EF" />
          <rect x="12.7" y="12.7" width="5.3" height="5.3" fill="#FFB900" />
        </>
      );
    case 'apple':
      return (
        <path
          d="M14.7 12.6c0-1.6 1.3-2.4 1.4-2.5-.8-1.1-2-1.3-2.4-1.3-1-.1-2 .6-2.5.6-.5 0-1.3-.6-2.1-.6-1.1 0-2.1.6-2.7 1.6-1.1 2-.3 5 .8 6.6.5.8 1.2 1.7 2 1.6.8 0 1.1-.5 2.1-.5s1.3.5 2.1.5c.9 0 1.4-.8 2-1.6.6-.9.9-1.8.9-1.8-.1 0-1.6-.6-1.6-2.6zM13 7.6c.4-.5.7-1.2.6-2-.7 0-1.4.4-1.9 1-.4.5-.7 1.2-.6 1.9.7.1 1.5-.4 1.9-.9z"
          fill={meta.fg}
        />
      );
    case 'netflix':
      return (
        <path d="M8 6h2.2l3.6 9.1V6H16v12h-2.2l-3.6-9.1V18H8V6z" fill={meta.fg} />
      );
    case 'snowflake':
      return (
        <g stroke={meta.fg} strokeWidth="1.6" strokeLinecap="round">
          <path d="M12 5v14M5.9 8.5l12.2 7M18.1 8.5l-12.2 7" />
          <circle cx="12" cy="12" r="2" fill={meta.fg} />
        </g>
      );
    case 'databricks':
      return (
        <g fill="none" stroke={meta.fg} strokeWidth="1.7" strokeLinejoin="round">
          <path d="M12 5l6.5 3.6L12 12.2 5.5 8.6 12 5z" />
          <path d="M5.5 12.4L12 16l6.5-3.6" />
          <path d="M5.5 15.6L12 19.2l6.5-3.6" />
        </g>
      );
    case 'uber':
      return (
        <text x="12" y="15.5" textAnchor="middle" fill={meta.fg} fontSize="10.5" fontWeight="700" fontFamily="Inter, sans-serif">
          U
        </text>
      );
    case 'airbnb':
      return (
        <path
          d="M12 6c-1.8 3.2-4.5 7.4-4.5 9.6a3.2 3.2 0 0 0 4.5 2.4 3.2 3.2 0 0 0 4.5-2.4C16.5 13.4 13.8 9.2 12 6z"
          fill="none"
          stroke={meta.fg}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      );
    case 'stripe':
      return (
        <text x="12" y="16" textAnchor="middle" fill={meta.fg} fontSize="12" fontWeight="800" fontFamily="Inter, sans-serif">
          S
        </text>
      );
    case 'x':
      return (
        <path d="M7 6.5l10 11M17 6.5l-10 11" stroke={meta.fg} strokeWidth="2" strokeLinecap="round" />
      );
    case 'github':
      return (
        <path
          d="M12 5.5a6.5 6.5 0 0 0-2 12.7v-2c-1.8.4-2.2-.8-2.2-.8-.3-.8-.8-1-.8-1-.6-.4 0-.4 0-.4.7 0 1 .7 1 .7.6 1 1.6.7 2 .5 0-.4.2-.7.4-.9-1.5-.2-3-.7-3-3.2 0-.7.3-1.3.7-1.8-.1-.2-.3-.8.1-1.7 0 0 .6-.2 1.8.7a6 6 0 0 1 3.3 0c1.2-.9 1.8-.7 1.8-.7.4.9.2 1.5.1 1.7.4.5.7 1.1.7 1.8 0 2.5-1.5 3-3 3.2.2.2.5.6.5 1.2v2.4A6.5 6.5 0 0 0 12 5.5z"
          fill={meta.fg}
        />
      );
    case 'gitlab':
      return (
        <path d="M12 18.2l-6.2-4.6 1.8-6.4L9.7 12h4.6l2.1-4.8 1.8 6.4L12 18.2z" fill={meta.fg} />
      );
    case 'slack':
      return (
        <g strokeWidth="2" strokeLinecap="round">
          <path d="M9.5 6v6" stroke="#36C5F0" />
          <path d="M12 9.5h6" stroke="#2EB67D" />
          <path d="M14.5 18v-6" stroke="#ECB22E" />
          <path d="M12 14.5H6" stroke="#E01E5A" />
        </g>
      );
    case 'spotify':
      return (
        <g fill="none" stroke={meta.fg} strokeWidth="1.7" strokeLinecap="round">
          <path d="M6.8 9.2c3.5-1 7.2-.8 10.4.7" />
          <path d="M7.6 12.2c2.9-.8 6-.6 8.6.6" />
          <path d="M8.5 15c2.3-.5 4.7-.4 6.7.5" />
        </g>
      );
    case 'cloudflare':
      return (
        <path
          d="M7.5 15.5h9a2.5 2.5 0 0 0 .4-4.9A4.2 4.2 0 0 0 9 9.7a3 3 0 0 0-1.5 5.8z"
          fill={meta.fg}
        />
      );
    case 'vercel':
      return <path d="M12 6.5l6.2 10.5H5.8L12 6.5z" fill={meta.fg} />;
    case 'target':
      return (
        <g fill="none" stroke={meta.fg} strokeWidth="1.8">
          <circle cx="12" cy="12" r="5.5" />
          <circle cx="12" cy="12" r="2" fill={meta.fg} />
        </g>
      );
    case 'mastercard':
      return (
        <>
          <circle cx="9.6" cy="12" r="4.3" fill="#EB001B" />
          <circle cx="14.4" cy="12" r="4.3" fill="#F79E1B" fillOpacity="0.88" />
        </>
      );
    case 'tesla':
      return (
        <path d="M6.5 8.5c3.5-1.2 7.5-1.2 11 0l-1.5 1.3c-1.2-.3-2.3-.4-3.1-.4L12 17.5l-.9-8.1c-.8 0-1.9.1-3.1.4L6.5 8.5z" fill={meta.fg} />
      );
    case 'nike':
      return (
        <path d="M6.5 13.5c1.5 2.2 4.2 2.4 11.2-1.8-5.4 1.6-7.9 1.6-8.7.5-.5-.6-.2-1.7.7-2.8-2.2 1.2-3.9 3-3.2 4.1z" fill={meta.fg} />
      );
    case 'datadog':
      return (
        <text x="12" y="15.2" textAnchor="middle" fill={meta.fg} fontSize="8.5" fontWeight="800" fontFamily="Inter, sans-serif">
          DD
        </text>
      );
    case 'ibm':
      return (
        <text x="12" y="14.8" textAnchor="middle" fill={meta.fg} fontSize="7.4" fontWeight="800" letterSpacing="0.4" fontFamily="Inter, sans-serif">
          IBM
        </text>
      );
    case 'visa':
      return (
        <text x="12" y="14.8" textAnchor="middle" fill={meta.fg} fontSize="7.4" fontWeight="900" fontStyle="italic" fontFamily="Inter, sans-serif">
          VISA
        </text>
      );
    case 'paypal':
      return (
        <text x="12" y="15.5" textAnchor="middle" fill={meta.fg} fontSize="10.5" fontWeight="900" fontStyle="italic" fontFamily="Inter, sans-serif">
          P
        </text>
      );
    default:
      return (
        <text
          x="12"
          y="15.2"
          textAnchor="middle"
          fill={meta.fg}
          fontSize={meta.abbr.length > 2 ? '7' : meta.abbr.length === 2 ? '8.5' : '10.5'}
          fontWeight="800"
          fontFamily="Inter, sans-serif"
        >
          {meta.abbr}
        </text>
      );
  }
}

export function CompanyLogo({
  name,
  size = 18,
  className = '',
  title,
}: {
  name: string;
  size?: number;
  className?: string;
  title?: string;
}) {
  const meta = getCompanyMeta(name);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={title || meta.label}
      className={`shrink-0 rounded-[4px] border border-black/15 ${className}`}
    >
      <title>{title || meta.label}</title>
      <rect width="24" height="24" rx="5" fill={meta.bg} />
      {renderGlyph(meta)}
    </svg>
  );
}

export function CompanyLogoBadge({
  name,
  size = 15,
  compact = false,
}: {
  name: string;
  size?: number;
  compact?: boolean;
}) {
  return (
    <span
      title={name}
      className={`inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      }`}
    >
      <CompanyLogo name={name} size={size} />
      <span className="truncate font-medium">{name}</span>
    </span>
  );
}

export function CompanyLogoRow({
  companies,
  max = 3,
  size = 15,
  showLabels = false,
}: {
  companies: string[];
  max?: number;
  size?: number;
  showLabels?: boolean;
}) {
  const list = companies.slice(0, max);
  const extra = companies.length - list.length;
  if (list.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {list.map((c) =>
        showLabels ? (
          <CompanyLogoBadge key={c} name={c} size={size} compact />
        ) : (
          <span key={c} title={c} className="inline-flex">
            <CompanyLogo name={c} size={size} />
          </span>
        )
      )}
      {extra > 0 && (
        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1 py-0.5 text-[10px] tabular-nums text-[var(--text-muted)]">
          +{extra}
        </span>
      )}
    </div>
  );
}
