export interface SubjectAccent {
  key: string;
  label: string;
  dot: string;
  bar: string;
  tint: string;
  border: string;
  text: string;
  hex: string;
}

/* Soft botanical / stationery tones — comfortable on both Evening Slate and Reading Paper */
const ACCENTS: Record<string, SubjectAccent> = {
  hardware: {
    key: 'hardware',
    label: 'Hardware',
    dot: 'bg-[#5FA885] dark:bg-[#70B892]',
    bar: 'bg-[#5FA885]',
    tint: 'bg-[#5FA885]/[0.11] hover:bg-[#5FA885]/[0.17]',
    border: 'border-[#5FA885]/35 hover:border-[#5FA885]/60',
    text: 'text-[#2D684B] dark:text-[#96D0B1]',
    hex: '#5FA885',
  },
  office: {
    key: 'office',
    label: 'Systems',
    dot: 'bg-[#8E7AB5] dark:bg-[#A694C9]',
    bar: 'bg-[#8E7AB5]',
    tint: 'bg-[#8E7AB5]/[0.11] hover:bg-[#8E7AB5]/[0.17]',
    border: 'border-[#8E7AB5]/35 hover:border-[#8E7AB5]/60',
    text: 'text-[#5A4680] dark:text-[#C0B2DC]',
    hex: '#8E7AB5',
  },
  os: {
    key: 'os',
    label: 'Operating Sys',
    dot: 'bg-[#C4964B] dark:bg-[#D9AA5E]',
    bar: 'bg-[#C4964B]',
    tint: 'bg-[#C4964B]/[0.11] hover:bg-[#C4964B]/[0.17]',
    border: 'border-[#C4964B]/35 hover:border-[#C4964B]/60',
    text: 'text-[#7F5C1E] dark:text-[#E7C284]',
    hex: '#C4964B',
  },
  networks: {
    key: 'networks',
    label: 'Networks',
    dot: 'bg-[#5D8FB8] dark:bg-[#7AA2CC]',
    bar: 'bg-[#5D8FB8]',
    tint: 'bg-[#5D8FB8]/[0.11] hover:bg-[#5D8FB8]/[0.17]',
    border: 'border-[#5D8FB8]/35 hover:border-[#5D8FB8]/60',
    text: 'text-[#2E597B] dark:text-[#9EC0DF]',
    hex: '#5D8FB8',
  },
  digital: {
    key: 'digital',
    label: 'Electronics',
    dot: 'bg-[#4E9696] dark:bg-[#6CB2B2]',
    bar: 'bg-[#4E9696]',
    tint: 'bg-[#4E9696]/[0.11] hover:bg-[#4E9696]/[0.17]',
    border: 'border-[#4E9696]/35 hover:border-[#4E9696]/60',
    text: 'text-[#285E5E] dark:text-[#92CACA]',
    hex: '#4E9696',
  },
  programming: {
    key: 'programming',
    label: 'Programming',
    dot: 'bg-[#C26E7B] dark:bg-[#D88491]',
    bar: 'bg-[#C26E7B]',
    tint: 'bg-[#C26E7B]/[0.11] hover:bg-[#C26E7B]/[0.17]',
    border: 'border-[#C26E7B]/35 hover:border-[#C26E7B]/60',
    text: 'text-[#823844] dark:text-[#E4A5AE]',
    hex: '#C26E7B',
  },
  math: {
    key: 'math',
    label: 'Mathematics',
    dot: 'bg-[#6F82BA] dark:bg-[#8CA0D1]',
    bar: 'bg-[#6F82BA]',
    tint: 'bg-[#6F82BA]/[0.11] hover:bg-[#6F82BA]/[0.17]',
    border: 'border-[#6F82BA]/35 hover:border-[#6F82BA]/60',
    text: 'text-[#3F5185] dark:text-[#B0BEE0]',
    hex: '#6F82BA',
  },
  default: {
    key: 'default',
    label: 'Lecture',
    dot: 'bg-signal',
    bar: 'bg-signal',
    tint: 'bg-signal/[0.11] hover:bg-signal/[0.17]',
    border: 'border-signal/35 hover:border-signal/60',
    text: 'text-signal',
    hex: '#D97757',
  },
};

export function getSubjectAccent(subjectName: string = ''): SubjectAccent {
  const s = subjectName.toLowerCase();
  if (s.includes('hardware') || s.includes('component')) return ACCENTS.hardware;
  if (s.includes('automation') || s.includes('office')) return ACCENTS.office;
  if (s.includes('operating') || s.includes('system') || /\bos\b/.test(s)) return ACCENTS.os;
  if (s.includes('network')) return ACCENTS.networks;
  if (s.includes('electronic') || s.includes('digital')) return ACCENTS.digital;
  if (s.includes('java') || s.includes('c++') || s.includes('python') || s.includes('data')) return ACCENTS.programming;
  if (s.includes('math')) return ACCENTS.math;
  return ACCENTS.default;
}
