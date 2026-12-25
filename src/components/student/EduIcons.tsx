import {
  Atom,
  BookOpen,
  BookOpenText,
  Calculator,
  Compass,
  FlaskConical,
  Globe2,
  Landmark,
  Languages,
  Laptop,
  Lightbulb,
  Scale,
} from 'lucide-react';
import type { SubjectIconKey } from '../../utils/curriculum';

export function EduParentLogo({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`${className} shrink-0`}
      aria-hidden="true"
      focusable="false"
    >
      {/* Golden graduation cap */}
      <path d="M32 10L8 21L32 32L56 21L32 10Z" fill="#F5B82E" stroke="#FDE08D" strokeWidth="1.5" />
      <path d="M18 26.5V35C18 35 24 39.5 32 39.5C40 39.5 46 35 46 35V26.5" fill="#D99B16" />
      <path d="M51 23.5V35" stroke="#F5B82E" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="51" cy="36.5" r="2.2" fill="#FDE08D" />
      {/* Open book underneath */}
      <path
        d="M12 41.5C19 39.5 26 40.5 32 45C38 40.5 45 39.5 52 41.5V52.5C45 50.5 38 51.5 32 55.5C26 51.5 19 50.5 12 52.5V41.5Z"
        fill="#FFFFFF"
        stroke="#93C5FD"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M32 45V55.5" stroke="#3979B9" strokeWidth="1.8" />
    </svg>
  );
}

export function SubjectIcon({
  iconKey,
  className = 'w-6 h-6',
}: {
  iconKey: SubjectIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'math':
      return <Calculator className={className} aria-hidden="true" />;
    case 'science':
      return <FlaskConical className={className} aria-hidden="true" />;
    case 'physics':
      return <Atom className={className} aria-hidden="true" />;
    case 'arabic':
      return <BookOpenText className={className} aria-hidden="true" />;
    case 'islamic':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'civic':
      return <Scale className={className} aria-hidden="true" />;
    case 'history':
      return <Landmark className={className} aria-hidden="true" />;
    case 'geography':
      return <Globe2 className={className} aria-hidden="true" />;
    case 'french':
    case 'english':
      return <Languages className={className} aria-hidden="true" />;
    case 'informatics':
      return <Laptop className={className} aria-hidden="true" />;
    case 'philosophy':
      return <Lightbulb className={className} aria-hidden="true" />;
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
}

export function getSubjectBannerBg(iconKey: SubjectIconKey): string {
  switch (iconKey) {
    case 'math':
      return 'bg-[#EDF4FC] dark:bg-[#17283E]';
    case 'arabic':
      return 'bg-[#EAF6EE] dark:bg-[#13291E]';
    case 'physics':
      return 'bg-[#EEF6FB] dark:bg-[#142738]';
    case 'science':
      return 'bg-[#F3EFFA] dark:bg-[#231B36]';
    case 'islamic':
      return 'bg-[#ECF7F2] dark:bg-[#132A24]';
    case 'civic':
      return 'bg-[#EFF3FA] dark:bg-[#192338]';
    case 'history':
      return 'bg-[#FAF3E8] dark:bg-[#2B2216]';
    case 'geography':
      return 'bg-[#EAF6F6] dark:bg-[#14292B]';
    case 'french':
      return 'bg-[#EFF4FC] dark:bg-[#17233B]';
    case 'english':
      return 'bg-[#FDF2EA] dark:bg-[#2C1F17]';
    case 'informatics':
      return 'bg-[#EEF2FA] dark:bg-[#19233A]';
    case 'philosophy':
      return 'bg-[#F5F0FC] dark:bg-[#251C36]';
    default:
      return 'bg-[#EDF4FC] dark:bg-[#17283E]';
  }
}

export function TrophyIllustration({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Sparkles */}
      <path d="M24 30L26 35L31 37L26 39L24 44L22 39L17 37L22 35L24 30Z" fill="#FBBF24" />
      <path d="M97 25L98.5 28.5L102 30L98.5 31.5L97 35L95.5 31.5L92 30L95.5 28.5L97 25Z" fill="#FBBF24" />
      <circle cx="95" cy="66" r="2.5" fill="#FCD34D" />
      <circle cx="25" cy="70" r="2" fill="#FDE68A" />

      {/* Cup handles */}
      <path
        d="M39 30H28C24.5 30 22 32.8 22 36.5V43C22 50.5 28 56 35.5 56H41"
        stroke="#D97706"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M81 30H92C95.5 30 98 32.8 98 36.5V43C98 50.5 92 56 84.5 56H79"
        stroke="#D97706"
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Cup body */}
      <path
        d="M37 22H83V46C83 59.5 72.7 70 60 70C47.3 70 37 59.5 37 46V22Z"
        fill="#FBBF24"
        stroke="#B45309"
        strokeWidth="2.5"
      />
      <path d="M44 26H52V46C52 54 55 60 59 64C50 63 44 55 44 46V26Z" fill="#FDE68A" opacity="0.65" />

      {/* Center star */}
      <path
        d="M60 33L63.3 39.8L70.8 40.9L65.4 46.1L66.7 53.5L60 50L53.3 53.5L54.6 46.1L49.2 40.9L56.7 39.8L60 33Z"
        fill="#FFFBEB"
        stroke="#D97706"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Stem & pedestal */}
      <rect x="54" y="70" width="12" height="16" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
      <rect x="44" y="84" width="32" height="7" rx="3" fill="#D97706" stroke="#92400E" strokeWidth="2" />
      <rect x="36" y="91" width="48" height="12" rx="4" fill="#78350F" />
      <rect x="48" y="95" width="24" height="4" rx="2" fill="#FBBF24" opacity="0.7" />
    </svg>
  );
}

export function SubjectBannerIllustration({
  iconKey,
  className = 'w-28 h-24',
}: {
  iconKey: SubjectIconKey;
  className?: string;
}) {
  if (iconKey === 'math') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Drafting compass */}
        <path d="M40 20L24 78" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M40 20L54 78" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="40" cy="18" r="5" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
        <path d="M30 50H49" stroke="#3979B9" strokeWidth="2.5" strokeLinecap="round" />
        {/* Calculator */}
        <rect x="58" y="14" width="42" height="58" rx="6" fill="#64748B" stroke="#1E293B" strokeWidth="2.2" />
        <rect x="64" y="21" width="30" height="12" rx="2" fill="#D1FAE5" stroke="#1E293B" strokeWidth="1.5" />
        <text x="79" y="30" textAnchor="middle" fill="#065F46" fontSize="8" fontWeight="bold">
          12+
        </text>
        <circle cx="68" cy="42" r="3" fill="#E2E8F0" />
        <circle cx="79" cy="42" r="3" fill="#E2E8F0" />
        <circle cx="90" cy="42" r="3" fill="#E2E8F0" />
        <circle cx="68" cy="52" r="3" fill="#E2E8F0" />
        <circle cx="79" cy="52" r="3" fill="#E2E8F0" />
        <circle cx="90" cy="52" r="3" fill="#F59E0B" />
        <rect x="65" y="60" width="16" height="5" rx="2" fill="#E2E8F0" />
        <circle cx="90" cy="62" r="3" fill="#3B82F6" />
        {/* Yellow triangle ruler */}
        <path
          d="M78 82H124L101 44L78 82Z"
          fill="#FBBF24"
          stroke="#92400E"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M92 74H110L101 58L92 74Z" fill="#EDF4FC" stroke="#92400E" strokeWidth="1.5" />
      </svg>
    );
  }

  if (iconKey === 'science') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        <ellipse cx="32" cy="42" rx="18" ry="7" transform="rotate(35 32 42)" stroke="#60A5FA" strokeWidth="1.8" />
        <ellipse cx="32" cy="42" rx="18" ry="7" transform="rotate(-35 32 42)" stroke="#A78BFA" strokeWidth="1.8" />
        <circle cx="32" cy="42" r="4" fill="#EF4444" />
        <path
          d="M64 20H78V36L94 74C95.5 77.5 93 82 89 82H53C49 82 46.5 77.5 48 74L64 36V20Z"
          fill="#FFFFFF"
          stroke="#334155"
          strokeWidth="2.2"
        />
        <path d="M53 62H89L93 74C94 77 92 80 88.5 80H53.5C50 80 48 77 49 74L53 62Z" fill="#A855F7" />
        <circle cx="66" cy="70" r="2.5" fill="#F3E8FF" />
        <circle cx="77" cy="67" r="2" fill="#F3E8FF" />
        <rect x="61" y="16" width="20" height="5" rx="2" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
        <rect x="103" y="34" width="12" height="44" rx="6" fill="#FFFFFF" stroke="#334155" strokeWidth="2.2" />
        <path d="M104 54H114V72C114 75 111.8 77 109 77C106.2 77 104 75 104 72V54Z" fill="#38BDF8" />
        <line x1="94" y1="22" x2="108" y2="15" stroke="#64748B" strokeWidth="2" />
        <line x1="108" y1="15" x2="120" y2="23" stroke="#64748B" strokeWidth="2" />
        <circle cx="94" cy="22" r="4" fill="#8B5CF6" />
        <circle cx="108" cy="15" r="4.5" fill="#EC4899" />
        <circle cx="120" cy="23" r="3.5" fill="#3B82F6" />
      </svg>
    );
  }

  if (iconKey === 'physics') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Magnet horseshoe */}
        <path
          d="M28 54V36C28 24.4 37.4 15 49 15C60.6 15 70 24.4 70 36V54"
          stroke="#DC2626"
          strokeWidth="12"
          strokeLinecap="butt"
        />
        <rect x="22" y="54" width="12" height="14" rx="2" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
        <rect x="64" y="54" width="12" height="14" rx="2" fill="#E2E8F0" stroke="#334155" strokeWidth="1.8" />
        {/* Electric / orbital atom */}
        <circle cx="104" cy="54" r="22" fill="#FFFFFF" stroke="#3979B9" strokeWidth="2" />
        <ellipse cx="104" cy="54" rx="16" ry="6" transform="rotate(35 104 54)" stroke="#174A7E" strokeWidth="2" />
        <ellipse cx="104" cy="54" rx="16" ry="6" transform="rotate(-35 104 54)" stroke="#0EA5E9" strokeWidth="2" />
        <circle cx="104" cy="54" r="4.5" fill="#F59E0B" />
        {/* Field lines */}
        <path d="M35 76C42 82 56 82 63 76" stroke="#3979B9" strokeWidth="2" strokeDasharray="3 3" />
      </svg>
    );
  }

  if (iconKey === 'arabic') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        <path
          d="M20 30C36 25 54 27 70 36C86 27 104 25 120 30V78C104 73 86 75 70 83C54 75 36 73 20 78V30Z"
          fill="#FEFCE8"
          stroke="#166534"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M70 36V83" stroke="#166534" strokeWidth="2.2" />
        <text x="45" y="56" textAnchor="middle" fill="#78350F" fontSize="14" fontWeight="bold">
          عربي
        </text>
        <line x1="30" y1="65" x2="58" y2="65" stroke="#A3B18A" strokeWidth="2" strokeLinecap="round" />
        <line x1="82" y1="46" x2="108" y2="46" stroke="#A3B18A" strokeWidth="2" strokeLinecap="round" />
        <line x1="82" y1="55" x2="108" y2="55" stroke="#A3B18A" strokeWidth="2" strokeLinecap="round" />
        <line x1="82" y1="64" x2="102" y2="64" stroke="#A3B18A" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M84 62C88 42 104 22 122 14C118 32 106 50 88 58L84 62Z"
          fill="#F59E0B"
          stroke="#92400E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M84 62L78 69" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (iconKey === 'islamic') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Book stand (Rahla) */}
        <path d="M24 72L58 46L92 72" stroke="#047857" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M28 38C40 34 50 36 58 42C66 36 76 34 88 38V62C76 58 66 60 58 66C50 60 40 58 28 62V38Z"
          fill="#FFFFFF"
          stroke="#065F46"
          strokeWidth="2.2"
        />
        <path d="M58 42V66" stroke="#065F46" strokeWidth="2" />
        <line x1="35" y1="47" x2="50" y2="47" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
        <line x1="66" y1="47" x2="81" y2="47" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
        {/* Crescent & star */}
        <path
          d="M112 22C104.5 22 98.5 28 98.5 35.5C98.5 43 104.5 49 112 49C107.8 47.4 105 42.2 105 35.5C105 28.8 107.8 23.6 112 22Z"
          fill="#F59E0B"
          stroke="#B45309"
          strokeWidth="1.6"
        />
        <circle cx="116" cy="35" r="2.5" fill="#F59E0B" />
      </svg>
    );
  }

  if (iconKey === 'civic') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Balance scale */}
        <line x1="70" y1="20" x2="70" y2="78" stroke="#174A7E" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="48" y="76" width="44" height="7" rx="3" fill="#174A7E" />
        <line x1="34" y1="30" x2="106" y2="30" stroke="#3979B9" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="70" cy="20" r="4" fill="#F59E0B" stroke="#92400E" strokeWidth="1.6" />
        {/* Left & right pans */}
        <path d="M34 30L24 56H44L34 30Z" stroke="#64748B" strokeWidth="1.8" />
        <path d="M22 56C22 62 46 62 46 56H22Z" fill="#60A5FA" stroke="#174A7E" strokeWidth="1.8" />
        <path d="M106 30L96 56H116L106 30Z" stroke="#64748B" strokeWidth="1.8" />
        <path d="M94 56C94 62 118 62 118 56H94Z" fill="#60A5FA" stroke="#174A7E" strokeWidth="1.8" />
      </svg>
    );
  }

  if (iconKey === 'history') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Historical scroll */}
        <rect x="26" y="24" width="60" height="54" rx="5" fill="#FEF3C7" stroke="#92400E" strokeWidth="2.2" />
        <rect x="20" y="20" width="72" height="9" rx="4.5" fill="#D97706" stroke="#78350F" strokeWidth="1.8" />
        <rect x="20" y="72" width="72" height="9" rx="4.5" fill="#D97706" stroke="#78350F" strokeWidth="1.8" />
        <line x1="36" y1="39" x2="76" y2="39" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="36" y1="49" x2="72" y2="49" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="36" y1="59" x2="64" y2="59" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
        {/* Hourglass */}
        <rect x="96" y="24" width="24" height="5" rx="2" fill="#78350F" />
        <rect x="96" y="72" width="24" height="5" rx="2" fill="#78350F" />
        <path d="M99 29H117L108 50L117 72H99L108 50L99 29Z" fill="#FFFBEB" stroke="#92400E" strokeWidth="2" />
        <path d="M102 66H114L108 56L102 66Z" fill="#F59E0B" />
      </svg>
    );
  }

  if (iconKey === 'geography') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Globe */}
        <circle cx="58" cy="48" r="28" fill="#38BDF8" stroke="#0F172A" strokeWidth="2.2" />
        <path
          d="M44 30C50 32 54 38 50 44C46 50 54 56 50 64C44 62 36 52 38 40C39 34 41 31 44 30Z"
          fill="#4ADE80"
          stroke="#166534"
          strokeWidth="1.5"
        />
        <path
          d="M64 26C72 28 78 36 74 44C70 50 76 58 68 66C64 60 62 50 66 44C68 38 60 32 64 26Z"
          fill="#4ADE80"
          stroke="#166534"
          strokeWidth="1.5"
        />
        <path d="M40 78H76" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
        {/* Compass rose */}
        <circle cx="106" cy="42" r="16" fill="#FFFFFF" stroke="#174A7E" strokeWidth="2" />
        <path d="M106 28L110 42L106 56L102 42L106 28Z" fill="#EF4444" />
        <path d="M92 42L106 38L120 42L106 46L92 42Z" fill="#3979B9" />
      </svg>
    );
  }

  if (iconKey === 'french') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        <rect x="30" y="24" width="60" height="54" rx="6" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2.2" />
        <rect x="36" y="31" width="48" height="40" rx="3" fill="#EFF6FF" />
        <text x="60" y="57" textAnchor="middle" fill="#1D4ED8" fontSize="18" fontWeight="bold">
          Fr
        </text>
        {/* French Tricolore emblem circle */}
        <circle cx="104" cy="44" r="15" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2" />
        <clipPath id="frBadge">
          <circle cx="104" cy="44" r="13" />
        </clipPath>
        <g clipPath="url(#frBadge)">
          <rect x="91" y="31" width="9" height="26" fill="#1D4ED8" />
          <rect x="100" y="31" width="8" height="26" fill="#FFFFFF" />
          <rect x="108" y="31" width="9" height="26" fill="#DC2626" />
        </g>
      </svg>
    );
  }

  if (iconKey === 'informatics') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Laptop screen */}
        <rect x="32" y="18" width="76" height="48" rx="6" fill="#1E293B" stroke="#0F172A" strokeWidth="2.2" />
        <rect x="38" y="24" width="64" height="36" rx="3" fill="#EFF6FF" />
        {/* Scratch / code blocks inside */}
        <rect x="44" y="30" width="28" height="8" rx="3" fill="#F59E0B" />
        <rect x="48" y="41" width="36" height="8" rx="3" fill="#3B82F6" />
        <rect x="44" y="51" width="22" height="5" rx="2" fill="#10B981" />
        {/* Laptop base */}
        <path d="M22 68H118L112 78H28L22 68Z" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
        <rect x="60" y="71" width="20" height="3" rx="1.5" fill="#E2E8F0" />
      </svg>
    );
  }

  if (iconKey === 'philosophy') {
    return (
      <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
        {/* Philosophy book & idea bulb */}
        <rect x="26" y="34" width="52" height="46" rx="5" fill="#FFFFFF" stroke="#5B21B6" strokeWidth="2.2" />
        <path d="M52 34V80" stroke="#5B21B6" strokeWidth="1.8" />
        <line x1="33" y1="45" x2="46" y2="45" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" />
        <line x1="33" y1="54" x2="46" y2="54" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" />
        <line x1="58" y1="45" x2="71" y2="45" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" />
        <line x1="58" y1="54" x2="71" y2="54" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" />
        {/* Glowing idea bulb */}
        <path
          d="M104 20C93 20 84 28.5 84 39.5C84 46.8 88 52.8 93 56.5V62H115V56.5C120 52.8 124 46.8 124 39.5C124 28.5 115 20 104 20Z"
          fill="#FDE68A"
          stroke="#B45309"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <rect x="95" y="62" width="18" height="7" rx="2" fill="#94A3B8" stroke="#334155" strokeWidth="1.8" />
        <rect x="98" y="70" width="12" height="4" rx="2" fill="#475569" />
        <path d="M104 10V15M80 22L84 26M128 22L124 26" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
      {/* Stacked books */}
      <rect x="34" y="64" width="66" height="14" rx="3" fill="#EA580C" stroke="#7C2D12" strokeWidth="2" />
      <rect x="40" y="50" width="58" height="14" rx="3" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2" />
      <rect x="46" y="54" width="46" height="6" rx="1.5" fill="#EFF6FF" />
      {/* Mini graduation cap */}
      <path d="M70 30L46 40L70 50L94 40L70 30Z" fill="#1E293B" stroke="#0F172A" strokeWidth="1.8" />
      <path d="M88 43V53" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
      {/* Letter badge AB */}
      <rect x="20" y="22" width="24" height="22" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
      <text x="32" y="37" textAnchor="middle" fill="#174A7E" fontSize="11" fontWeight="bold">
        Ab
      </text>
      {/* Emblem circle */}
      <circle cx="108" cy="30" r="13" fill="#FFFFFF" stroke="#174A7E" strokeWidth="2" />
      <path d="M108 18V42M96 30H120" stroke="#DC2626" strokeWidth="3" />
      <path d="M99 21L117 39M117 21L99 39" stroke="#1D4ED8" strokeWidth="1.5" />
    </svg>
  );
}

export function SubjectCardIllustration({
  iconKey,
  className = 'w-16 h-16',
}: {
  iconKey: SubjectIconKey;
  className?: string;
}) {
  return (
    <div
      className={`${className} rounded-2xl ${getSubjectBannerBg(iconKey)} border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-center shrink-0 overflow-hidden p-1.5`}
    >
      <SubjectBannerIllustration iconKey={iconKey} className="w-full h-full" />
    </div>
  );
}
