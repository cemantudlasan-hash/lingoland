'use client';

import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import {
  Loader2,
  Download,
  Wand2,
  Maximize,
  Minimize,
  MousePointerClick,
  Folder,
  FolderPlus,
  FolderOpen,
  FileText,
  Trash2,
  Edit,
  Save,
  ChevronRight,
  ChevronDown,
  Search,
  AlignLeft,
  AlignCenter,
  FolderClosed,
  ChevronLeft,
  X,
  FileCode,
  FolderSymlink,
  Plus,
  Globe,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  Video,
  FileUp,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ImageOff,
  PanelRightOpen,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Maximize2,
  Scan,
  RotateCcw,
  Move,
  PenTool,
  Highlighter,
  Eraser,
  Undo2,
  Palette,
  Check,
  Languages,
  BookOpen,
  Briefcase,
  GraduationCap
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  generatePresentation,
  type GeneratePresentationInput,
  type GeneratePresentationOutput,
} from '@/ai/flows/generate-presentation';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { useFirestore } from '@/firebase';
import Link from 'next/link';
import { 
  doc, 
  collection,
  onSnapshot, 
  setDoc,
  deleteDoc
} from 'firebase/firestore';
import { ThreeBackground } from '@/components/presentation/ThreeBackground';

const formSchema = z.object({
  topic: z.string().optional().or(z.literal('')),
  slideCount: z.coerce
    .number()
    .int()
    .min(3)
    .max(20, 'Cannot be more than 20 slides.'),
});

type FormValues = z.infer<typeof formSchema>;

interface DbFolder {
  id: string;
  name: string;
  createdAt: string;
}

interface DbPresentation {
  id: string;
  title: string;
  slides: {
    title: string;
    content: string[];
  }[];
  folderId: string | null;
  theme?: string;
  fontFamily?: string;
  fontSize?: {
    name: string;
    className: string;
    titleClassName: string;
    fullScreenClassName: string;
    fullScreenTitleClassName: string;
  };
  align?: 'left' | 'center';
  slideTransition?: SlideTransitionEffect;
  createdAt: string;
  updatedAt: string;
}

export interface PresetTopic {
  id: string;
  title: string;
  category: 'school' | 'business' | 'other';
  language: 'en' | 'th';
  categoryLabel: string;
  icon: string;
  slideCount: number;
  description: string;
}

export const PRESET_TOPICS: PresetTopic[] = [
  // ─── Thai School Subjects (วิชาเรียน / วิชาการ) ───
  {
    id: 'th-sci-1',
    title: 'ระบบสุริยะจักรวาลและการสำรวจอวกาศ',
    category: 'school',
    language: 'th',
    categoryLabel: 'วิทยาศาสตร์ (Science)',
    icon: '🪐',
    slideCount: 6,
    description: 'เรียนรู้เรื่องดาวเคราะห์ในระบบสุริยะ ดวงอาทิตย์ และเทคโนโลยีการสำรวจอวกาศ'
  },
  {
    id: 'th-bio-1',
    title: 'การสังเคราะห์ด้วยแสงและวงจรชีวิตพืช',
    category: 'school',
    language: 'th',
    categoryLabel: 'ชีววิทยา (Biology)',
    icon: '🌿',
    slideCount: 5,
    description: 'กระบวนการสร้างอาหารของพืช ปฏิกิริยาแสง และความสำคัญต่อระบบนิเวศ'
  },
  {
    id: 'th-phy-1',
    title: 'กฎการเคลื่อนที่ของนิวตันในชีวิตประจำวัน',
    category: 'school',
    language: 'th',
    categoryLabel: 'ฟิสิกส์ (Physics)',
    icon: '⚡',
    slideCount: 5,
    description: 'แรง ความเร่ง แรงกิริยาและปฏิกิริยาที่เกิดขึ้นรอบตัวเรา'
  },
  {
    id: 'th-chem-1',
    title: 'ตารางธาตุและปฏิกิริยาเคมีรอบตัวเรา',
    category: 'school',
    language: 'th',
    categoryLabel: 'เคมี (Chemistry)',
    icon: '🧪',
    slideCount: 5,
    description: 'โครงสร้างอะตอม ธาตุสำคัญ และการเปลี่ยนแปลงทางเคมีในธรรมชาติ'
  },
  {
    id: 'th-math-1',
    title: 'ทฤษฎีบทพีทาโกรัสและเรขาคณิตประยุกต์',
    category: 'school',
    language: 'th',
    categoryLabel: 'คณิตศาสตร์ (Math)',
    icon: '📐',
    slideCount: 5,
    description: 'สามเหลี่ยมมุมฉาก สูตรคำนวณระยะทาง และการนำไปใช้ในงานช่างและสถาปัตยกรรม'
  },
  {
    id: 'th-lang-1',
    title: 'คุณค่าและวรรณศิลป์ในวรรณคดีไทยรามเกียรติ์',
    category: 'school',
    language: 'th',
    categoryLabel: 'ภาษาไทย (Thai Language)',
    icon: '📜',
    slideCount: 6,
    description: 'ตัวละครเอก บทประพันธ์คำกลอน และข้อคิดเตือนใจในการดำเนินชีวิต'
  },
  {
    id: 'th-hist-1',
    title: 'ประวัติศาสตร์อาณาจักรสุโขทัยและอยุธยา',
    category: 'school',
    language: 'th',
    categoryLabel: 'ประวัติศาสตร์ (History)',
    icon: '🏛️',
    slideCount: 6,
    description: 'การกำเนิดอาณาจักรไทย การค้ากับต่างชาติ และมรดกทางวัฒนธรรม'
  },
  {
    id: 'th-soc-1',
    title: 'หน้าที่พลเมืองและสิทธิมนุษยชนในยุคดิจิทัล',
    category: 'school',
    language: 'th',
    categoryLabel: 'สังคมศึกษา (Social Studies)',
    icon: '⚖️',
    slideCount: 5,
    description: 'กฎหมายในชีวิตประจำวัน มารยาทดิจิทัล และการมีส่วนร่วมในสังคม'
  },
  {
    id: 'th-cs-1',
    title: 'วิทยาการคำนวณและพื้นฐานปัญญาประดิษฐ์ (AI)',
    category: 'school',
    language: 'th',
    categoryLabel: 'วิทยาการคำนวณ (Computer Science)',
    icon: '💻',
    slideCount: 6,
    description: 'การคิดเชิงคำนวณ อัลกอริทึม และการใช้งาน AI อย่างปลอดภัยและสร้างสรรค์'
  },
  {
    id: 'th-health-sch-1',
    title: 'โภชนาการที่ถูกต้องและการสร้างเสริมสุขภาพสำหรับวัยรุ่น',
    category: 'school',
    language: 'th',
    categoryLabel: 'สุขศึกษา (Health Education)',
    icon: '🥗',
    slideCount: 5,
    description: 'อาหารหลัก 5 หมู่ การออกกำลังกาย และการดูแลสุขอนามัยที่ดี'
  },

  // ─── Thai Business & Professional (ธุรกิจและการทำงาน) ───
  {
    id: 'th-biz-1',
    title: 'แผนธุรกิจสตาร์ตอัป: การนำเสนอโมเดลธุรกิจ EdTech AI',
    category: 'business',
    language: 'th',
    categoryLabel: 'แผนธุรกิจสตาร์ตอัป (Startup Pitch)',
    icon: '🚀',
    slideCount: 6,
    description: 'ปัญหา ตลาดเป้าหมาย โซลูชัน โมเดลรายได้ และกลยุทธ์การเติบโตของธุรกิจ'
  },
  {
    id: 'th-mkt-1',
    title: 'กลยุทธ์การตลาดดิจิทัลและ Omnichannel ยุค 2026',
    category: 'business',
    language: 'th',
    categoryLabel: 'การตลาด (Marketing Strategy)',
    icon: '📈',
    slideCount: 6,
    description: 'การเจาะกลุ่มลูกค้า Gen Z การยิงแอดโซเชียลมีเดีย และการวัดผล ROI'
  },
  {
    id: 'th-fin-1',
    title: 'การวางแผนการเงินและบริหารกระแสเงินสดสำหรับ SME',
    category: 'business',
    language: 'th',
    categoryLabel: 'การเงินและการลงทุน (Finance)',
    icon: '💰',
    slideCount: 5,
    description: 'การควบคุมต้นทุน จุดคุ้มทุน และการจัดสรรงบประมาณเพื่อขยายสาขา'
  },
  {
    id: 'th-proj-1',
    title: 'การบริหารโครงการแบบ Agile และการตั้งเป้าหมายด้วย OKRs',
    category: 'business',
    language: 'th',
    categoryLabel: 'การบริหารโครงการ (Project Management)',
    icon: '🎯',
    slideCount: 5,
    description: 'การแบ่ง Sprint การทำ Daily Standup และการติดตามเป้าหมายอย่างมีประสิทธิภาพ'
  },
  {
    id: 'th-hr-1',
    title: 'การสร้างภาวะผู้นำและวัฒนธรรมองค์กรเพื่อคนรุ่นใหม่',
    category: 'business',
    language: 'th',
    categoryLabel: 'การบริหารบุคคล (HR & Leadership)',
    icon: '👔',
    slideCount: 5,
    description: 'การจูงใจทีมงาน การสื่อสารเชิงบวก และการลดอัตราการลาออกของพนักงาน'
  },
  {
    id: 'th-sales-1',
    title: 'กลยุทธ์การขายแบบ B2B และการรักษาฐานลูกค้าอย่างยั่งยืน',
    category: 'business',
    language: 'th',
    categoryLabel: 'การขาย (Sales & CRM)',
    icon: '🤝',
    slideCount: 5,
    description: 'Sales Pipeline การเจรจาต่อรอง และการบริการหลังการขายเพื่อสร้างความภักดี'
  },

  // ─── Thai Other & General (ทั่วไปและเทคโนโลยี) ───
  {
    id: 'th-gen-1',
    title: 'Generative AI และอนาคตของการทำงานในศตวรรษที่ 21',
    category: 'other',
    language: 'th',
    categoryLabel: 'เทคโนโลยีและ AI (Modern Tech)',
    icon: '🤖',
    slideCount: 6,
    description: 'การประยุกต์ใช้โมเดลภาษาขนาดใหญ่ ทักษะการ Prompt และผลกระทบต่อตลาดแรงงาน'
  },
  {
    id: 'th-env-1',
    title: 'ภาวะโลกร้อน พลังงานสะอาด และเป้าหมาย Net Zero',
    category: 'other',
    language: 'th',
    categoryLabel: 'สิ่งแวดล้อม (Environment)',
    icon: '🌍',
    slideCount: 5,
    description: 'วิกฤตการเปลี่ยนแปลงสภาพภูมิอากาศ พลังงานแสงอาทิตย์ และบทบาทของทุกคน'
  },
  {
    id: 'th-health-1',
    title: 'วิทยาศาสตร์การนอนหลับและการดูแลสุขภาพจิตเชิงบวก',
    category: 'other',
    language: 'th',
    categoryLabel: 'สุขภาพและสุขภาวะ (Health & Wellness)',
    icon: '🧠',
    slideCount: 5,
    description: 'ระยะการนอนหลับ REM การหลั่งฮอร์โมน และเทคนิคลดความเครียดในการเรียนและการทำงาน'
  },
  {
    id: 'th-speak-1',
    title: 'ศิลปะการพูดในที่สาธารณะและการนำเสนออย่างมั่นใจ',
    category: 'other',
    language: 'th',
    categoryLabel: 'การสื่อสาร (Public Speaking)',
    icon: '🎤',
    slideCount: 5,
    description: 'การจัดลำดับโครงเรื่อง ภาษากาย และเทคนิคดึงดูดความสนใจของผู้ฟัง'
  },
  {
    id: 'th-tour-1',
    title: 'ซอฟต์พาวเวอร์ไทย: วัฒนธรรม อาหาร และการท่องเที่ยวระดับโลก',
    category: 'other',
    language: 'th',
    categoryLabel: 'วัฒนธรรม (Culture & Soft Power)',
    icon: '🇹🇭',
    slideCount: 6,
    description: 'อาหารไทย เทศกาลประเพณี และการส่งออกวัฒนธรรมสู่สากล'
  },

  // ─── English School Subjects ───
  {
    id: 'en-sci-1',
    title: 'The Solar System & Planetary Exploration',
    category: 'school',
    language: 'en',
    categoryLabel: 'Science',
    icon: '🪐',
    slideCount: 6,
    description: 'Explore the inner terrestrial planets, gas giants, and deep space telescope missions'
  },
  {
    id: 'en-bio-1',
    title: 'Photosynthesis & Plant Cell Biology',
    category: 'school',
    language: 'en',
    categoryLabel: 'Biology',
    icon: '🌿',
    slideCount: 5,
    description: 'Cellular respiration, chlorophyll functions, and energy conversion in nature'
  },
  {
    id: 'en-phy-1',
    title: 'Newton\'s Laws of Motion in Modern Technology',
    category: 'school',
    language: 'en',
    categoryLabel: 'Physics',
    icon: '⚡',
    slideCount: 5,
    description: 'Inertia, acceleration, momentum, and aerospace engineering applications'
  },
  {
    id: 'en-chem-1',
    title: 'The Periodic Table & Chemical Bonding in Daily Life',
    category: 'school',
    language: 'en',
    categoryLabel: 'Chemistry',
    icon: '🧪',
    slideCount: 5,
    description: 'Atomic structure, ionic vs covalent bonds, and everyday chemical reactions'
  },
  {
    id: 'en-math-1',
    title: 'The Pythagorean Theorem & Real-World Geometry',
    category: 'school',
    language: 'en',
    categoryLabel: 'Mathematics',
    icon: '📐',
    slideCount: 5,
    description: 'Right triangles, Euclidean geometric proofs, and construction surveying'
  },
  {
    id: 'en-hist-1',
    title: 'Ancient Civilizations of Mesopotamia and Egypt',
    category: 'school',
    language: 'en',
    categoryLabel: 'History',
    icon: '🏛️',
    slideCount: 6,
    description: 'The fertile crescent, hieroglyphs, pyramids, and the invention of writing'
  },
  {
    id: 'en-eng-1',
    title: 'Mastering English Tenses & CEFR Grammar Fluency',
    category: 'school',
    language: 'en',
    categoryLabel: 'English Language',
    icon: '📚',
    slideCount: 6,
    description: 'Sentence structures, modal verbs, and idiomatic conversational mastery'
  },
  {
    id: 'en-cs-1',
    title: 'Computer Science: How Algorithms & Search Engines Work',
    category: 'school',
    language: 'en',
    categoryLabel: 'Computer Science',
    icon: '💻',
    slideCount: 6,
    description: 'Binary logic, sorting algorithms, PageRank, and computational thinking'
  },

  // ─── English Business & Professional ───
  {
    id: 'en-biz-1',
    title: 'AI EdTech Startup Pitch: Transforming Global Learning',
    category: 'business',
    language: 'en',
    categoryLabel: 'Startup Pitch Deck',
    icon: '🚀',
    slideCount: 6,
    description: 'Problem-solution fit, TAM/SAM market size, unit economics, and growth roadmap'
  },
  {
    id: 'en-mkt-1',
    title: 'Digital Marketing & Omnichannel Growth Strategies',
    category: 'business',
    language: 'en',
    categoryLabel: 'Marketing Strategy',
    icon: '📈',
    slideCount: 6,
    description: 'Customer acquisition cost (CAC), LTV optimization, and multi-platform social campaigns'
  },
  {
    id: 'en-fin-1',
    title: 'Startup Financial Planning & Cash Flow Management',
    category: 'business',
    language: 'en',
    categoryLabel: 'Finance & Investment',
    icon: '💰',
    slideCount: 5,
    description: 'Runway forecasting, gross margin targets, and investor funding rounds'
  },
  {
    id: 'en-proj-1',
    title: 'Agile Project Management & OKR Goal Alignment',
    category: 'business',
    language: 'en',
    categoryLabel: 'Project Management',
    icon: '🎯',
    slideCount: 5,
    description: 'Scrum frameworks, continuous delivery sprints, and measurable quarterly key results'
  },
  {
    id: 'en-lead-1',
    title: 'High-Performance Leadership & Remote Work Culture',
    category: 'business',
    language: 'en',
    categoryLabel: 'Leadership & HR',
    icon: '👔',
    slideCount: 5,
    description: 'Empathetic management, asynchronous communication, and team alignment'
  },

  // ─── English Other & General ───
  {
    id: 'en-tech-1',
    title: 'Generative AI, Large Language Models & Future Careers',
    category: 'other',
    language: 'en',
    categoryLabel: 'Modern Tech & AI',
    icon: '🤖',
    slideCount: 6,
    description: 'Transformer architecture, prompt engineering techniques, and societal impacts'
  },
  {
    id: 'en-env-1',
    title: 'Climate Change, Renewable Energy & Net-Zero Targets',
    category: 'other',
    language: 'en',
    categoryLabel: 'Environment',
    icon: '🌍',
    slideCount: 5,
    description: 'Carbon reduction roadmaps, photovoltaic solar grids, and global sustainability'
  },
  {
    id: 'en-health-1',
    title: 'The Science of Sleep, Circadian Rhythms & Mental Focus',
    category: 'other',
    language: 'en',
    categoryLabel: 'Health & Wellness',
    icon: '🧠',
    slideCount: 5,
    description: 'REM cycles, melatonin regulation, and habits for peak cognitive performance'
  },
  {
    id: 'en-speak-1',
    title: 'The Art of Persuasive Public Speaking & Storytelling',
    category: 'other',
    language: 'en',
    categoryLabel: 'Public Speaking',
    icon: '🎤',
    slideCount: 5,
    description: 'Aristotelian rhetoric, vocal variety, narrative arcs, and slide design psychology'
  }
];

const THAI_TO_ENGLISH_IMAGE_MAP: Record<string, string> = {
  'ระบบสุริยะ': 'solar system planets orbit space',
  'การสังเคราะห์ด้วยแสง': 'plant photosynthesis leaves sunlight biology',
  'พืช': 'green plants nature leaves botanical',
  'สัตว์': 'wildlife animals nature biology',
  'ชีววิทยา': 'biology laboratory cells science nature',
  'ฟิสิกส์': 'physics science motion energy laboratory',
  'เคมี': 'chemistry science laboratory test tubes molecules',
  'คณิตศาสตร์': 'mathematics geometry calculus equations blackboard',
  'ประวัติศาสตร์': 'ancient history architecture temple museum ruins',
  'ภาษาไทย': 'thai culture literature temple bangkok tradition',
  'ภาษาอังกฤษ': 'english classroom learning students books reading',
  'วิทยาการคำนวณ': 'computer science coding algorithm artificial intelligence',
  'ปัญญาประดิษฐ์': 'artificial intelligence technology futuristic neural network',
  'แผนธุรกิจ': 'business startup meeting pitch presentation strategy team',
  'การตลาด': 'digital marketing strategy analytics team branding',
  'การเงิน': 'finance investment banking money growth analytics',
  'การบริหารโครงการ': 'project management agile sprint whiteboard meeting',
  'ภาวะผู้นำ': 'leadership executive team business corporate',
  'สิ่งแวดล้อม': 'environmental conservation green nature solar energy',
  'ภาวะโลกร้อน': 'climate change glacier arctic earth planet sustainability',
  'สุขภาพ': 'health wellness meditation fitness healthy food',
  'โรงเรียน': 'school classroom teacher students study',
};

interface PresentationTheme {
  name: string;
  className: string;
  isDark: boolean;
  titleClass?: string;
  bgFullScreen?: string;
}

const themes: PresentationTheme[] = [
    { 
      name: 'Default Plain', 
      className: 'bg-white text-slate-900 border border-slate-200 rounded-2xl shadow-sm',
      isDark: false,
      titleClass: 'text-slate-900',
      bgFullScreen: 'bg-white text-slate-900'
    },
    { 
      name: 'Classic Editorial Serif', 
      className: 'bg-[#fdfbf7] text-stone-900 border border-stone-200 rounded-2xl shadow-sm',
      isDark: false,
      titleClass: 'text-stone-900',
      bgFullScreen: 'bg-[#fdfbf7] text-stone-900'
    },
    { 
      name: 'Sepia Nostalgia', 
      className: 'bg-[#fef3c7] text-amber-950 border border-amber-200/80 rounded-2xl shadow-sm',
      isDark: false,
      titleClass: 'text-amber-950',
      bgFullScreen: 'bg-[#fef3c7] text-amber-950'
    },
    { 
      name: 'Minimalist Bauhaus', 
      className: 'bg-[#f8f9fa] text-zinc-900 border-2 border-zinc-900 rounded-2xl shadow-[4px_4px_0px_0px_rgba(24,24,27,1)]',
      isDark: false,
      titleClass: 'text-zinc-950 font-black tracking-tight',
      bgFullScreen: 'bg-[#f8f9fa] text-zinc-900'
    },
    { 
      name: 'Nordic Frosted Mist', 
      className: 'bg-gradient-to-br from-slate-100 via-sky-50 to-indigo-50 text-slate-900 border border-sky-200/70 rounded-2xl shadow-sm',
      isDark: false,
      titleClass: 'text-slate-950 font-bold',
      bgFullScreen: 'bg-gradient-to-br from-slate-100 via-sky-50 to-indigo-50 text-slate-900'
    },
    { 
      name: 'Midnight Glassmorphic', 
      className: 'bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white border border-indigo-500/20 rounded-2xl shadow-[0_8px_30px_rgba(99,102,241,0.2)] backdrop-blur-md',
      isDark: true,
      titleClass: 'text-white',
      bgFullScreen: 'bg-slate-950 text-white'
    },
    { 
      name: 'Cyber Neon Grid', 
      className: 'bg-black text-cyan-300 border-2 border-pink-500 rounded-2xl font-mono shadow-[0_0_20px_rgba(236,72,153,0.3)]',
      isDark: true,
      titleClass: 'text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]',
      bgFullScreen: 'bg-black text-cyan-300'
    },
    { 
      name: 'Solar Flare Gold', 
      className: 'bg-neutral-950 text-amber-100 border border-amber-500/20 rounded-2xl shadow-[0_8px_30px_rgba(245,158,11,0.1)]',
      isDark: true,
      titleClass: 'text-amber-300',
      bgFullScreen: 'bg-neutral-950 text-amber-100'
    },
    { 
      name: 'Aurora Teal', 
      className: 'bg-gradient-to-br from-zinc-950 via-slate-900 to-teal-950 text-teal-100 border border-teal-500/20 rounded-2xl shadow-[0_8px_30px_rgba(20,184,166,0.1)]',
      isDark: true,
      titleClass: 'text-teal-300',
      bgFullScreen: 'bg-gradient-to-br from-zinc-950 via-slate-900 to-teal-950 text-teal-100'
    },
    { 
      name: 'Royal Amethyst & Gold', 
      className: 'bg-gradient-to-br from-violet-950 via-purple-900 to-amber-950 text-amber-100 border border-amber-500/30 rounded-2xl shadow-[0_8px_30px_rgba(217,119,6,0.15)]',
      isDark: true,
      titleClass: 'text-amber-300',
      bgFullScreen: 'bg-gradient-to-br from-violet-950 via-purple-900 to-amber-950 text-amber-100'
    },
    { 
      name: 'Deep Emerald Luxury', 
      className: 'bg-gradient-to-br from-emerald-950 via-zinc-900 to-teal-950 text-emerald-100 border border-emerald-500/20 rounded-2xl shadow-[0_8px_30px_rgba(16,185,129,0.15)]',
      isDark: true,
      titleClass: 'text-emerald-300',
      bgFullScreen: 'bg-gradient-to-br from-emerald-950 via-zinc-900 to-teal-950 text-emerald-100'
    },
    { 
      name: 'Dark Synthwave 80s', 
      className: 'bg-gradient-to-br from-purple-950 via-slate-950 to-pink-950 text-pink-100 border border-pink-500/40 rounded-2xl shadow-[0_8px_30px_rgba(236,72,153,0.25)]',
      isDark: true,
      titleClass: 'text-pink-300 drop-shadow-[0_0_8px_rgba(244,114,182,0.4)]',
      bgFullScreen: 'bg-gradient-to-br from-purple-950 via-slate-950 to-pink-950 text-pink-100'
    },
    { 
      name: 'Midnight Sapphire Pro', 
      className: 'bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 text-blue-100 border border-blue-500/30 rounded-2xl shadow-[0_8px_30px_rgba(59,130,246,0.2)]',
      isDark: true,
      titleClass: 'text-blue-300',
      bgFullScreen: 'bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 text-blue-100'
    },
    { 
      name: 'Warm Sunset Horizon', 
      className: 'bg-gradient-to-br from-slate-950 via-rose-950 to-amber-950 text-amber-100 border border-amber-500/30 rounded-2xl shadow-[0_8px_30px_rgba(245,158,11,0.2)]',
      isDark: true,
      titleClass: 'text-amber-300',
      bgFullScreen: 'bg-gradient-to-br from-slate-950 via-rose-950 to-amber-950 text-amber-100'
    },
    { 
      name: 'Sakura Blossom Glassmorphic', 
      className: 'bg-gradient-to-br from-rose-950 via-pink-950 to-slate-900 text-rose-100 border border-pink-500/20 rounded-2xl shadow-[0_8px_30px_rgba(244,63,94,0.15)]',
      isDark: true,
      titleClass: 'text-rose-200',
      bgFullScreen: 'bg-gradient-to-br from-rose-950 via-pink-950 to-slate-900 text-rose-100'
    },
    { 
      name: 'Cosmic Nebula Dream', 
      className: 'bg-gradient-to-br from-indigo-950 via-purple-950 to-violet-900 text-purple-100 border border-purple-500/20 rounded-2xl shadow-[0_8px_30px_rgba(139,92,246,0.2)]',
      isDark: true,
      titleClass: 'text-purple-200',
      bgFullScreen: 'bg-gradient-to-br from-indigo-950 via-purple-950 to-violet-900 text-purple-100'
    },
    { 
      name: 'Volcano Obsidian', 
      className: 'bg-gradient-to-br from-stone-950 via-neutral-900 to-orange-950 text-orange-100 border border-orange-500/30 rounded-2xl shadow-[0_8px_30px_rgba(249,115,22,0.15)]',
      isDark: true,
      titleClass: 'text-orange-200',
      bgFullScreen: 'bg-gradient-to-br from-stone-950 via-neutral-900 to-orange-950 text-orange-100'
    },
    { 
      name: 'Dark Charcoal', 
      className: 'bg-gray-900 text-white rounded-2xl border border-gray-800',
      isDark: true,
      titleClass: 'text-white',
      bgFullScreen: 'bg-gray-900 text-white'
    },
    { 
      name: 'Blueprint Math', 
      className: 'bg-blueprint text-white rounded-2xl border border-blue-400/30',
      isDark: true,
      titleClass: 'text-white',
      bgFullScreen: 'bg-blueprint text-white'
    },
    { 
      name: 'Twilight Velvet', 
      className: 'bg-twilight text-white rounded-2xl border border-purple-500/30',
      isDark: true,
      titleClass: 'text-purple-100',
      bgFullScreen: 'bg-twilight text-white'
    }
];

const fontFamilies = [
    { name: 'Modern Sans (Inter)', className: 'font-body' },
    { name: 'Elegant Serif (Merriweather)', className: 'font-serif font-semibold' },
    { name: 'Roboto', className: 'font-roboto' },
    { name: 'Lato Rounded', className: 'font-lato' },
    { name: 'Montserrat Impact', className: 'font-montserrat font-bold' },
    { name: 'Futuristic Mono', className: 'font-mono' }
];

const fontSizes = [
    { 
      name: 'Small text', 
      className: 'text-sm sm:text-base leading-relaxed', 
      titleClassName: 'text-xl sm:text-2xl font-bold leading-tight', 
      fullScreenClassName: 'text-sm sm:text-base md:text-lg lg:text-xl xl:text-2xl leading-snug sm:leading-relaxed md:leading-relaxed', 
      fullScreenTitleClassName: 'text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-extrabold leading-tight' 
    },
    { 
      name: 'Medium text', 
      className: 'text-base sm:text-lg leading-relaxed', 
      titleClassName: 'text-2xl sm:text-3xl font-bold leading-tight', 
      fullScreenClassName: 'text-base sm:text-lg md:text-xl lg:text-2xl xl:text-[1.75rem] leading-snug sm:leading-relaxed md:leading-relaxed', 
      fullScreenTitleClassName: 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-extrabold leading-tight' 
    },
    { 
      name: 'Large text', 
      className: 'text-lg sm:text-xl leading-relaxed', 
      titleClassName: 'text-3xl sm:text-4xl font-bold leading-tight', 
      fullScreenClassName: 'text-base sm:text-xl md:text-2xl lg:text-2xl xl:text-3xl leading-snug sm:leading-relaxed md:leading-relaxed', 
      fullScreenTitleClassName: 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl font-extrabold leading-tight' 
    },
    { 
      name: 'Extra Large', 
      className: 'text-xl sm:text-2xl md:text-3xl leading-relaxed', 
      titleClassName: 'text-3xl sm:text-4xl md:text-5xl font-bold leading-tight', 
      fullScreenClassName: 'text-lg sm:text-2xl md:text-2xl lg:text-3xl xl:text-4xl leading-snug sm:leading-relaxed md:leading-relaxed', 
      fullScreenTitleClassName: 'text-2xl sm:text-3xl md:text-5xl lg:text-6xl xl:text-7xl font-extrabold leading-tight tracking-tight' 
    },
];

const EMOJI_MAP: { [key: string]: string } = {
  // Activities / Verbs
  "hiking": "🥾", "hike": "🥾", "walking": "🚶", "walk": "🚶",
  "cycling": "🚴", "cycle": "🚴", "biking": "🚴", "bike": "🚲",
  "picnicking": "🧺", "picnic": "🧺", "playing": "🎮", "play": "🎮",
  "sports": "⚽", "sport": "⚽", "running": "🏃", "run": "🏃",
  "swimming": "🏊", "swim": "🏊", "camping": "⛺", "camp": "⛺",
  "climbing": "🧗", "climb": "🧗", "fishing": "🎣", "fish": "🐟",
  "reading": "📖", "read": "📖", "writing": "✍️", "write": "✍️",
  "learning": "🎓", "learn": "🎓", "teaching": "🏫", "teach": "🏫",
  "traveling": "✈️", "travel": "✈️", "cooking": "🍳", "cook": "🍳",
  "eating": "🍽️", "eat": "🍽️", "drinking": "🥤", "drink": "🥤",
  "singing": "🎤", "sing": "🎤", "dancing": "💃", "dance": "💃",
  // Nature / Places
  "nature": "🌲", "outdoors": "⛰️", "outdoor": "⛰️", "outside": "🏞️",
  "park": "🏞️", "parks": "🏞️", "forest": "🌳", "forests": "🌳",
  "beach": "🏖️", "beaches": "🏖️", "garden": "🏡", "gardens": "🏡",
  "mountain": "🏔️", "mountains": "🏔️", "river": "🏞️", "rivers": "🏞️",
  "lake": "🌊", "lakes": "🌊", "sea": "🌊", "ocean": "🌊",
  "sky": "🌌", "sun": "☀️", "moon": "🌙", "stars": "✨",
  "flower": "🌸", "flowers": "🌸", "tree": "🌲", "trees": "🌲",
  "rain": "🌧️", "snow": "❄️", "wind": "💨", "cloud": "☁️",
  // Common Objects (overlapping with our 80-item game dataset!)
  "refrigerator": "❄️", "fridge": "❄️", "toaster": "🍞", "clock": "⏰",
  "cabinet": "🗄️", "sink": "🚰", "window": "🪟", "microwave": "📻",
  "blender": "🥤", "pan": "🍳", "plate": "🍽️", "chair": "🪑",
  "plant": "🪴", "broom": "🧹", "trash": "🗑️", "mug": "☕",
  "apple": "🍎", "book": "📖", "lamp": "💡", "laptop": "💻",
  "keys": "🔑", "wallet": "👛", "shoes": "👞", "coat": "🧥",
  "hat": "🧢", "umbrella": "🌂", "backpack": "🎒", "glasses": "👓",
  "watch": "⌚", "camera": "📷", "headphones": "🎧", "teddy": "🧸",
  "guitar": "🎸", "soccer": "⚽", "basketball": "🏀", "tennis": "🎾",
  "pizza": "🍕", "burger": "🍔", "donut": "🍩", "icecream": "🍦",
  "cake": "🍰", "car": "🚗", "train": "🚂", "plane": "✈️",
  "boat": "⛵", "rocket": "🚀", "scissors": "✂️", "pencil": "✏️",
  "ruler": "📏", "globe": "🌍", "telescope": "🔭", "microscope": "🔬",
  "magnet": "🧲", "battery": "🔋", "bulb": "💡", "key": "🗝️",
  "lock": "🔒", "tools": "🛠️", "hammer": "🔨", "wrench": "🔧",
  "gear": "⚙️", "gem": "💎", "coin": "🪙", "money": "💵",
  "creditcard": "💳", "envelope": "✉️", "package": "📦", "gift": "🎁",
  "balloon": "🎈", "ribbon": "🎀", "trophy": "🏆", "medal": "🏅"
};

const getEmojiFallback = (text: string): string | null => {
  if (!text) return null;
  const clean = text.toLowerCase().trim();
  // Direct match
  if (EMOJI_MAP[clean]) return EMOJI_MAP[clean];
  
  // Try singularizing/removing plurals
  if (clean.endsWith('s') && EMOJI_MAP[clean.slice(0, -1)]) return EMOJI_MAP[clean.slice(0, -1)];
  if (clean.endsWith('ing')) {
    const root = clean.slice(0, -3);
    if (EMOJI_MAP[root]) return EMOJI_MAP[root];
    if (EMOJI_MAP[root + 'e']) return EMOJI_MAP[root + 'e']; // e.g. cycling -> cycle
  }
  
  // Word by word matching
  const words = clean.split(/\s+/);
  for (const w of words) {
    if (EMOJI_MAP[w]) return EMOJI_MAP[w];
    if (w.endsWith('s') && EMOJI_MAP[w.slice(0, -1)]) return EMOJI_MAP[w.slice(0, -1)];
  }

  const fallbackEmojis = ['🖼️', '🔎', '✨', '🌈', '📌'];
  return fallbackEmojis[Math.floor(Math.random() * fallbackEmojis.length)];
};

export type SlideTransitionEffect = 
  | 'slide'
  | 'cube3d'
  | 'zoom'
  | 'fade'
  | 'cardstack'
  | 'flip'
  | 'bouncy';

export interface TransitionOption {
  id: SlideTransitionEffect;
  name: string;
  icon: string;
  description: string;
}

export const SLIDE_TRANSITIONS: TransitionOption[] = [
  { id: 'slide', name: 'Smooth Slide', icon: '↔️', description: 'Clean linear horizontal slide' },
  { id: 'cube3d', name: '3D Cube Flip', icon: '🧊', description: '3D perspective rotation' },
  { id: 'zoom', name: 'Depth Zoom', icon: '🔍', description: 'Cinematic scale zoom' },
  { id: 'fade', name: 'Cross Dissolve', icon: '✨', description: 'Soft opacity cross-fade' },
  { id: 'cardstack', name: 'Card Stack', icon: '🎴', description: 'Elevated stacking cards' },
  { id: 'flip', name: '3D Page Flip', icon: '📖', description: 'Executive portfolio turn' },
  { id: 'bouncy', name: 'Spring Pop', icon: '⚡', description: 'Dynamic elastic bounce' },
];

function getSlideTransitionStyle(
  effect: SlideTransitionEffect,
  slideIndex: number,
  currentIndex: number, // 1-based (current)
  isFullscreen: boolean
): React.CSSProperties {
  // If currentIndex is not yet initialized (0), safely treat slide 0 as current active slide
  const effectiveCurrent = currentIndex <= 0 ? 1 : currentIndex;
  const activeIndex = effectiveCurrent - 1;
  const offset = slideIndex - activeIndex;
  const isCurrent = offset === 0;

  // Offscreen slides beyond adjacent should be completely hidden from layout/paint to preserve GPU memory on mobile
  if (isFullscreen && Math.abs(offset) > 1) {
    return {
      visibility: 'hidden',
      pointerEvents: 'none',
      opacity: 0,
    };
  }

  // Fullscreen mode: 100% GPU-safe transitions that NEVER drop raster tiles or clip on mobile
  if (isFullscreen) {
    switch (effect) {
      case 'fade': {
        return {
          opacity: isCurrent ? 1 : 0.05,
          pointerEvents: isCurrent ? 'auto' : 'none',
          transition: 'opacity 0.35s ease-in-out',
        };
      }
      case 'zoom': {
        return {
          opacity: isCurrent ? 1 : 0.1,
          pointerEvents: isCurrent ? 'auto' : 'none',
          transform: isCurrent ? 'scale(1)' : 'scale(0.96)',
          transition: 'opacity 0.35s ease, transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        };
      }
      case 'cardstack': {
        return {
          opacity: isCurrent ? 1 : 0.2,
          pointerEvents: isCurrent ? 'auto' : 'none',
          transform: isCurrent ? 'translateY(0)' : 'translateY(10px)',
          transition: 'opacity 0.35s ease, transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        };
      }
      case 'bouncy': {
        return {
          opacity: isCurrent ? 1 : 0.3,
          pointerEvents: isCurrent ? 'auto' : 'none',
          transform: isCurrent ? 'scale(1)' : 'scale(0.95)',
          transition: 'opacity 0.35s ease, transform 0.35s cubic-bezier(0.34, 1.35, 0.64, 1)',
        };
      }
      case 'cube3d':
      case 'flip': {
        return {
          opacity: isCurrent ? 1 : 0.2,
          pointerEvents: isCurrent ? 'auto' : 'none',
          transform: isCurrent ? 'scale(1)' : 'scale(0.96)',
          transition: 'opacity 0.35s ease, transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        };
      }
      case 'slide':
      default: {
        return {
          opacity: 1,
          visibility: 'visible',
          pointerEvents: isCurrent ? 'auto' : 'none',
        };
      }
    }
  }

  // Standard non-fullscreen mode: clearly visible transitions with rich depth and 0.65s duration
  switch (effect) {
    case 'cube3d': {
      const deg = isCurrent ? 0 : offset < 0 ? 30 : -30;
      return {
        transform: `perspective(1200px) rotateY(${deg}deg) scale(${isCurrent ? 1 : 0.92}) translateZ(${isCurrent ? '0px' : '-80px'})`,
        opacity: 1,
        transition: 'all 0.65s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
    case 'zoom': {
      const scale = isCurrent ? 1 : offset < 0 ? 1.08 : 0.88;
      return {
        transform: `scale(${scale})`,
        opacity: 1,
        transition: 'all 0.65s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
    case 'fade': {
      return {
        opacity: isCurrent ? 1 : 0.4,
        transform: isCurrent ? 'scale(1)' : 'scale(0.94)',
        transition: 'all 0.65s cubic-bezier(0.2, 0.8, 0.2, 1)',
      };
    }
    case 'cardstack': {
      const y = isCurrent ? 0 : offset < 0 ? -28 : 28;
      return {
        transform: `translateY(${y}px) scale(${isCurrent ? 1 : 0.90})`,
        opacity: 1,
        transition: 'all 0.65s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
    case 'flip': {
      const deg = isCurrent ? 0 : offset < 0 ? 40 : -40;
      return {
        transform: `perspective(1200px) rotateY(${deg}deg) scale(${isCurrent ? 1 : 0.90})`,
        opacity: 1,
        transition: 'all 0.65s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
    case 'bouncy': {
      return {
        transform: isCurrent ? 'scale(1)' : 'scale(0.86)',
        opacity: 1,
        transition: 'all 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
      };
    }
    case 'slide':
    default: {
      return {
        transform: isCurrent ? 'scale(1)' : 'scale(0.95)',
        opacity: 1,
        transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
  }
}

const fullscreenKeyframeStyles = `
@keyframes fsSlideInNext {
  from { transform: translate3d(100%, 0, 0); }
  to { transform: translate3d(0, 0, 0); }
}
@keyframes fsSlideOutNext {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-100%, 0, 0); }
}
@keyframes fsSlideInPrev {
  from { transform: translate3d(-100%, 0, 0); }
  to { transform: translate3d(0, 0, 0); }
}
@keyframes fsSlideOutPrev {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(100%, 0, 0); }
}
@keyframes fsFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes fsFadeOut {
  from { opacity: 1; }
  to { opacity: 0; }
}
@keyframes fsZoomInNext {
  from { transform: scale(0.92); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
@keyframes fsZoomOutNext {
  from { transform: scale(1); opacity: 1; }
  to { transform: scale(1.08); opacity: 0; }
}
@keyframes fsZoomInPrev {
  from { transform: scale(1.08); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
@keyframes fsZoomOutPrev {
  from { transform: scale(1); opacity: 1; }
  to { transform: scale(0.92); opacity: 0; }
}
@keyframes fsCardInNext {
  from { transform: translate3d(0, 40px, 0) scale(0.96); opacity: 0; }
  to { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
}
@keyframes fsCardOutNext {
  from { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
  to { transform: translate3d(0, -30px, 0) scale(0.96); opacity: 0; }
}
@keyframes fsCardInPrev {
  from { transform: translate3d(0, -40px, 0) scale(0.96); opacity: 0; }
  to { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
}
@keyframes fsCardOutPrev {
  from { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
  to { transform: translate3d(0, 30px, 0) scale(0.96); opacity: 0; }
}
@keyframes fsBouncyInNext {
  from { transform: translate3d(100%, 0, 0); }
  to { transform: translate3d(0, 0, 0); }
}
@keyframes fsBouncyOutNext {
  from { transform: translate3d(0, 0, 0); opacity: 1; }
  to { transform: translate3d(-40%, 0, 0) scale(0.95); opacity: 0; }
}
@keyframes fsBouncyInPrev {
  from { transform: translate3d(-100%, 0, 0); }
  to { transform: translate3d(0, 0, 0); }
}
@keyframes fsBouncyOutPrev {
  from { transform: translate3d(0, 0, 0); opacity: 1; }
  to { transform: translate3d(40%, 0, 0) scale(0.95); opacity: 0; }
}
@keyframes fsFlipInNext {
  from { transform: perspective(1000px) rotateY(25deg) scale(0.95); opacity: 0; }
  to { transform: perspective(1000px) rotateY(0deg) scale(1); opacity: 1; }
}
@keyframes fsFlipOutNext {
  from { transform: perspective(1000px) rotateY(0deg) scale(1); opacity: 1; }
  to { transform: perspective(1000px) rotateY(-25deg) scale(0.95); opacity: 0; }
}
@keyframes fsFlipInPrev {
  from { transform: perspective(1000px) rotateY(-25deg) scale(0.95); opacity: 0; }
  to { transform: perspective(1000px) rotateY(0deg) scale(1); opacity: 1; }
}
@keyframes fsFlipOutPrev {
  from { transform: perspective(1000px) rotateY(0deg) scale(1); opacity: 1; }
  to { transform: perspective(1000px) rotateY(25deg) scale(0.95); opacity: 0; }
}
@keyframes fsCubeInNext {
  from { transform: perspective(1000px) rotateY(30deg) translate3d(20%, 0, -40px); opacity: 0; }
  to { transform: perspective(1000px) rotateY(0deg) translate3d(0, 0, 0); opacity: 1; }
}
@keyframes fsCubeOutNext {
  from { transform: perspective(1000px) rotateY(0deg) translate3d(0, 0, 0); opacity: 1; }
  to { transform: perspective(1000px) rotateY(-30deg) translate3d(-20%, 0, -40px); opacity: 0; }
}
@keyframes fsCubeInPrev {
  from { transform: perspective(1000px) rotateY(-30deg) translate3d(-20%, 0, -40px); opacity: 0; }
  to { transform: perspective(1000px) rotateY(0deg) translate3d(0, 0, 0); opacity: 1; }
}
@keyframes fsCubeOutPrev {
  from { transform: perspective(1000px) rotateY(0deg) translate3d(0, 0, 0); opacity: 1; }
  to { transform: perspective(1000px) rotateY(30deg) translate3d(20%, 0, -40px); opacity: 0; }
}
`;

function getFullscreenSlideAnimationStyle(
  effect: SlideTransitionEffect,
  isIncoming: boolean,
  isExiting: boolean,
  direction: 'next' | 'prev' | null
): React.CSSProperties {
  if (!isIncoming && !isExiting) {
    return {
      position: 'relative',
      width: '100%',
      height: '100%',
      zIndex: 10,
    };
  }

  const dir = direction || 'next';
  const duration = '0.32s';
  const timing = 'cubic-bezier(0.16, 1, 0.3, 1)';

  let animationName = '';

  switch (effect) {
    case 'fade':
      animationName = isIncoming ? 'fsFadeIn' : 'fsFadeOut';
      break;
    case 'zoom':
      animationName = isIncoming 
        ? (dir === 'next' ? 'fsZoomInNext' : 'fsZoomInPrev') 
        : (dir === 'next' ? 'fsZoomOutNext' : 'fsZoomOutPrev');
      break;
    case 'cardstack':
      animationName = isIncoming 
        ? (dir === 'next' ? 'fsCardInNext' : 'fsCardInPrev') 
        : (dir === 'next' ? 'fsCardOutNext' : 'fsCardOutPrev');
      break;
    case 'bouncy':
      animationName = isIncoming 
        ? (dir === 'next' ? 'fsBouncyInNext' : 'fsBouncyInPrev') 
        : (dir === 'next' ? 'fsBouncyOutNext' : 'fsBouncyOutPrev');
      break;
    case 'flip':
      animationName = isIncoming 
        ? (dir === 'next' ? 'fsFlipInNext' : 'fsFlipInPrev') 
        : (dir === 'next' ? 'fsFlipOutNext' : 'fsFlipOutPrev');
      break;
    case 'cube3d':
      animationName = isIncoming 
        ? (dir === 'next' ? 'fsCubeInNext' : 'fsCubeInPrev') 
        : (dir === 'next' ? 'fsCubeOutNext' : 'fsCubeOutPrev');
      break;
    case 'slide':
    default:
      animationName = isIncoming 
        ? (dir === 'next' ? 'fsSlideInNext' : 'fsSlideInPrev') 
        : (dir === 'next' ? 'fsSlideOutNext' : 'fsSlideOutPrev');
      break;
  }

  return {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    zIndex: isIncoming ? 20 : 10,
    pointerEvents: isIncoming ? 'auto' : 'none',
    animation: `${animationName} ${duration} ${timing} forwards`,
    willChange: 'transform, opacity',
  };
}

const ACTIVE_PRESENTATION_STORAGE_KEY = 'lingoland_active_presentation_v1';

interface ActivePresentationSession {
  presentation: GeneratePresentationOutput;
  editableTitle: string;
  editableSlides: { title: string; content: string[] }[];
  slidePhotos: { [key: number]: string };
  theme: string;
  fontFamily: string;
  fontSize: typeof fontSizes[0];
  align: 'left' | 'center';
  slideTransition?: SlideTransitionEffect;
  activeDbId: string | null;
  coveredTexts?: { [slideIndex: number]: string[] };
  revealedTexts?: { [slideIndex: number]: string[] };
  slideDrawings?: { [slideIndex: number]: DrawingStroke[] };
  savedAt: string;
}

export interface DrawingPoint {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
}

export interface DrawingStroke {
  points: DrawingPoint[];
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  size: number;
}

const MARKER_COLORS = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Yellow', hex: '#facc15' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Black', hex: '#0f172a' },
];

const MARKER_THICKNESSES = [
  { label: 'Fine', value: 3, dotSize: 'w-1.5 h-1.5' },
  { label: 'Medium', value: 6, dotSize: 'w-2.5 h-2.5' },
  { label: 'Thick', value: 12, dotSize: 'w-3.5 h-3.5' },
  { label: 'Marker', value: 24, dotSize: 'w-5 h-5' },
];

interface SlideAnnotationCanvasProps {
  slideIndex: number;
  isActive: boolean;
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  size: number;
  strokes: DrawingStroke[];
  onAddStroke: (stroke: DrawingStroke) => void;
}

function SlideAnnotationCanvas({
  slideIndex,
  isActive,
  tool,
  color,
  size,
  strokes,
  onAddStroke,
}: SlideAnnotationCanvasProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const isDrawingRef = React.useRef(false);
  const currentPointsRef = React.useRef<DrawingPoint[]>([]);

  // Redraw all committed strokes on the canvas
  const renderStrokes = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.resetTransform();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const w = rect.width;
    const h = rect.height;

    strokes.forEach((stroke) => {
      const pts = stroke.points;
      if (!pts || pts.length === 0) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = stroke.size;
        ctx.strokeStyle = '#000000';
      } else if (stroke.tool === 'highlighter') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.size * 2.2;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.size;
      }

      ctx.beginPath();
      const startX = pts[0].x * w;
      const startY = pts[0].y * h;
      ctx.moveTo(startX, startY);

      if (pts.length === 1) {
        ctx.arc(startX, startY, (stroke.tool === 'highlighter' ? stroke.size * 1.1 : stroke.size) / 2, 0, Math.PI * 2);
        ctx.fillStyle = stroke.tool === 'eraser' ? '#000000' : stroke.color;
        ctx.fill();
      } else {
        for (let i = 1; i < pts.length; i++) {
          const midX = ((pts[i - 1].x + pts[i].x) / 2) * w;
          const midY = ((pts[i - 1].y + pts[i].y) / 2) * h;
          ctx.quadraticCurveTo(pts[i - 1].x * w, pts[i - 1].y * h, midX, midY);
        }
        ctx.lineTo(pts[pts.length - 1].x * w, pts[pts.length - 1].y * h);
        ctx.stroke();
      }
      ctx.restore();
    });
  }, [strokes]);

  // Sync canvas size on mount, resize, and when strokes change
  React.useEffect(() => {
    if (!isActive && (!strokes || strokes.length === 0)) return;

    renderStrokes();

    const canvas = canvasRef.current;
    if (!canvas) return;

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        renderStrokes();
      });
      resizeObserver.observe(canvas);
    }

    return () => {
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [renderStrokes, isActive, strokes]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isActive) return;
    e.preventDefault();
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    isDrawingRef.current = true;

    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    currentPointsRef.current = [{ x, y }];

    // Draw single dot immediately
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      ctx.save();
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x * rect.width, y * rect.height, size / 2, 0, Math.PI * 2);
        ctx.fillStyle = '#000000';
        ctx.fill();
      } else if (tool === 'highlighter') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(x * rect.width, y * rect.height, (size * 2.2) / 2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1.0;
        ctx.beginPath();
        ctx.arc(x * rect.width, y * rect.height, size / 2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isActive || !isDrawingRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    const pts = currentPointsRef.current;
    pts.push({ x, y });

    // Draw segment in real-time
    const ctx = canvas.getContext('2d');
    if (ctx && pts.length >= 2) {
      const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      ctx.save();
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = size;
        ctx.strokeStyle = '#000000';
      } else if (tool === 'highlighter') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = color;
        ctx.lineWidth = size * 2.2;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
      }

      ctx.beginPath();
      const prevPt = pts[pts.length - 2];
      ctx.moveTo(prevPt.x * rect.width, prevPt.y * rect.height);
      ctx.lineTo(x * rect.width, y * rect.height);
      ctx.stroke();
      ctx.restore();
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isActive || !isDrawingRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (canvas) {
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
    }
    isDrawingRef.current = false;

    if (currentPointsRef.current.length > 0) {
      onAddStroke({
        points: [...currentPointsRef.current],
        tool,
        color,
        size,
      });
      currentPointsRef.current = [];
    }
  };

  if (!isActive && (!strokes || strokes.length === 0)) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      className={cn(
        "absolute inset-0 w-full h-full z-15 touch-none select-none rounded-xl",
        isActive
          ? "cursor-crosshair pointer-events-auto"
          : "pointer-events-none"
      )}
    />
  );
}

export function PresentationForm() {
  // Authentication & DB
  const { user, isGuest, isLoading: isAuthLoading } = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const isRestoredRef = React.useRef(false);

  // Outlines States
  const [presentation, setPresentation] = React.useState<GeneratePresentationOutput | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [api, setApi] = React.useState<CarouselApi>();
  const [current, setCurrent] = React.useState(0);
  const [count, setCount] = React.useState(0);
  const presentationContainerRef = React.useRef<HTMLDivElement>(null);

  // Visual search states
  const [selectionText, setSelectionText] = React.useState("");
  const [selectionCoords, setSelectionCoords] = React.useState<{ x: number; y: number } | null>(null);
  const [showPill, setShowPill] = React.useState(false);
  const [searchImage, setSearchImage] = React.useState<string | null>(null);
  const [searchImageThumbnail, setSearchImageThumbnail] = React.useState<string | null>(null);
  const [searchImageEngine, setSearchImageEngine] = React.useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = React.useState(false);
  const [showImageModal, setShowImageModal] = React.useState(false);
  const [imageSearchError, setImageSearchError] = React.useState<string | null>(null);
  // Image picker states (fullscreen mode)
  const [pickerImages, setPickerImages] = React.useState<Array<{ url: string; thumb?: string; engine: string; title: string }>>([]);
  const [selectedPickerImage, setSelectedPickerImage] = React.useState<string | null>(null);
  const [isLoadingPicker, setIsLoadingPicker] = React.useState(false);

  // Document uploading & parser states
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [uploadedText, setUploadedText] = React.useState<string | null>(null);
  const [isParsing, setIsParsing] = React.useState(false);

  // New visual and animation control options
  const [insertPhotos, setInsertPhotos] = React.useState(true);
  const [photoSource, setPhotoSource] = React.useState<'google' | 'bing' | 'pinterest' | 'unsplash'>('google');
  const [enable3D, setEnable3D] = React.useState(true);
  const [slidePhotos, setSlidePhotos] = React.useState<{ [key: number]: string }>({});
  const [isDownloadingPptx, setIsDownloadingPptx] = React.useState(false);
  const [brokenSlideImages, setBrokenSlideImages] = React.useState<{ [key: number]: boolean }>({});
  const [regeneratingSlide, setRegeneratingSlide] = React.useState<{ [key: number]: boolean }>({});
  const [targetSlideIndex, setTargetSlideIndex] = React.useState<number | null>(null);

  // Split-screen Visual Search sidebar states
  const [showSplitSearch, setShowSplitSearch] = React.useState(false);
  const [splitQuery, setSplitQuery] = React.useState("");
  const [splitImages, setSplitImages] = React.useState<Array<{ url: string; thumb?: string; engine: string; title: string }>>([]);
  const [splitWebResults, setSplitWebResults] = React.useState<Array<{ title: string; snippet: string; url: string }>>([]);
  const [splitVideos, setSplitVideos] = React.useState<Array<{ title: string; duration: string; channel: string; url: string; thumb: string; embedUrl?: string; views?: string }>>([]);
  const [isLoadingSplit, setIsLoadingSplit] = React.useState(false);
  const [activeSplitTab, setActiveSplitTab] = React.useState("IMAGES");
  const [activeSplitSource, setActiveSplitSource] = React.useState<string>("google");

  // "View Clearly" Text Lightbox/Viewer states
  const [showTextModal, setShowTextModal] = React.useState(false);
  const [selectedTextTitle, setSelectedTextTitle] = React.useState("");
  const [selectedTextContent, setSelectedTextContent] = React.useState("");
  const [selectedTextUrl, setSelectedTextUrl] = React.useState("");
  const [textZoomScale, setTextZoomScale] = React.useState(1.2); // default zoom scale

  // Video Lightbox Player states
  const [showVideoLightbox, setShowVideoLightbox] = React.useState(false);
  const [activeVideoUrl, setActiveVideoUrl] = React.useState<string | null>(null);
  const [activeVideoTitle, setActiveVideoTitle] = React.useState<string | null>(null);

  // Language & Preset Topics states
  const [presentationLanguage, setPresentationLanguage] = React.useState<'en' | 'th'>('en');
  const [topicSearchTerm, setTopicSearchTerm] = React.useState('');
  const [activeCategoryTab, setActiveCategoryTab] = React.useState<'all' | 'school' | 'business' | 'other'>('all');

  // Presentation Cover & Reveal states
  const [coveredTexts, setCoveredTexts] = React.useState<{ [slideIndex: number]: string[] }>({});
  const [revealedTexts, setRevealedTexts] = React.useState<{ [slideIndex: number]: string[] }>({});

  // Zoom and pan states for searchImage
  const [zoomScale, setZoomScale] = React.useState(1);
  const [transformOrigin, setTransformOrigin] = React.useState("center center");
  const [panOffset, setPanOffset] = React.useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = React.useState(false);
  const [panStart, setPanStart] = React.useState({ x: 0, y: 0 });

  const handlePan = (direction: 'up' | 'down' | 'left' | 'right') => {
    const step = 60;
    setPanOffset(prev => {
      switch (direction) {
        case 'up': return { ...prev, y: prev.y - step };
        case 'down': return { ...prev, y: prev.y + step };
        case 'left': return { ...prev, x: prev.x - step };
        case 'right': return { ...prev, x: prev.x + step };
      }
    });
  };

  React.useEffect(() => {
    if (zoomScale <= 1) {
      setPanOffset({ x: 0, y: 0 });
    }
  }, [zoomScale]);

  // Slide Generated Pictures Zoom, Pan & Fit Mode states
  const [slideImageZooms, setSlideImageZooms] = React.useState<{ [key: number]: number }>({});
  const [slideImagePans, setSlideImagePans] = React.useState<{ [key: number]: { x: number; y: number } }>({});
  const [slideImageFitModes, setSlideImageFitModes] = React.useState<{ [key: number]: 'contain' | 'cover' | 'fill' }>({});
  const [activeLightboxImage, setActiveLightboxImage] = React.useState<{ url: string; title: string; index: number } | null>(null);
  const [isLightboxError, setIsLightboxError] = React.useState(false);
  const [lightboxZoom, setLightboxZoom] = React.useState(1);
  const [lightboxPan, setLightboxPan] = React.useState({ x: 0, y: 0 });
  const [isDraggingSlide, setIsDraggingSlide] = React.useState(false);
  const slideDragStartRef = React.useRef<{ x: number; y: number; panX: number; panY: number; index: number }>({ x: 0, y: 0, panX: 0, panY: 0, index: 0 });

  // Digital Marker / Pen Whiteboard states
  const [activeDrawSlideIndex, setActiveDrawSlideIndex] = React.useState<number | null>(null);
  const [drawingTool, setDrawingTool] = React.useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [drawingColor, setDrawingColor] = React.useState<string>('#ef4444');
  const [drawingThickness, setDrawingThickness] = React.useState<number>(6);
  const [slideDrawings, setSlideDrawings] = React.useState<{ [key: number]: DrawingStroke[] }>({});
  const [isDrawToolbarCollapsed, setIsDrawToolbarCollapsed] = React.useState<boolean>(false);
  const [autoHideDrawToolbar, setAutoHideDrawToolbar] = React.useState<boolean>(false);

  const handleUndoDrawing = (slideIdx: number) => {
    setSlideDrawings(prev => {
      const list = prev[slideIdx] || [];
      if (list.length === 0) return prev;
      return { ...prev, [slideIdx]: list.slice(0, -1) };
    });
  };

  const handleClearDrawings = (slideIdx: number) => {
    setSlideDrawings(prev => ({ ...prev, [slideIdx]: [] }));
    toast({
      title: "Annotations Cleared 🧹",
      description: `All marker annotations on Slide ${slideIdx + 1} were erased.`
    });
  };

  const handleSlideImageMouseDown = (index: number, e: React.MouseEvent) => {
    if (activeDrawSlideIndex === index) return;
    const currentZoom = slideImageZooms[index] || 1;
    if (currentZoom <= 1) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingSlide(true);
    const currentPan = slideImagePans[index] || { x: 0, y: 0 };
    slideDragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: currentPan.x,
      panY: currentPan.y,
      index,
    };
  };

  const handleSlideImageMouseMove = (index: number, e: React.MouseEvent) => {
    if (!isDraggingSlide || slideDragStartRef.current.index !== index) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = e.clientX - slideDragStartRef.current.x;
    const dy = e.clientY - slideDragStartRef.current.y;
    setSlideImagePans(prev => ({
      ...prev,
      [index]: {
        x: slideDragStartRef.current.panX + dx,
        y: slideDragStartRef.current.panY + dy,
      }
    }));
  };

  const handleSlideImageMouseUp = () => {
    if (isDraggingSlide) {
      setIsDraggingSlide(false);
    }
  };

  const handleSlideImageTouchStart = (index: number, e: React.TouchEvent) => {
    if (activeDrawSlideIndex === index) return;
    const currentZoom = slideImageZooms[index] || 1;
    if (currentZoom <= 1 || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setIsDraggingSlide(true);
    const currentPan = slideImagePans[index] || { x: 0, y: 0 };
    slideDragStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      panX: currentPan.x,
      panY: currentPan.y,
      index,
    };
  };

  const handleSlideImageTouchMove = (index: number, e: React.TouchEvent) => {
    if (activeDrawSlideIndex === index || !isDraggingSlide || slideDragStartRef.current.index !== index || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - slideDragStartRef.current.x;
    const dy = touch.clientY - slideDragStartRef.current.y;
    setSlideImagePans(prev => ({
      ...prev,
      [index]: {
        x: slideDragStartRef.current.panX + dx,
        y: slideDragStartRef.current.panY + dy,
      }
    }));
  };

  const handleSlideImageWheel = (index: number, e: React.WheelEvent) => {
    if (activeDrawSlideIndex === index) return;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setSlideImageZooms(prev => {
        const current = prev[index] || 1;
        const next = Math.min(3.5, Math.max(0.6, parseFloat((current + delta).toFixed(2))));
        return { ...prev, [index]: next };
      });
    }
  };

  const handleZoomSlideImage = (index: number, direction: 'in' | 'out' | 'reset') => {
    if (direction === 'reset') {
      setSlideImageZooms(prev => ({ ...prev, [index]: 1 }));
      setSlideImagePans(prev => ({ ...prev, [index]: { x: 0, y: 0 } }));
      return;
    }
    setSlideImageZooms(prev => {
      const current = prev[index] || 1;
      const step = 0.25;
      const next = direction === 'in' ? Math.min(3.5, current + step) : Math.max(0.6, current - step);
      return { ...prev, [index]: parseFloat(next.toFixed(2)) };
    });
  };

  const toggleSlideImageFitMode = (index: number) => {
    setSlideImageFitModes(prev => {
      const current = prev[index] || 'contain';
      const next = current === 'contain' ? 'cover' : 'contain';
      return { ...prev, [index]: next };
    });
  };

  // Collapsible Presentation Tips Guide state
  const [showTips, setShowTips] = React.useState(false);

  const toggleRevealText = (slideIdx: number, text: string) => {
    const lowerText = text.toLowerCase();
    setRevealedTexts(prev => {
      const list = prev[slideIdx] || [];
      if (list.includes(lowerText)) {
        return { ...prev, [slideIdx]: list.filter(t => t !== lowerText) };
      } else {
        return { ...prev, [slideIdx]: [...list, lowerText] };
      }
    });
  };

  const handleCoverText = (text: string) => {
    const slideIdx = api ? api.selectedScrollSnap() : (current > 0 ? current - 1 : 0);
    const cleanText = text.trim();
    if (!cleanText) return;
    const lowerText = cleanText.toLowerCase();
    
    setCoveredTexts(prev => {
      const list = prev[slideIdx] || [];
      if (!list.includes(lowerText)) {
        return { ...prev, [slideIdx]: [...list, lowerText] };
      }
      return prev;
    });
    
    setShowPill(false);
    if (typeof window !== 'undefined' && window.getSelection) {
      window.getSelection()?.removeAllRanges();
    }
    
    toast({
      title: "Cover Effect Applied 🫣",
      description: `"${cleanText}" is now covered on Slide ${slideIdx + 1}. Click to reveal!`
    });
  };

  // Styling outlines states
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [theme, setTheme] = React.useState(themes.find(t => t.name === 'Midnight Glassmorphic')?.className || themes[5].className);
  const [fontFamily, setFontFamily] = React.useState(fontFamilies[0].className);
  const [fontSize, setFontSize] = React.useState(fontSizes[3]); // Default to Extra Large
  const [align, setAlign] = React.useState<'left' | 'center'>('left');
  const [slideTransition, setSlideTransition] = React.useState<SlideTransitionEffect>('slide');

  // Resolved active theme & contrast helper
  const isThemeExplicitlyLight = theme.includes('bg-white') || theme.includes('bg-[#fdfbf7]') || theme.includes('bg-amber-100') || theme.includes('bg-[#fef3c7]') || theme.includes('bg-[#f8f9fa]') || theme.includes('bg-gradient-to-br from-slate-100');
  const currentThemeObj = React.useMemo(() => {
    const found = themes.find(t => t.className === theme || t.name === theme || (t.className && theme.includes(t.className.split(' ')[0])));
    if (found) return found;
    return isThemeExplicitlyLight ? themes[0] : themes[5];
  }, [theme, isThemeExplicitlyLight]);
  const isThemeDark = currentThemeObj ? currentThemeObj.isDark : !isThemeExplicitlyLight;
  const isThemeLight = !isThemeDark;

  const activeFullscreenBg = React.useMemo(() => {
    if (isThemeLight) {
      if (currentThemeObj && !currentThemeObj.isDark && currentThemeObj.bgFullScreen) {
        return currentThemeObj.bgFullScreen;
      }
      return "bg-[#fdfbf7] text-stone-900";
    }
    return currentThemeObj?.bgFullScreen || "bg-slate-950 text-white";
  }, [currentThemeObj, isThemeLight]);

  // Slide words reveal states
  const [visibleWordCounts, setVisibleWordCounts] = React.useState<{ [key: number]: number }>({});
  const allWordsOnSlide = React.useRef<{ [key: number]: string[] }>({});

  // DB Library states (using pre-approved root user document arrays)
  const [dbFolders, setDbFolders] = React.useState<DbFolder[]>([]);
  const [dbPresentations, setDbPresentations] = React.useState<DbPresentation[]>([]);
  const [expandedFolders, setExpandedFolders] = React.useState<string[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [activeDbId, setActiveDbId] = React.useState<string | null>(null);
  const [isSavingDb, setIsSavingDb] = React.useState(false);

  // Editing mode states
  const [isEditMode, setIsEditMode] = React.useState(false);
  const [editableTitle, setEditableTitle] = React.useState("");
  const [editableSlides, setEditableSlides] = React.useState<{ title: string; content: string[] }[]>([]);

  // Modals / Dropdowns
  const [showFolderInput, setShowFolderInput] = React.useState(false);
  const [folderName, setFolderName] = React.useState("");
  const [movingPresId, setMovingPresId] = React.useState<string | null>(null);

  // Standard Hook Form
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      topic: '',
      slideCount: 5,
    },
  });

  // Helper to remove any undefined fields before sending to Firestore
  const sanitizeForFirestore = <T,>(data: T): T => {
    return JSON.parse(
      JSON.stringify(data, (key, value) => {
        if (value === undefined) return null;
        return value;
      })
    );
  };

  // Load Library from LocalStorage, Firestore Root User Document, and Subcollection in real-time
  React.useEffect(() => {
    if (!user || isGuest || !firestore) return;

    const storageKey = `lingoland_presentations_cache_${user.uid}`;
    // 1. Immediately populate from local cache if present so library is instant
    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDbPresentations(parsed);
        }
      }
    } catch (_) {}

    let subcollectionList: DbPresentation[] = [];
    let rootDocList: DbPresentation[] = [];

    const mergeAndSetPresentations = () => {
      const map = new Map<string, DbPresentation>();
      // First root doc presentations (legacy)
      rootDocList.forEach(p => { if (p && p.id) map.set(p.id, p); });
      // Subcollection takes priority (latest/unlimited)
      subcollectionList.forEach(p => { if (p && p.id) map.set(p.id, p); });
      const merged = Array.from(map.values()).sort((a, b) => 
        (new Date(b.updatedAt || b.createdAt || 0).getTime()) - (new Date(a.updatedAt || a.createdAt || 0).getTime())
      );
      setDbPresentations(merged);
      try {
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch (_) {}
    };

    // 2. Listen to root user document (for folders and legacy savedPresentations)
    const userDocRef = doc(firestore, `users/${user.uid}`);
    const unsubRoot = onSnapshot(userDocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        rootDocList = (data.savedPresentations || []).filter((p: any) => p && p.id);
        const folders = data.savedPresentationFolders || [];
        setDbFolders(folders);
        mergeAndSetPresentations();
      }
    }, (err) => {
      console.warn("User doc library snapshot error:", err);
    });

    // 3. Listen to subcollection `users/${user.uid}/presentations` (unlimited outlines)
    const subColRef = collection(firestore, `users/${user.uid}/presentations`);
    const unsubSub = onSnapshot(subColRef, (snap) => {
      subcollectionList = snap.docs.map(d => ({
        id: d.id,
        ...d.data()
      } as DbPresentation));
      mergeAndSetPresentations();
    }, (err) => {
      console.warn("Subcollection presentations snapshot error:", err);
    });

    return () => {
      unsubRoot();
      unsubSub();
    };
  }, [user, isGuest, firestore]);

  // Sync loaded DB presentation to styling controls and editor
  const loadDbPresentation = (pres: DbPresentation) => {
    setActiveDbId(pres.id);
    setPresentation({
      title: pres.title,
      slides: pres.slides
    });
    setEditableTitle(pres.title);
    setEditableSlides(JSON.parse(JSON.stringify(pres.slides))); // deep clone

    if (pres.theme) setTheme(pres.theme);
    if (pres.fontFamily) setFontFamily(pres.fontFamily);
    if (pres.fontSize) setFontSize(pres.fontSize);
    if (pres.align) setAlign(pres.align);
    if (pres.slideTransition) setSlideTransition(pres.slideTransition);

    // Restore saved slide photos & drawings
    const photos: { [key: number]: string } = {};
    const drawings: { [key: number]: DrawingStroke[] } = {};
    pres.slides.forEach((slide: any, idx: number) => {
      if (slide.photoUrl) {
        photos[idx] = slide.photoUrl;
      }
      if (slide.drawings && Array.isArray(slide.drawings)) {
        drawings[idx] = slide.drawings;
      }
    });
    setSlidePhotos(photos);
    setSlideDrawings(drawings);

    setIsEditMode(false);

    // Setup word animation visible counts for loaded slides
    setupWordAnimation(pres.slides);

    toast({
      title: "Loaded Outline",
      description: `Loaded outline "${pres.title}" from library.`
    });
  };

  // Sync presentation and reveal all words on all slides so newly edited/added text is 100% visible immediately
  const applyEditedSlidesAndReveal = React.useCallback((newSlides: { title: string; content: string[] }[], newTitle?: string) => {
    const finalTitle = newTitle || editableTitle || presentation?.title || '';
    setPresentation(prev => prev ? ({ ...prev, title: finalTitle, slides: newSlides }) : null);

    const newCounts: { [key: number]: number } = {};
    const newWords: { [key: number]: string[] } = {};
    (newSlides || []).forEach((slide, idx) => {
      const words = (slide.content || []).flatMap(p => p.split(' '));
      newWords[idx] = words;
      newCounts[idx] = words.length; // Reveal all words so new text appears immediately!
    });
    allWordsOnSlide.current = newWords;
    setVisibleWordCounts(prev => ({ ...prev, ...newCounts }));
  }, [editableTitle, presentation?.title]);

  const handleAddNewSlide = () => {
    const currentSlides = editableSlides.length > 0 
      ? [...editableSlides] 
      : JSON.parse(JSON.stringify(presentation?.slides || []));
    const newSlideNumber = currentSlides.length + 1;
    const newSlide = {
      title: `Slide ${newSlideNumber}: New Topic`,
      content: ["New slide point outline statement."]
    };
    const updated = [...currentSlides, newSlide];
    setEditableSlides(updated);
    
    // Also reveal words for the new slide
    allWordsOnSlide.current[updated.length - 1] = ["New", "slide", "point", "outline", "statement."];
    setVisibleWordCounts(prev => ({
      ...prev,
      [updated.length - 1]: 5
    }));

    setTimeout(() => {
      if (api) {
        api.reInit();
        api.scrollTo(updated.length - 1);
      }
    }, 80);

    toast({
      title: "New Slide Added 📄",
      description: `Added Slide ${newSlideNumber}. You can now customize its text!`
    });
  };

  // Save changes to Firestore User Document & Subcollection
  const handleSaveToDb = async () => {
    if (!user || isGuest || !firestore || !presentation) return;
    setIsSavingDb(true);

    try {
      const baseSlides = isEditMode ? (editableSlides.length > 0 ? editableSlides : presentation.slides) : presentation.slides;
      // Inject slide-specific photos, 3D object styles, and digital marker drawings cleanly without undefined values
      const slidesData = baseSlides.map((slide, idx) => {
        const slideItem: any = {
          title: slide.title || '',
          content: Array.isArray(slide.content) ? slide.content : [],
        };
        const photo = slidePhotos[idx] || (slide as any).photoUrl;
        if (photo) slideItem.photoUrl = photo;
        const style3D = (slide as any).threeDObjectStyle;
        if (style3D) slideItem.threeDObjectStyle = style3D;
        const drawings = slideDrawings[idx] || (slide as any).drawings;
        if (drawings && drawings.length > 0) slideItem.drawings = drawings;
        return slideItem;
      });

      const titleData = isEditMode ? (editableTitle || presentation.title) : presentation.title;
      let updatedList = [...dbPresentations];
      let docId = activeDbId;
      let targetFolderId: string | null = null;

      if (activeDbId) {
        // Update existing presentation
        const existing = updatedList.find(p => p.id === activeDbId);
        targetFolderId = existing?.folderId || null;
        const updatedPres: DbPresentation = {
          id: activeDbId,
          title: titleData,
          slides: slidesData,
          folderId: targetFolderId,
          theme,
          fontFamily,
          fontSize,
          align,
          slideTransition,
          createdAt: existing?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        updatedList = updatedList.map(p => p.id === activeDbId ? updatedPres : p);
        
        // Optimistically update React state immediately
        setDbPresentations(updatedList);
        applyEditedSlidesAndReveal(slidesData, titleData);

        // 1. Save to dedicated subcollection (unlimited storage)
        const subDocRef = doc(firestore, `users/${user.uid}/presentations/${activeDbId}`);
        await setDoc(subDocRef, sanitizeForFirestore(updatedPres), { merge: true });

        // 2. Also keep root user document synchronized
        try {
          const userDocRef = doc(firestore, `users/${user.uid}`);
          await setDoc(userDocRef, { savedPresentations: sanitizeForFirestore(updatedList) }, { merge: true });
        } catch (rootErr) {
          console.warn("Root doc sync skipped:", rootErr);
        }

        // 3. Cache locally
        try {
          localStorage.setItem(`lingoland_presentations_cache_${user.uid}`, JSON.stringify(updatedList));
        } catch (_) {}

        setIsEditMode(false);
        toast({
          title: "Outline Saved ✅",
          description: `Successfully updated "${titleData}" in your Library.`
        });
      } else {
        // Create new presentation with a unique ID
        const newId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
        const newPres: DbPresentation = {
          id: newId,
          title: titleData,
          slides: slidesData,
          folderId: null,
          theme,
          fontFamily,
          fontSize,
          align,
          slideTransition,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        updatedList = [newPres, ...updatedList];
        docId = newId;
        setActiveDbId(newId);

        // Optimistically update React state immediately so it appears on the left panel!
        setDbPresentations(updatedList);
        applyEditedSlidesAndReveal(slidesData, titleData);

        // 1. Save to dedicated subcollection (unlimited storage)
        const subDocRef = doc(firestore, `users/${user.uid}/presentations/${newId}`);
        await setDoc(subDocRef, sanitizeForFirestore(newPres), { merge: true });

        // 2. Also keep root user document synchronized
        try {
          const userDocRef = doc(firestore, `users/${user.uid}`);
          await setDoc(userDocRef, { savedPresentations: sanitizeForFirestore(updatedList) }, { merge: true });
        } catch (rootErr) {
          console.warn("Root doc sync skipped:", rootErr);
        }

        // 3. Cache locally
        try {
          localStorage.setItem(`lingoland_presentations_cache_${user.uid}`, JSON.stringify(updatedList));
        } catch (_) {}

        setIsEditMode(false);
        toast({
          title: "Saved to Library 📁",
          description: `Saved "${titleData}" to your presentation outlines collection.`
        });
      }
    } catch (err: any) {
      console.error("Save to Firestore failed:", err);
      toast({
        variant: "destructive",
        title: "Save Failed",
        description: "Failed to persist presentation changes: " + (err?.message || "Unknown error")
      });
    }
    setIsSavingDb(false);
  };

  // Folder Operations
  const handleCreateFolder = async () => {
    if (!folderName.trim() || !user || isGuest || !firestore) return;
    try {
      const newId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
      const newFolder: DbFolder = {
        id: newId,
        name: folderName.trim(),
        createdAt: new Date().toISOString()
      };
      const updatedFolders = [...dbFolders, newFolder];
      setDbFolders(updatedFolders);
      
      const userDocRef = doc(firestore, `users/${user.uid}`);
      await setDoc(userDocRef, { savedPresentationFolders: sanitizeForFirestore(updatedFolders) }, { merge: true });

      setFolderName("");
      setShowFolderInput(false);
      toast({
        title: "Folder Created",
        description: "New folder added successfully to sort your slides."
      });
    } catch (e) {
      console.error(e);
      toast({
        variant: "destructive",
        title: "Folder Error",
        description: "Failed to create new folder."
      });
    }
  };

  const handleDeleteFolder = async (folderId: string, folderName: string) => {
    if (!user || isGuest || !firestore) return;
    if (!confirm(`Are you sure you want to delete folder "${folderName}"? Sorted outlines will not be deleted but will move back to root unsorted outlines.`)) return;

    try {
      const updatedFolders = dbFolders.filter(f => f.id !== folderId);
      setDbFolders(updatedFolders);
      
      // Unlink presentations inside this folder
      const updatedPresentations = dbPresentations.map(p => 
        p.folderId === folderId ? { ...p, folderId: null } : p
      );
      setDbPresentations(updatedPresentations);

      const userDocRef = doc(firestore, `users/${user.uid}`);
      await setDoc(userDocRef, { 
        savedPresentationFolders: sanitizeForFirestore(updatedFolders),
        savedPresentations: sanitizeForFirestore(updatedPresentations)
      }, { merge: true });

      toast({
        title: "Folder Removed",
        description: `Successfully removed "${folderName}". Outlines moved to Unsorted.`
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleRenameFolder = async (folderId: string, oldName: string) => {
    if (!user || isGuest || !firestore) return;
    const newName = prompt(`Enter new folder name for "${oldName}":`, oldName);
    if (!newName || !newName.trim() || newName === oldName) return;

    try {
      const updatedFolders = dbFolders.map(f => f.id === folderId ? { ...f, name: newName.trim() } : f);
      setDbFolders(updatedFolders);
      const userDocRef = doc(firestore, `users/${user.uid}`);
      await setDoc(userDocRef, { savedPresentationFolders: sanitizeForFirestore(updatedFolders) }, { merge: true });
      toast({
        title: "Folder Renamed",
        description: "Successfully updated folder name."
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Outline Operations
  const handleDeletePresentation = async (presId: string, title: string) => {
    if (!user || isGuest || !firestore) return;
    if (!confirm(`Are you sure you want to delete presentation outline "${title}"?`)) return;

    try {
      const updatedPresentations = dbPresentations.filter(p => p.id !== presId);
      setDbPresentations(updatedPresentations);
      try {
        localStorage.setItem(`lingoland_presentations_cache_${user.uid}`, JSON.stringify(updatedPresentations));
      } catch (_) {}

      // Delete from subcollection
      try {
        await deleteDoc(doc(firestore, `users/${user.uid}/presentations/${presId}`));
      } catch (subErr) {
        console.warn("Subcollection delete warning:", subErr);
      }

      // Sync root document array
      try {
        const userDocRef = doc(firestore, `users/${user.uid}`);
        await setDoc(userDocRef, { savedPresentations: sanitizeForFirestore(updatedPresentations) }, { merge: true });
      } catch (rootErr) {
        console.warn("Root doc update warning:", rootErr);
      }

      if (activeDbId === presId) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(ACTIVE_PRESENTATION_STORAGE_KEY);
        }
        setPresentation(null);
        setActiveDbId(null);
        setIsEditMode(false);
      }
      toast({
        title: "Outline Deleted",
        description: `Removed "${title}" successfully.`
      });
    } catch (e: any) {
      console.error(e);
      toast({
        variant: "destructive",
        title: "Delete Failed",
        description: e?.message || "Failed to remove outline."
      });
    }
  };

  const handleRenamePresentation = async (presId: string, oldTitle: string) => {
    if (!user || isGuest || !firestore) return;
    const newTitle = prompt(`Enter new title for outline "${oldTitle}":`, oldTitle);
    if (!newTitle || !newTitle.trim() || newTitle === oldTitle) return;

    try {
      const updatedPresentations = dbPresentations.map(p => 
        p.id === presId ? { ...p, title: newTitle.trim(), updatedAt: new Date().toISOString() } : p
      );
      setDbPresentations(updatedPresentations);
      try {
        localStorage.setItem(`lingoland_presentations_cache_${user.uid}`, JSON.stringify(updatedPresentations));
      } catch (_) {}

      const updatedPres = updatedPresentations.find(p => p.id === presId);
      if (updatedPres) {
        try {
          await setDoc(doc(firestore, `users/${user.uid}/presentations/${presId}`), sanitizeForFirestore(updatedPres), { merge: true });
        } catch (subErr) {
          console.warn("Subcollection rename error:", subErr);
        }
      }
      
      try {
        const userDocRef = doc(firestore, `users/${user.uid}`);
        await setDoc(userDocRef, { savedPresentations: sanitizeForFirestore(updatedPresentations) }, { merge: true });
      } catch (rootErr) {
        console.warn("Root doc rename sync error:", rootErr);
      }

      if (activeDbId === presId) {
        setPresentation(prev => prev ? { ...prev, title: newTitle.trim() } : null);
        setEditableTitle(newTitle.trim());
      }
      toast({
        title: "Outline Renamed",
        description: "Successfully updated title."
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleMovePresentation = async (presId: string, folderId: string | null) => {
    if (!user || isGuest || !firestore) return;
    try {
      const updatedPresentations = dbPresentations.map(p => 
        p.id === presId ? { ...p, folderId, updatedAt: new Date().toISOString() } : p
      );
      setDbPresentations(updatedPresentations);
      try {
        localStorage.setItem(`lingoland_presentations_cache_${user.uid}`, JSON.stringify(updatedPresentations));
      } catch (_) {}

      const updatedPres = updatedPresentations.find(p => p.id === presId);
      if (updatedPres) {
        try {
          await setDoc(doc(firestore, `users/${user.uid}/presentations/${presId}`), sanitizeForFirestore(updatedPres), { merge: true });
        } catch (subErr) {
          console.warn("Subcollection move error:", subErr);
        }
      }
      
      try {
        const userDocRef = doc(firestore, `users/${user.uid}`);
        await setDoc(userDocRef, { savedPresentations: sanitizeForFirestore(updatedPresentations) }, { merge: true });
      } catch (rootErr) {
        console.warn("Root doc move sync error:", rootErr);
      }

      setMovingPresId(null);
      toast({
        title: "Outline Moved",
        description: folderId 
          ? `Moved outline into folder: "${dbFolders.find(f => f.id === folderId)?.name}"` 
          : "Moved outline to root Unsorted list."
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Toggle Folder expansion
  const toggleFolder = (folderId: string) => {
    setExpandedFolders(prev => 
      prev.includes(folderId) ? prev.filter(id => id !== folderId) : [...prev, folderId]
    );
  };

  const slidePointWordLimits = React.useRef<{ [key: number]: number[] }>({});

  const lastTapRef = React.useRef<number>(0);

  // Slide content setup: By default, ALL bullet points and content are 100% visible
  // so slides are never blank, cut off, or missing!
  const setupWordAnimation = React.useCallback((slides: GeneratePresentationOutput['slides']) => {
    const wordCounts: { [key: number]: number } = {};
    const wordsBySlide: { [key: number]: string[] } = {};
    const pointLimits: { [key: number]: number[] } = {};

    (slides || []).forEach((slide, index) => {
      let cumulativeWords = 0;
      const limits: number[] = [];

      (slide.content || []).forEach((point) => {
        const words = point.trim().split(/\s+/).filter(Boolean);
        cumulativeWords += words.length;
        limits.push(cumulativeWords);
      });

      pointLimits[index] = limits;
      wordsBySlide[index] = (slide.content || []).flatMap((point) => point.split(' '));

      // All points visible by default so slides are immediately readable and full
      wordCounts[index] = wordsBySlide[index].length;
    });

    setVisibleWordCounts(wordCounts);
    allWordsOnSlide.current = wordsBySlide;
    slidePointWordLimits.current = pointLimits;
  }, []);

  const handleRevealNextWord = React.useCallback((targetSlideIdx?: number) => {
    if (!presentation) return;
    const now = Date.now();
    if (now - lastTapRef.current < 250) return; // Prevent duplicate rapid taps
    lastTapRef.current = now;

    if (typeof window !== 'undefined') {
      const selection = window.getSelection();
      if (selection && selection.toString().trim().length > 0) return;
    }

    const currentSlideIndex = targetSlideIdx !== undefined 
      ? targetSlideIdx 
      : (api?.selectedScrollSnap() ?? (current > 0 ? current - 1 : 0));

    const currentWords = allWordsOnSlide.current[currentSlideIndex];
    if (!currentWords || currentWords.length === 0) return;

    const limits = slidePointWordLimits.current[currentSlideIndex] || [currentWords.length];

    setVisibleWordCounts((prevCounts) => {
      const currentVisibleCount = prevCounts[currentSlideIndex] ?? currentWords.length;
      if (currentVisibleCount >= currentWords.length) return prevCounts;

      // Advance to the end of the next bullet point
      const nextLimit = limits.find(lim => lim > currentVisibleCount);

      if (nextLimit !== undefined) {
        return {
          ...prevCounts,
          [currentSlideIndex]: nextLimit,
        };
      }

      return {
        ...prevCounts,
        [currentSlideIndex]: currentWords.length,
      };
    });
  }, [presentation, api, current]);

  // Restore saved presentation from localStorage on initial page mount/refresh/reconnect
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(ACTIVE_PRESENTATION_STORAGE_KEY);
      if (raw) {
        const data: ActivePresentationSession = JSON.parse(raw);
        if (data && data.presentation && Array.isArray(data.presentation.slides) && data.presentation.slides.length > 0) {
          setPresentation(data.presentation);
          setEditableTitle(data.editableTitle || data.presentation.title || '');
          setEditableSlides(data.editableSlides || data.presentation.slides || []);
          if (data.slidePhotos) setSlidePhotos(data.slidePhotos);
          if (data.theme) setTheme(data.theme);
          if (data.fontFamily) setFontFamily(data.fontFamily);
          if (data.fontSize) setFontSize(data.fontSize);
          if (data.align) setAlign(data.align);
          if (data.slideTransition) setSlideTransition(data.slideTransition);
          if (data.activeDbId) setActiveDbId(data.activeDbId);
          if (data.coveredTexts) setCoveredTexts(data.coveredTexts);
          if (data.revealedTexts) setRevealedTexts(data.revealedTexts);
          
          setupWordAnimation(data.editableSlides || data.presentation.slides);
          
          toast({
            title: "Presentation Restored 🔄",
            description: `Loaded "${data.editableTitle || data.presentation.title}".`,
          });
        }
      }
    } catch (err) {
      console.error("Failed to restore presentation session from localStorage", err);
    } finally {
      isRestoredRef.current = true;
    }
  }, [setupWordAnimation, toast]);

  // Persist presentation changes to localStorage whenever presentation state changes (debounced to avoid thread locks)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isRestoredRef.current) return;
    if (!presentation) return;

    const timer = setTimeout(() => {
      try {
        const session: ActivePresentationSession = {
          presentation,
          editableTitle: editableTitle || presentation.title,
          editableSlides: editableSlides.length > 0 ? editableSlides : presentation.slides,
          slidePhotos,
          theme,
          fontFamily,
          fontSize,
          align,
          slideTransition,
          activeDbId,
          coveredTexts,
          revealedTexts,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(ACTIVE_PRESENTATION_STORAGE_KEY, JSON.stringify(session));
      } catch (e) {
        console.warn("Could not save presentation to localStorage", e);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [presentation, editableTitle, editableSlides, slidePhotos, theme, fontFamily, fontSize, align, slideTransition, activeDbId, coveredTexts, revealedTexts]);

  // Fullscreen listeners with cross-browser and mobile webkit support
  React.useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsFullscreen(isCurrentlyFullscreen);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const isPointerSelectingRef = React.useRef(false);

  React.useEffect(() => {
    const evaluateSelection = () => {
      if (showImageModal || showTextModal || activeLightboxImage) {
        setShowPill(false);
        return;
      }
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) {
        setShowPill(false);
        return;
      }
      const text = selection.toString().trim();
      
      // Support word selection and multi-word selection with Shift key or mouse drag (up to 25 words or 150 chars)
      if (text.length >= 1 && text.length <= 150 && text.split(/\s+/).length <= 25) {
        const container = presentationContainerRef.current;
        if (container) {
          try {
            const range = selection.getRangeAt(0);
            if (container.contains(range.commonAncestorContainer)) {
              const rect = range.getBoundingClientRect();
              const containerRect = container.getBoundingClientRect();
              
              const calculatedX = rect.left - containerRect.left + rect.width / 2;
              const clampedX = Math.max(120, Math.min(containerRect.width - 120, calculatedX));

              // If too close to bottom of container, position pill above the selected text
              const spaceBelow = containerRect.bottom - rect.bottom;
              const calculatedY = spaceBelow < 60 
                ? Math.max(10, rect.top - containerRect.top - 46)
                : rect.bottom - containerRect.top + 8;

              setSelectionCoords({
                x: clampedX,
                y: calculatedY,
              });
              setSelectionText(text);
              setShowPill(true);
              return;
            }
          } catch (e) {
            // Ignore Range errors
          }
        }
      }
      setShowPill(false);
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      // Do not mark as selecting if clicking on the floating pill itself
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-selection-pill="true"]')) return;
      isPointerSelectingRef.current = true;
    };

    const handlePointerUp = () => {
      if (isPointerSelectingRef.current) {
        isPointerSelectingRef.current = false;
        setTimeout(evaluateSelection, 15);
      }
    };

    const handleKeyUp = () => {
      if (!isPointerSelectingRef.current) {
        evaluateSelection();
      }
    };

    const handleSelectionChange = () => {
      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : '';
      if (!text) {
        setShowPill(false);
        return;
      }
      // Avoid re-rendering the entire presentation on every character while holding and dragging the mouse
      if (isPointerSelectingRef.current) {
        return;
      }
      evaluateSelection();
    };

    document.addEventListener('mousedown', handlePointerDown, true);
    document.addEventListener('mouseup', handlePointerUp, true);
    document.addEventListener('touchstart', handlePointerDown, { capture: true, passive: true });
    document.addEventListener('touchend', handlePointerUp, { capture: true, passive: true });
    document.addEventListener('keyup', handleKeyUp);
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown, true);
      document.removeEventListener('mouseup', handlePointerUp, true);
      document.removeEventListener('touchstart', handlePointerDown, true);
      document.removeEventListener('touchend', handlePointerUp, true);
      document.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [presentation, showImageModal, showTextModal, activeLightboxImage]);

  const handleInsertTextToSlide = (textToInsert: string) => {
    const activeIdx = api?.selectedScrollSnap() || 0;
    
    if (isEditMode) {
      setEditableSlides(prev => {
        const updated = [...prev];
        if (updated[activeIdx]) {
          updated[activeIdx] = {
            ...updated[activeIdx],
            content: [...updated[activeIdx].content, textToInsert]
          };
        }
        return updated;
      });
    }
    
    setPresentation(prev => {
      if (!prev) return null;
      const updatedSlides = [...prev.slides];
      if (updatedSlides[activeIdx]) {
        updatedSlides[activeIdx] = {
          ...updatedSlides[activeIdx],
          content: [...updatedSlides[activeIdx].content, textToInsert]
        };
      }
      return { ...prev, slides: updatedSlides };
    });
    
    toast({
      title: "Content Added to Slide! 📝",
      description: `Appended reference info directly to Slide ${activeIdx + 1}.`
    });
  };

  const handleSearchSplit = async (queryText: string, engineSource: string = activeSplitSource, targetTab: string = activeSplitTab) => {
    if (!queryText) return;
    setIsLoadingSplit(true);
    try {
      const topicParam = presentation?.title ? `&topic=${encodeURIComponent(presentation.title)}` : '';
      const response = await fetch(`/api/image-picker?query=${encodeURIComponent(queryText)}&source=${engineSource}&tab=${targetTab}&count=12${topicParam}`);
      const data = await response.json();
      if (data.success) {
        if (targetTab === 'SEARCH') {
          setSplitWebResults(data.webResults || []);
        } else if (targetTab === 'VIDEOS') {
          setSplitVideos(data.videos || []);
        } else if (targetTab === 'ALL') {
          setSplitImages(data.images || []);
          setSplitWebResults(data.webResults || []);
          setSplitVideos(data.videos || []);
        } else {
          setSplitImages(data.images || []);
        }
      } else {
        setSplitWebResults([]);
        setSplitVideos([]);
        setSplitImages([]);
      }
    } catch (err) {
      console.error("Split search failed:", err);
      setSplitWebResults([]);
      setSplitVideos([]);
      setSplitImages([]);
    }
    setIsLoadingSplit(false);
  };

  const handleEngineChange = async (newEngine: string) => {
    setActiveSplitSource(newEngine);
    const query = splitQuery || selectionText;
    if (query) {
      await handleSearchSplit(query, newEngine, activeSplitTab);
    }
  };

  React.useEffect(() => {
    if (showSplitSearch && splitQuery) {
      handleSearchSplit(splitQuery, activeSplitSource, activeSplitTab);
    }
  }, [activeSplitTab]);

  const verifyImageLoadable = (rawUrl: string): Promise<string | null> => {
    if (!rawUrl || typeof window === 'undefined') return Promise.resolve(null);
    const tryLoad = (src: string, timeoutMs = 4000) =>
      new Promise<boolean>((resolve) => {
        const img = new window.Image();
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(false);
          }
        }, timeoutMs);
        img.onload = () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(img.naturalWidth > 0);
          }
        };
        img.onerror = () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(false);
          }
        };
        img.src = src;
      });

    return (async () => {
      if (await tryLoad(rawUrl)) return rawUrl;
      if (rawUrl.startsWith('http') && !rawUrl.includes('/api/image-proxy')) {
        const proxied = `/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
        if (await tryLoad(proxied, 5000)) return proxied;
      }
      return null;
    })();
  };

  const handleRegenerateSlideImage = async (slideIndex: number, slideTitle?: string) => {
    setRegeneratingSlide(prev => ({ ...prev, [slideIndex]: true }));
    toast({
      title: "Generating New Image 🎨",
      description: `Searching fresh image for Slide ${slideIndex + 1}...`,
    });

    const slideImageQuery = (presentation?.slides?.[slideIndex]?.imageQuery || '').trim();
    const cleanTopic = (presentation?.title || '')
      .replace(/\b(presentation|lesson|overview|guide|slides?|talk|document)\b/gi, '')
      .trim();
    const cleanTitle = (slideTitle || '')
      .replace(/\b(welcome to|introduction to|overview of|summary of|conclusion|part \d+|slide \d+)\b/gi, '')
      .trim();

    const queries = [
      slideImageQuery,
      `${cleanTopic} ${cleanTitle}`.trim(),
      cleanTitle && cleanTopic ? `${cleanTitle} ${cleanTopic} concept` : '',
      cleanTitle || cleanTopic,
      cleanTopic,
    ].filter((q, idx, arr) => q.length > 2 && arr.indexOf(q) === idx);

    const sources: Array<'unsplash' | 'google' | 'bing'> = [
      photoSource === 'unsplash' ? 'bing' : 'unsplash',
      photoSource as any,
      'google'
    ];

    let foundImageUrl: string | null = null;
    const currentUrl = slidePhotos[slideIndex];
    const topicParam = (cleanTopic || presentation?.title) ? `&topic=${encodeURIComponent(cleanTopic || presentation?.title || '')}` : '';

    for (const q of queries) {
      if (foundImageUrl) break;
      const cleanQ = q
        .replace(/\b(worksheet|clipart|diagram|slides?|presentation|soal|tugas|lembar)\b/gi, '')
        .replace(/[^\w\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      for (const src of sources) {
        try {
          const res = await fetch(`/api/image-picker?query=${encodeURIComponent(cleanQ)}&source=${src}&count=6${topicParam}`);
          const data = await res.json();
          if (data.success && data.images && data.images.length > 0) {
            for (const img of data.images) {
              if (!img?.url || img.url === currentUrl) continue;
              const verifiedUrl = await verifyImageLoadable(img.url);
              if (verifiedUrl) {
                foundImageUrl = verifiedUrl;
                break;
              }
            }
          }
        } catch (e) {
          console.error("Regenerate image fetch attempt failed:", e);
        }
      }
    }

    if (!foundImageUrl) {
      try {
        const res = await fetch(`/api/image-search?query=${encodeURIComponent(cleanTitle || cleanTopic || 'education')}`);
        const data = await res.json();
        if (data.success && data.imageUrl && data.imageUrl !== currentUrl) {
          const verifiedUrl = await verifyImageLoadable(data.imageUrl);
          if (verifiedUrl) {
            foundImageUrl = verifiedUrl;
          }
        }
      } catch (e) {}
    }

    if (foundImageUrl) {
      setSlidePhotos(prev => ({ ...prev, [slideIndex]: foundImageUrl! }));
      setBrokenSlideImages(prev => ({ ...prev, [slideIndex]: false }));
      toast({
        title: "New Image Generated! ✨",
        description: `Successfully updated image for Slide ${slideIndex + 1}.`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "Could Not Find Alternative Image",
        description: "Please try searching for a visual image on the side panel.",
      });
    }

    setRegeneratingSlide(prev => ({ ...prev, [slideIndex]: false }));
  };

  const handleOpenSideSearchForSlide = (slideIndex: number, slideTitle?: string) => {
    setTargetSlideIndex(slideIndex);
    const cleanTopic = (presentation?.title || '')
      .replace(/\b(presentation|lesson|overview|guide|slides?|talk|document)\b/gi, '')
      .trim();
    const cleanTitle = (slideTitle || '')
      .replace(/\b(welcome to|introduction to|overview of|summary of|conclusion|part \d+|slide \d+)\b/gi, '')
      .trim();
    const slideImageQuery = (presentation?.slides?.[slideIndex]?.imageQuery || '').trim();
    const initialQuery = slideImageQuery || `${cleanTopic} ${cleanTitle}`.trim() || cleanTitle || cleanTopic || presentation?.title || "";
    setSplitQuery(initialQuery);
    setActiveSplitTab('IMAGES');
    setShowSplitSearch(true);
    if (initialQuery) {
      handleSearchSplit(initialQuery, activeSplitSource, 'IMAGES');
    }
    toast({
      title: "Visual Search Opened 🔍",
      description: `Browsing images for Slide ${slideIndex + 1}. Click any image to apply!`,
    });
  };

  const handleShowImage = async (text: string) => {
    setShowPill(false);
    if (typeof window !== 'undefined' && window.getSelection) {
      window.getSelection()?.removeAllRanges();
    }
    setZoomScale(1);
    setTransformOrigin("center center");
    if (showSplitSearch) {
      setSplitQuery(text);
      handleSearchSplit(text, activeSplitSource);
      return;
    }
    setIsLoadingImage(true);
    setSearchImage(null);
    setSearchImageThumbnail(null);
    setSearchImageEngine(null);
    setImageSearchError(null);
    setPickerImages([]);
    setSelectedPickerImage(null);
    setShowImageModal(true);
    
    try {
      const response = await fetch(`/api/image-search?query=${encodeURIComponent(text)}`);
      const data = await response.json();
      if (data.success && data.imageUrl) {
        setSearchImage(data.imageUrl);
        setSearchImageThumbnail(data.thumbUrl || data.imageUrl);
        setSearchImageEngine(data.engine || null);
      } else {
        setImageSearchError(`Could not find a photo matching "${text}" in the libraries.`);
        if (isFullscreen) {
          const fallbackEmoji = getEmojiFallback(text);
          if (!fallbackEmoji) {
            await loadImagePickerForFullscreen(text);
          }
        }
      }
    } catch (e) {
      console.error(e);
      setImageSearchError("Server connection failed. Could not retrieve photo.");
      if (isFullscreen) {
        const fallbackEmoji = getEmojiFallback(text);
        if (!fallbackEmoji) {
          await loadImagePickerForFullscreen(text);
        }
      }
    }
    setIsLoadingImage(false);
  };

  const loadImagePickerForFullscreen = async (text: string) => {
    setIsLoadingPicker(true);
    try {
      const topicParam = presentation?.title ? `&topic=${encodeURIComponent(presentation.title)}` : '';
      const response = await fetch(`/api/image-picker?query=${encodeURIComponent(text)}${topicParam}`);
      const data = await response.json();
      if (data.success && data.images && data.images.length > 0) {
        setPickerImages(data.images);
      }
    } catch (error) {
      console.error('Failed to load image picker:', error);
    }
    setIsLoadingPicker(false);
  };

  const handlePickerImageSelect = (imageUrl: string, thumbUrl?: string) => {
    setSearchImage(imageUrl);
    setSearchImageThumbnail(thumbUrl || imageUrl);
    setSearchImageEngine('user-selected');
    setPickerImages([]);
    setSelectedPickerImage(null);
  };

  // Fullscreen slide virtualization and touch navigation states
  const [fsExitingIndex, setFsExitingIndex] = React.useState<number | null>(null);
  const [fsDirection, setFsDirection] = React.useState<'next' | 'prev' | null>(null);
  const fsNavTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const touchStartXRef = React.useRef<number | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);

  const handleFullscreenNavigate = React.useCallback((targetIndex: number, dir: 'next' | 'prev') => {
    if (fsNavTimerRef.current) {
      clearTimeout(fsNavTimerRef.current);
      fsNavTimerRef.current = null;
    }
    
    const fromIdx = current > 0 ? current - 1 : 0;
    if (targetIndex === fromIdx) return;
    
    setFsExitingIndex(fromIdx);
    setFsDirection(dir);
    setCurrent(targetIndex + 1);
    if (api) {
      try {
        api.scrollTo(targetIndex, true);
      } catch (e) {
        // ignore
      }
    }
    
    fsNavTimerRef.current = setTimeout(() => {
      setFsExitingIndex(null);
      setFsDirection(null);
      fsNavTimerRef.current = null;
    }, 320);
  }, [current, api]);

  const handleFullscreenNext = React.useCallback(() => {
    const activeSlides = isEditMode 
      ? (editableSlides.length > 0 ? editableSlides : (presentation?.slides || [])) 
      : (presentation?.slides || []);
    const totalSlides = activeSlides.length;
    const currentIdx = current > 0 ? current - 1 : 0;
    if (currentIdx < totalSlides - 1) {
      handleFullscreenNavigate(currentIdx + 1, 'next');
    }
  }, [current, isEditMode, editableSlides, presentation, handleFullscreenNavigate]);

  const handleFullscreenPrev = React.useCallback(() => {
    const currentIdx = current > 0 ? current - 1 : 0;
    if (currentIdx > 0) {
      handleFullscreenNavigate(currentIdx - 1, 'prev');
    }
  }, [current, handleFullscreenNavigate]);

  const handleFullscreenTouchStart = React.useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
    }
  }, []);

  const handleFullscreenTouchEnd = React.useCallback((e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;

    if (activeDrawSlideIndex === null && !isEditMode && Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3) {
      if (deltaX < 0) {
        handleFullscreenNext();
      } else {
        handleFullscreenPrev();
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  }, [activeDrawSlideIndex, isEditMode, handleFullscreenNext, handleFullscreenPrev]);

  React.useEffect(() => {
    if (presentation && presentation.slides) {
      const activeCount = isEditMode 
        ? (editableSlides.length > 0 ? editableSlides.length : presentation.slides.length)
        : presentation.slides.length;
      setCount(activeCount);
      if (current === 0 && activeCount > 0) {
        setCurrent(1);
      }
    }
  }, [presentation, isEditMode, editableSlides.length, current]);

  React.useEffect(() => {
    if (!isFullscreen && api && current > 0) {
      try {
        api.scrollTo(current - 1, true);
      } catch (e) {
        // ignore
      }
    }
  }, [isFullscreen, api, current]);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!presentation) return;
      if (isEditMode) return;
      
      // Do not intercept keystrokes if the user is typing inside an input or textarea
      const target = event.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      if (isFullscreen) {
        if (event.key === 'ArrowRight' || event.key === 'PageDown') {
          event.preventDefault();
          handleFullscreenNext();
          return;
        }
        if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
          event.preventDefault();
          handleFullscreenPrev();
          return;
        }
        if (event.key === ' ') {
          event.preventDefault();
          handleRevealNextWord();
          return;
        }
      } else {
        if (event.key === ' ' || event.key === 'ArrowRight') {
          event.preventDefault();
          handleRevealNextWord();
        }
      }
    };
    
    const container = presentationContainerRef.current;
    if (container && isFullscreen && !isEditMode) {
      container.addEventListener('keydown', handleKeyDown);
      container.setAttribute('tabindex', '0');
      // Only focus container if user is not currently interacting with an input
      if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        container.focus();
      }
    }
    return () => {
      if (container) {
        container.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [presentation, handleRevealNextWord, isFullscreen, isEditMode, handleFullscreenNext, handleFullscreenPrev]);

  const activeSnapRef = React.useRef(0);
  const isTransitioningRef = React.useRef(false);
  const lastViewportDimensionsRef = React.useRef({ width: 0, height: 0 });
  const pointerStartRef = React.useRef<{ x: number; y: number; time: number } | null>(null);

  React.useEffect(() => {
    if (!api) return;

    const onSelect = () => {
      const snap = api.selectedScrollSnap();
      activeSnapRef.current = snap;
      setCurrent(snap + 1);
      isTransitioningRef.current = false;
    };

    const onScroll = () => {
      isTransitioningRef.current = true;
    };
    
    const onReInit = () => {
      const snapList = api.scrollSnapList();
      setCount(snapList.length);
      const currentSnap = api.selectedScrollSnap();
      activeSnapRef.current = currentSnap;
      setCurrent(currentSnap + 1);
      isTransitioningRef.current = false;
    };
    
    onReInit();

    api.on("select", onSelect);
    api.on("scroll", onScroll);
    api.on("reInit", onReInit);

    return () => {
      api.off("select", onSelect);
      api.off("scroll", onScroll);
      api.off("reInit", onReInit);
    };
  }, [api, presentation]);

  // Ensure Embla carousel smoothly recalculates layout on true orientation changes or fullscreen toggles
  // without jumping, shaking, or stuttering on mobile address-bar micro-resizes
  React.useEffect(() => {
    if (!api) return;

    // Multi-stage stabilization after fullscreen toggle completes across all mobile browsers
    const fsTimer1 = setTimeout(() => { if (api) api.reInit(); }, 60);
    const fsTimer2 = setTimeout(() => { if (api) api.reInit(); }, 200);
    const fsTimer3 = setTimeout(() => { if (api) api.reInit(); }, 450);

    let resizeDebounceTimer: NodeJS.Timeout | null = null;

    const handleResize = () => {
      if (typeof window === 'undefined') return;
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;

      // Ignore mobile vertical micro-resizes (address bar show/hide ~15-60px)
      const widthChanged = Math.abs(newWidth - lastViewportDimensionsRef.current.width) > 6;
      const significantHeightChange = Math.abs(newHeight - lastViewportDimensionsRef.current.height) > 80;

      if (!widthChanged && !significantHeightChange) {
        return;
      }

      lastViewportDimensionsRef.current = { width: newWidth, height: newHeight };

      if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = setTimeout(() => {
        // Only re-measure if user is not in the middle of a touch swipe/slide transition
        if (!isTransitioningRef.current && api) {
          api.reInit();
        }
      }, 120);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });

    return () => {
      clearTimeout(fsTimer1);
      clearTimeout(fsTimer2);
      clearTimeout(fsTimer3);
      if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [api, isFullscreen]);

  // File upload and extraction handler
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileType = file.name.split('.').pop()?.toLowerCase();
    const allowedTypes = ['txt', 'md', 'pdf', 'docx'];
    if (!allowedTypes.includes(fileType || '')) {
      toast({
        variant: 'destructive',
        title: 'Unsupported File Type',
        description: 'Please upload a PDF, DOCX, TXT, or MD file.',
      });
      return;
    }

    setUploadedFile(file);
    setIsParsing(true);
    setUploadedText(null);

    try {
      if (fileType === 'txt' || fileType === 'md') {
        const reader = new FileReader();
        reader.onload = (e) => {
          const text = e.target?.result as string;
          setUploadedText(text);
          setIsParsing(false);
          toast({
            title: 'File Loaded 📄',
            description: `Successfully read text from "${file.name}".`,
          });
        };
        reader.readAsText(file);
      } else {
        // Send to server API to parse PDF / DOCX
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/parse-document', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();
        if (data.success && data.text) {
          setUploadedText(data.text);
          toast({
            title: 'Document Parsed 📄',
            description: `Successfully parsed content from "${file.name}".`,
          });
        } else {
          throw new Error(data.error || 'Failed to extract text from document');
        }
      }
    } catch (error: any) {
      console.error(error);
      setUploadedFile(null);
      toast({
        variant: 'destructive',
        title: 'Parsing Failed',
        description: error.message || 'Could not parse document. Please try again.',
      });
    } finally {
      setIsParsing(false);
    }
  };

  // AI Submit Form Outlines
  const onSubmit = async (values: FormValues) => {
    if (!values.topic?.trim() && !uploadedText) {
      toast({
        variant: 'destructive',
        title: 'Input Required',
        description: 'Please enter a topic or upload a document.',
      });
      return;
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(ACTIVE_PRESENTATION_STORAGE_KEY);
    }
    setIsLoading(true);
    setPresentation(null);
    setActiveDbId(null);
    setIsEditMode(false);
    setSlidePhotos({});
    setBrokenSlideImages({});
    setRegeneratingSlide({});
    setCoveredTexts({});
    setRevealedTexts({});
    
    try {
      const result = await generatePresentation({
        topic: values.topic || "Presentation from Uploaded Document",
        slideCount: values.slideCount,
        documentText: uploadedText || undefined,
        documentName: uploadedFile?.name || undefined,
        insertPhotos,
        enable3D,
        language: presentationLanguage,
        category: activeCategoryTab === 'school' ? 'school_subject' : activeCategoryTab === 'business' ? 'business' : 'general',
      });

      setPresentation(result);
      setEditableTitle(result.title);
      setEditableSlides(JSON.parse(JSON.stringify(result.slides)));

      // If insertPhotos is enabled, fetch related photos from the selected source
      if (insertPhotos && result.slides && result.slides.length > 0) {
        toast({
          title: presentationLanguage === 'th' ? "สร้างงานนำเสนอสำเร็จแล้ว 🧠" : "Presentation Generated 🧠",
          description: `Fetching slide-related photos from ${photoSource}...`,
        });
        
        const fetchedPhotos: { [key: number]: string } = {};
        await Promise.all(
          result.slides.map(async (slide, idx) => {
            let query = (slide.imageQuery || '').trim();
            if (!query || query.length < 3) {
              const fullContext = `${values.topic || ''} ${slide.title || ''}`;
              let matchedMapQuery = '';
              for (const [thaiWord, engQuery] of Object.entries(THAI_TO_ENGLISH_IMAGE_MAP)) {
                if (fullContext.includes(thaiWord)) {
                  matchedMapQuery = engQuery;
                  break;
                }
              }

              if (matchedMapQuery) {
                query = matchedMapQuery;
              } else {
                const cleanTopic = (values.topic || '')
                  .replace(/\b(presentation|lesson|overview|guide|slides?|talk|document)\b/gi, '')
                  .trim();
                const cleanTitle = (slide.title || '')
                  .replace(/\b(welcome to|introduction to|overview of|summary of|conclusion|part \d+|slide \d+)\b/gi, '')
                  .trim();
                query = `${cleanTopic} ${cleanTitle}`.trim() || cleanTopic || "education nature photo";
              }
            }
            query = query
              .replace(/\b(worksheet|clipart|diagram|slides?|presentation|soal|tugas|lembar|tutorial|drawing|sketch)\b/gi, '')
              .replace(/[^\w\s-]/g, ' ')
              .replace(/\s+/g, ' ')
              .trim() || "nature environment photo";

            const slideTopicParam = (values.topic || presentation?.title) ? `&topic=${encodeURIComponent(values.topic || presentation?.title || '')}` : '';
            try {
              let res = await fetch(`/api/image-picker?query=${encodeURIComponent(query)}&source=${photoSource}&count=1${slideTopicParam}`);
              let data = await res.json();
              if (data.success && data.images && data.images.length > 0) {
                fetchedPhotos[idx] = data.images[0].url;
              } else if (photoSource !== 'unsplash') {
                // Fallback to Unsplash / general safe photography
                res = await fetch(`/api/image-picker?query=${encodeURIComponent(query)}&source=unsplash&count=1${slideTopicParam}`);
                data = await res.json();
                if (data.success && data.images && data.images.length > 0) {
                  fetchedPhotos[idx] = data.images[0].url;
                }
              }
            } catch (err) {
              console.error("Failed to fetch image for slide " + idx, err);
            }
          })
        );
        setSlidePhotos(fetchedPhotos);
      }

      // Map suggested theme to beautiful theme defaults
      if (result.suggestedTheme) {
        const themeLower = result.suggestedTheme.toLowerCase();
        let matchedTheme = themes.find(t => t.name === 'Midnight Glassmorphic')?.className || themes[5].className;
        
        if (themeLower.includes('space') || themeLower.includes('cosmic') || themeLower.includes('nebula')) {
          matchedTheme = themes.find(t => t.name.includes('Cosmic Nebula'))?.className || matchedTheme;
        } else if (themeLower.includes('solar') || themeLower.includes('gold')) {
          matchedTheme = themes.find(t => t.name.includes('Solar Flare'))?.className || matchedTheme;
        } else if (themeLower.includes('royal') || themeLower.includes('amethyst')) {
          matchedTheme = themes.find(t => t.name.includes('Royal Amethyst'))?.className || matchedTheme;
        } else if (themeLower.includes('nature') || themeLower.includes('forest') || themeLower.includes('emerald') || themeLower.includes('green')) {
          matchedTheme = themes.find(t => t.name.includes('Deep Emerald'))?.className || matchedTheme;
        } else if (themeLower.includes('teal') || themeLower.includes('aurora') || themeLower.includes('ocean')) {
          matchedTheme = themes.find(t => t.name.includes('Aurora Teal'))?.className || matchedTheme;
        } else if (themeLower.includes('volcano') || themeLower.includes('obsidian') || themeLower.includes('fire') || themeLower.includes('orange')) {
          matchedTheme = themes.find(t => t.name.includes('Volcano Obsidian'))?.className || matchedTheme;
        } else if (themeLower.includes('cherry') || themeLower.includes('blossom') || themeLower.includes('sakura') || themeLower.includes('pink') || themeLower.includes('rose')) {
          matchedTheme = themes.find(t => t.name.includes('Sakura Blossom'))?.className || matchedTheme;
        } else if (themeLower.includes('cyber') || themeLower.includes('neon') || themeLower.includes('tech') || themeLower.includes('grid')) {
          matchedTheme = themes.find(t => t.name.includes('Cyber Neon'))?.className || matchedTheme;
        } else if (themeLower.includes('synthwave') || themeLower.includes('retro') || themeLower.includes('80s')) {
          matchedTheme = themes.find(t => t.name.includes('Synthwave'))?.className || matchedTheme;
        } else if (themeLower.includes('sapphire') || themeLower.includes('blue') || themeLower.includes('navy')) {
          matchedTheme = themes.find(t => t.name.includes('Midnight Sapphire'))?.className || matchedTheme;
        } else if (themeLower.includes('sunset') || themeLower.includes('horizon')) {
          matchedTheme = themes.find(t => t.name.includes('Warm Sunset'))?.className || matchedTheme;
        } else if (themeLower.includes('bauhaus') || themeLower.includes('minimal')) {
          matchedTheme = themes.find(t => t.name.includes('Minimalist Bauhaus'))?.className || matchedTheme;
        } else if (themeLower.includes('nordic') || themeLower.includes('frost') || themeLower.includes('mist')) {
          matchedTheme = themes.find(t => t.name.includes('Nordic Frosted'))?.className || matchedTheme;
        } else if (themeLower.includes('classic') || themeLower.includes('serif') || themeLower.includes('editorial')) {
          matchedTheme = themes.find(t => t.name.includes('Classic Editorial'))?.className || matchedTheme;
        } else if (themeLower.includes('sepia') || themeLower.includes('nostalgia') || themeLower.includes('vintage') || themeLower.includes('warm paper')) {
          matchedTheme = themes.find(t => t.name.includes('Sepia Nostalgia'))?.className || matchedTheme;
        } else if (themeLower.includes('plain') || themeLower.includes('white')) {
          matchedTheme = themes.find(t => t.name.includes('Default Plain'))?.className || matchedTheme;
        } else if (themeLower.includes('dark') || themeLower.includes('charcoal')) {
          matchedTheme = themes.find(t => t.name.includes('Dark Charcoal'))?.className || matchedTheme;
        }
        setTheme(matchedTheme);
      }

      // Default to Extra Large text size on newly generated presentations
      setFontSize(fontSizes[3]);

      if (typeof window !== 'undefined') window.dispatchEvent(new Event('ai_usage_increment'));
      setupWordAnimation(result.slides);
      
      toast({
        title: "Success! 🎉",
        description: `Successfully generated a beautiful presentation outline.`,
      });
    } catch (e) {
      console.error(e);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not generate the presentation. Please try again.',
      });
    }
    setIsLoading(false);
  };

  const handleDownload = () => {
    if (!presentation) return;

    const { title, slides } = presentation;
    const filename = `${title.replace(/\s+/g, '_')}_presentation.html`;

    const slideHtml = slides
      .map(
        (slide, idx) => {
          const photoUrl = slidePhotos[idx] || (slide as any).photoUrl;
          return `
          <div style="page-break-after: always; padding: 40px; border: 1px solid #ccc; margin-bottom: 20px; position: relative; display: flex; flex-direction: row; gap: 20px;">
              <div style="flex: 1;">
                <h2 style="font-size: 24px; font-family: Arial, sans-serif;">${slide.title}</h2>
                <ul style="font-size: 18px; font-family: Arial, sans-serif; line-height: 1.6; margin-bottom: 40px;">
                    ${slide.content.map((point) => `<li>${point}</li>`).join('')}
                </ul>
              </div>
              ${photoUrl ? `<div style="width: 300px; shrink: 0;"><img src="${photoUrl}" style="width: 100%; border-radius: 12px; max-height: 350px; object-fit: contain; background: #000;" /></div>` : ''}
              <div style="position: absolute; bottom: 15px; left: 0; right: 0; text-align: center; font-size: 11px; color: #a0aec0; font-family: Arial, sans-serif; border-top: 1px solid #eee; padding-top: 5px; margin: 0 40px;">
                  www.lingolandverse.com
              </div>
          </div>
          `;
        }
      )
      .join('');

    const htmlContent = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="utf-8">
            <title>${title}</title>
            <style>
                body { font-family: Arial, sans-serif; }
                @media print {
                    div {
                       break-inside: avoid;
                    }
                }
            </style>
        </head>
        <body>
            <h1 style="font-size: 36px; text-align: center;">${title}</h1>
            ${slideHtml}
        </body>
        </html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: 'Download Started',
      description: 'Your presentation.html file is downloading. You can open this file in PowerPoint.',
    });
  };

  const loadPptxGenJS = (): Promise<any> => {
    return new Promise((resolve, reject) => {
      if ((window as any).PptxGenJS) {
        resolve((window as any).PptxGenJS);
        return;
      }

      // Check if script element already exists
      const existing = document.getElementById('pptxgen-cdn-script');
      if (existing) {
        let checkCount = 0;
        const interval = setInterval(() => {
          if ((window as any).PptxGenJS) {
            clearInterval(interval);
            resolve((window as any).PptxGenJS);
          }
          checkCount++;
          if (checkCount > 50) { // 5 seconds timeout
            clearInterval(interval);
            reject(new Error('Timeout loading PowerPoint library'));
          }
        }, 100);
        return;
      }

      const script = document.createElement('script');
      script.id = 'pptxgen-cdn-script';
      script.src = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
      script.onload = () => {
        if ((window as any).PptxGenJS) {
          resolve((window as any).PptxGenJS);
        } else {
          reject(new Error('PowerPoint library loaded but not found on window context'));
        }
      };
      script.onerror = () => {
        reject(new Error('Failed to load PowerPoint exporter from CDN'));
      };
      document.body.appendChild(script);
    });
  };

  // Safely convert an image URL into a base64 data URL for PowerPoint export (bypassing CORS via server proxy)
  const fetchImageAsDataUrl = async (url: string, strokes?: DrawingStroke[]): Promise<string | null> => {
    if (!url) return null;

    let baseDataUrl: string | null = null;

    if (url.startsWith('data:image/')) {
      baseDataUrl = url;
    } else {
      // 1. Try internal server-side proxy which bypasses browser CORS restrictions
      try {
        const proxyRes = await fetch(`/api/image-proxy?url=${encodeURIComponent(url)}&format=base64`);
        if (proxyRes.ok) {
          const data = await proxyRes.json();
          if (data.success && data.dataUrl) {
            baseDataUrl = data.dataUrl;
          }
        }
      } catch (proxyErr) {
        console.warn('Image proxy conversion failed for:', url, proxyErr);
      }

      // 2. Direct browser fetch fallback (for local assets or CORS-enabled CDNs)
      if (!baseDataUrl) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const blob = await res.blob();
            baseDataUrl = await new Promise<string | null>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(blob);
            });
          }
        } catch (directErr) {
          console.warn('Direct fetch conversion failed for:', url, directErr);
        }
      }
    }

    if (!baseDataUrl) return null;

    // If there are annotations/drawings on this slide, composite them onto the image
    if (strokes && strokes.length > 0 && typeof window !== 'undefined') {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Failed to load image for canvas compositing'));
          img.src = baseDataUrl!;
        });

        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 800;
        canvas.height = img.naturalHeight || 600;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const w = canvas.width;
          const h = canvas.height;

          strokes.forEach((stroke) => {
            const pts = stroke.points;
            if (!pts || pts.length === 0) return;

            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (stroke.tool === 'eraser') {
              ctx.globalCompositeOperation = 'destination-out';
              ctx.lineWidth = stroke.size * (w / 400);
              ctx.strokeStyle = '#000000';
            } else if (stroke.tool === 'highlighter') {
              ctx.globalCompositeOperation = 'source-over';
              ctx.globalAlpha = 0.45;
              ctx.strokeStyle = stroke.color;
              ctx.lineWidth = stroke.size * 2.2 * (w / 400);
            } else {
              ctx.globalCompositeOperation = 'source-over';
              ctx.globalAlpha = 1.0;
              ctx.strokeStyle = stroke.color;
              ctx.lineWidth = stroke.size * (w / 400);
            }

            ctx.beginPath();
            const startX = pts[0].x * w;
            const startY = pts[0].y * h;
            ctx.moveTo(startX, startY);

            if (pts.length === 1) {
              ctx.arc(startX, startY, ((stroke.tool === 'highlighter' ? stroke.size * 1.1 : stroke.size) * (w / 400)) / 2, 0, Math.PI * 2);
              ctx.fillStyle = stroke.tool === 'eraser' ? '#000000' : stroke.color;
              ctx.fill();
            } else {
              for (let i = 1; i < pts.length; i++) {
                const midX = ((pts[i - 1].x + pts[i].x) / 2) * w;
                const midY = ((pts[i - 1].y + pts[i].y) / 2) * h;
                ctx.quadraticCurveTo(pts[i - 1].x * w, pts[i - 1].y * h, midX, midY);
              }
              ctx.lineTo(pts[pts.length - 1].x * w, pts[pts.length - 1].y * h);
              ctx.stroke();
            }
            ctx.restore();
          });

          return canvas.toDataURL('image/png');
        }
      } catch (composeErr) {
        console.warn('Could not composite annotations onto slide image, returning base image:', composeErr);
        return baseDataUrl;
      }
    }

    return baseDataUrl;
  };

  const handleDownloadPptx = async () => {
    if (!presentation) return;
    setIsDownloadingPptx(true);

    try {
      const PptxGenClass = await loadPptxGenJS();
      const pptx = new PptxGenClass();
      pptx.layout = 'LAYOUT_16x9';

      // Define visual theme mapping
      let textColor = '1e293b'; // slate-800
      let bgColor = 'ffffff'; // white

      // Map styling theme colors for the PPTX background
      if (isThemeLight) {
        if (theme.includes('bg-amber-100') || theme.includes('bg-[#fef3c7]')) {
          textColor = '451a03'; // deep amber brown
          bgColor = 'fef3c7'; // warm amber
        } else if (theme.includes('bg-[#fdfbf7]')) {
          textColor = '1c1917'; // warm charcoal
          bgColor = 'fdfbf7'; // editorial cream
        } else if (theme.includes('bg-[#f8f9fa]')) {
          textColor = '18181b'; // bauhaus black
          bgColor = 'f8f9fa'; // bauhaus eggshell
        } else if (theme.includes('sky') || theme.includes('slate-100')) {
          textColor = '0f172a'; // nordic slate
          bgColor = 'f1f5f9'; // soft frost
        } else {
          textColor = '0f172a'; // default plain dark text
          bgColor = 'ffffff'; // pure white
        }
      } else {
        if (theme.includes('bg-rose-950') || theme.includes('bg-pink-950')) {
          textColor = 'fff1f2';
          bgColor = '4c0519'; // rose-950
        } else if (theme.includes('teal') || theme.includes('emerald')) {
          textColor = 'ecfdf5';
          bgColor = '022c22'; // emerald-950
        } else if (theme.includes('purple-950') || theme.includes('violet-950')) {
          textColor = 'faf5ff';
          bgColor = '2e1065'; // purple-950
        } else if (theme.includes('amber-950') || theme.includes('orange-950')) {
          textColor = 'fffbeb';
          bgColor = '451a03'; // amber-950
        } else if (theme.includes('blue-950')) {
          textColor = 'eff6ff';
          bgColor = '0f172a'; // sapphire blue
        } else {
          textColor = 'f8fafc'; // slate-50
          bgColor = '020617'; // slate-950
        }
      }

      // Pre-resolve all slide images in parallel as base64 data URLs to prevent pptxgenjs CORS XHR errors
      const slideImagePromises = presentation.slides.map(async (slide, idx) => {
        const photoUrl = slidePhotos[idx] || (slide as any).photoUrl;
        if (!photoUrl) return null;
        try {
          const strokes = slideDrawings[idx];
          return await fetchImageAsDataUrl(photoUrl, strokes);
        } catch (fetchErr) {
          console.warn(`Could not resolve photo for slide ${idx + 1}:`, fetchErr);
          return null;
        }
      });
      const resolvedSlideImages = await Promise.all(slideImagePromises);

      // Add slides
      presentation.slides.forEach((slide, idx) => {
        const pptxSlide = pptx.addSlide();
        
        // Background color
        pptxSlide.background = { fill: bgColor };

        // Check if there is a photo for this slide
        const photoDataUrl = resolvedSlideImages[idx];

        // Slide title
        pptxSlide.addText(slide.title, {
          x: 0.5,
          y: 0.5,
          w: photoDataUrl ? 6.5 : 12.3,
          h: 1.0,
          fontSize: 28,
          bold: true,
          color: textColor,
          fontFace: 'Arial',
        });

        // Slide content (bullet points)
        const bulletPoints = slide.content.map(point => ({ text: point, options: { bullet: true } }));
        pptxSlide.addText(bulletPoints as any, {
          x: 0.5,
          y: 1.8,
          w: photoDataUrl ? 6.5 : 12.3,
          h: 4.8,
          fontSize: 16,
          color: textColor,
          fontFace: 'Arial',
          lineSpacing: 24,
        });

        // Slide photo (embeds raw base64 data - ZERO browser XHR, completely immune to CORS failures)
        if (photoDataUrl) {
          try {
            pptxSlide.addImage({
              data: photoDataUrl,
              x: 7.5,
              y: 0.8,
              w: 5.3,
              h: 5.6,
              sizing: { type: 'cover', w: 5.3, h: 5.6 },
            });
          } catch (imgError) {
            console.error("Failed to add image to PPTX slide", imgError);
          }
        }

        // Add a footer
        pptxSlide.addText("Generated by LingoLand Presentation Maker", {
          x: 0.5,
          y: 7.0,
          w: 12.3,
          h: 0.3,
          fontSize: 10,
          color: '94a3b8', // slate-400
          align: 'center',
        });
      });

      // Save PowerPoint
      await pptx.writeFile({ fileName: `${presentation.title.replace(/\s+/g, '_')}_presentation.pptx` });
      
      toast({
        title: "PowerPoint Downloaded! 📊",
        description: `Successfully exported "${presentation.title}" to a ready-made PowerPoint presentation.`,
      });
    } catch (err: any) {
      console.error(err);
      toast({
        variant: 'destructive',
        title: 'Export Failed',
        description: 'Failed to generate PowerPoint file: ' + (err.message || err),
      });
    }
    setIsDownloadingPptx(false);
  };

  const handleFullScreen = async () => {
    const container = presentationContainerRef.current;
    if (!container) return;

    const isFs = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
    if (!isFs) {
      try {
        if (container.requestFullscreen) {
          await container.requestFullscreen();
        } else if ((container as any).webkitRequestFullscreen) {
          await (container as any).webkitRequestFullscreen();
        } else {
          setIsFullscreen(true);
        }
      } catch (err) {
        // Fallback for browsers that restrict Element.requestFullscreen (like iOS Safari on iPhone)
        setIsFullscreen(true);
      }
    } else {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        } else {
          setIsFullscreen(false);
        }
      } catch (err) {
        setIsFullscreen(false);
      }
    }
  };

  const handleCreateNew = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(ACTIVE_PRESENTATION_STORAGE_KEY);
    }
    setPresentation(null);
    setActiveDbId(null);
    setIsEditMode(false);
    setUploadedFile(null);
    setUploadedText(null);
    setSlidePhotos({});
    setBrokenSlideImages({});
    setRegeneratingSlide({});
    setCoveredTexts({});
    setRevealedTexts({});
    form.reset();
  };

  const handleClosePresentation = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(ACTIVE_PRESENTATION_STORAGE_KEY);
    }
    setPresentation(null);
    setActiveDbId(null);
    setIsEditMode(false);
    setUploadedFile(null);
    setUploadedText(null);
    setSlidePhotos({});
    setBrokenSlideImages({});
    setRegeneratingSlide({});
    setCoveredTexts({});
    setRevealedTexts({});
    toast({
      title: "Presentation Closed ✕",
      description: "You have exited the presentation.",
    });
  };

  // Cover and reveal word utility
  const renderTextWithCoverAndReveal = (text: string, slideIdx: number) => {
    const slideCovered = coveredTexts[slideIdx] || [];
    if (slideCovered.length === 0) return text;

    const sortedCovered = [...slideCovered].sort((a, b) => b.length - a.length);
    const escapeRegex = (s: string) => s.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regexParts = sortedCovered.map(c => `(${escapeRegex(c)})`);
    const regex = new RegExp(regexParts.join('|'), 'gi');

    const parts = text.split(regex);
    
    return parts.map((part, idx) => {
      if (!part) return null;
      
      const isMatched = sortedCovered.some(c => c.toLowerCase() === part.toLowerCase());
      if (isMatched) {
        const isRevealed = (revealedTexts[slideIdx] || []).includes(part.toLowerCase());
        return (
          <span
            key={idx}
            onClick={(e) => {
              e.stopPropagation();
              toggleRevealText(slideIdx, part.toLowerCase());
            }}
            className={cn(
              "mx-1 cursor-pointer transition-all duration-300 font-bold px-1.5 py-0.5 rounded-lg border inline-flex items-center",
              isRevealed
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)] animate-in fade-in duration-300"
                : "bg-purple-950/80 text-transparent select-none border-purple-500/40 backdrop-blur-md shadow-inner filter blur-[3.5px] hover:blur-none hover:bg-purple-900/80 hover:border-purple-400/50"
            )}
            title={isRevealed ? "Click to Cover" : "Click to Reveal"}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  // Slide content render helper
  const renderAnimatedContent = (content: string[], visibleCount: number | undefined, slideIdx: number) => {
    // If visibleCount is undefined, safely show all content so slide is never blank
    const effectiveCount = visibleCount === undefined ? Infinity : visibleCount;
    let wordCounter = 0;
    return content
      .map((point, pointIndex) => {
        const words = point.split(' ');
        const visibleWords = [];
        for (let i = 0; i < words.length; i++) {
          if (wordCounter < effectiveCount) {
            visibleWords.push(words[i]);
            wordCounter++;
          }
        }
        if (visibleWords.length > 0) {
          const joinedText = visibleWords.join(' ');
          return (
            <li key={pointIndex} className="flex items-start gap-2.5 sm:gap-3 md:gap-5 text-left group/item pl-1 mb-2.5 sm:mb-3.5 md:mb-5 last:mb-0 shrink-0 w-full animate-in fade-in duration-150">
              {align !== 'center' && (
                <span className={cn(
                  "inline-block mt-1 sm:mt-1.5 md:mt-2 w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full shrink-0 shadow-sm border",
                  isThemeLight
                    ? "bg-purple-600 border-purple-700/40 shadow-purple-200"
                    : "bg-gradient-to-r from-purple-400 to-indigo-400 shadow-[0_0_10px_rgba(168,85,247,0.8)] border-purple-300/40"
                )} />
              )}
              <div className="flex-1 min-w-0 leading-snug sm:leading-relaxed md:leading-relaxed break-words">
                {renderTextWithCoverAndReveal(joinedText, slideIdx)}
              </div>
            </li>
          );
        }
        return null;
      })
      .filter(Boolean);
  };

  // Filter lists based on Search input
  const filteredPresentations = dbPresentations.filter(p => 
    p.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isAuthLoading) {
    return <div className="flex justify-center items-center h-[60vh]"><Loader2 className="animate-spin h-12 w-12 text-primary" /></div>;
  }

  if (isGuest || !user) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-6">
        <div className="p-6 bg-primary/10 rounded-full">
          <MousePointerClick className="h-20 w-20 text-primary animate-pulse" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tighter text-foreground">PRESENTATION MAKER ACCESS RESTRICTED</h2>
          <p className="text-muted-foreground text-lg">Please sign in or create an account to access the Presentation Maker.</p>
        </div>
        <Button asChild size="lg" className="h-14 px-10 text-xl font-bold rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600">
          <Link href="/auth">Sign In or Create Account</Link>
        </Button>
      </div>
    );
  }

  const renderSlideInner = (slide: { title: string; content: string[] }, index: number, isFs: boolean) => {
    const isFullscreen = isFs;
    const hasSlidePhoto = !!(slidePhotos[index] || (slide as any).photoUrl) && !isEditMode;
    return (
                          <div 
                            className={cn(
                              "w-full flex flex-col h-full",
                              !isFullscreen && "overflow-y-auto justify-center py-4 sm:py-6 px-4 sm:px-10 md:px-16 lg:px-20",
                              isFullscreen && "overflow-y-auto justify-start lg:justify-center pt-14 sm:pt-16 lg:pt-16 pb-20 sm:pb-20 lg:pb-16 px-3 sm:px-8 md:px-12 lg:px-14 xl:px-20 overscroll-contain touch-pan-y"
                            )}
                            style={isFullscreen ? { paddingTop: 'max(3.5rem, calc(env(safe-area-inset-top, 0px) + 2.75rem))' } : undefined}
                          >
                            <div className={cn(
                              "w-full mx-auto flex flex-col justify-start min-h-full",
                              isFullscreen 
                                ? (hasSlidePhoto 
                                    ? "lg:flex-row lg:items-center lg:justify-between w-full max-w-[96vw] xl:max-w-[94vw] gap-6 lg:gap-10 xl:gap-14 flex-1 my-auto" 
                                    : "items-stretch justify-center w-full max-w-6xl xl:max-w-7xl gap-4 flex-1 my-auto") 
                                : "md:flex-row md:items-center md:justify-center max-w-7xl gap-6 md:gap-8 h-full min-h-[480px]",
                              !isFullscreen && "animate-in fade-in duration-700",
                              align === 'center' ? 'text-center' : 'text-left'
                            )}>
                              {/* Left side text content */}
                              <div 
                                onPointerDown={(e) => {
                                  // Stop pointerdown from bubbling to Embla Carousel drag listener
                                  // so text selection with mouse or Shift key works cleanly!
                                  e.stopPropagation();
                                }}
                                className={cn(
                                  "w-full flex flex-col px-1 sm:px-4 md:px-6 shrink-0 min-h-0 select-text cursor-auto",
                                  isFullscreen 
                                    ? (hasSlidePhoto ? "lg:w-[44%] xl:w-[42%] justify-center py-2 my-auto" : "w-full max-w-6xl mx-auto justify-center py-2 my-auto") 
                                    : (hasSlidePhoto ? "md:w-[46%] flex-1 justify-center" : "w-full flex-1 justify-center")
                                )}
                              >
                                {/* Helpful Slide Text Interaction Tips Banner */}
                                {!isEditMode && (
                                  <div 
                                    onClick={(e) => e.stopPropagation()}
                                    className={cn(
                                      "w-full mb-2.5 sm:mb-3.5 p-2 sm:p-2.5 rounded-xl shadow-md select-none shrink-0 transition-colors",
                                      isThemeLight
                                        ? "bg-stone-200/90 border border-stone-300/80 text-stone-800 shadow-stone-200/50"
                                        : "bg-slate-900/80 border border-purple-500/30 text-purple-200"
                                    )}
                                  >
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 sm:gap-3 text-[11px] sm:text-xs">
                                      <div className={cn("flex items-start sm:items-center gap-1.5", isThemeLight ? "text-stone-700 font-medium" : "text-purple-200")}>
                                        <span className={cn("font-extrabold shrink-0", isThemeLight ? "text-amber-700" : "text-amber-300")}>💡 Tip 1:</span>
                                        <span>Select/highlight a word to search an image or cover the word.</span>
                                      </div>
                                      <div className={cn("flex items-start sm:items-center gap-1.5", isThemeLight ? "text-indigo-950 font-medium" : "text-indigo-200")}>
                                        <span className={cn("font-extrabold shrink-0", isThemeLight ? "text-indigo-700" : "text-cyan-300")}>💡 Tip 2:</span>
                                        <span>Highlight a word and hold <kbd className={cn("px-1 py-0.5 rounded text-[9px] font-mono font-bold", isThemeLight ? "bg-stone-300 border border-stone-400 text-stone-900" : "bg-black/70 border border-white/20 text-purple-200")}>Shift</kbd> to select multiple words.</span>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* Slide Title field */}
                                {isEditMode ? (
                                  <div className="space-y-1.5 mb-4 text-left w-full max-w-2xl">
                                    <Label className={cn("text-[11px] font-extrabold uppercase tracking-wider", isThemeLight ? "text-stone-700" : "text-purple-300")}>
                                      ✏️ Slide Title
                                    </Label>
                                    <Input 
                                      value={editableSlides[index]?.title ?? slide.title} 
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditableSlides(prev => {
                                          const updated = prev.length > 0 ? [...prev] : JSON.parse(JSON.stringify(presentation?.slides || []));
                                          if (updated[index]) {
                                            updated[index] = { ...updated[index], title: val };
                                          }
                                          return updated;
                                        });
                                      }}
                                      className={cn(
                                        "font-bold h-10 rounded-xl border text-sm sm:text-base px-3 transition-colors",
                                        isThemeLight 
                                          ? "bg-white/95 border-stone-300 text-stone-900 focus:border-stone-500 shadow-sm" 
                                          : "bg-slate-950/90 border-slate-700 text-white focus:border-purple-400 shadow-md"
                                      )}
                                      placeholder="Enter slide title..."
                                    />
                                  </div>
                                ) : (
                                  <h2 className={cn("font-bold transition-all duration-300 break-words select-text cursor-text",
                                    isThemeLight ? (currentThemeObj.titleClass || "text-slate-900") : (currentThemeObj.titleClass || "text-white"),
                                    !isFullscreen 
                                      ? `mb-4 sm:mb-6 ${fontSize.titleClassName}` 
                                      : `mb-3 sm:mb-5 leading-tight font-extrabold tracking-tight ${fontSize.fullScreenTitleClassName}`
                                  )}>
                                    {renderTextWithCoverAndReveal(slide.title, index)}
                                  </h2>
                                )}

                                {/* Slide Bullet points */}
                                {isEditMode ? (
                                  <div className="space-y-3 mt-2 text-left w-full max-w-2xl">
                                    <Label className={cn("text-[11px] font-extrabold uppercase tracking-wider", isThemeLight ? "text-stone-700" : "text-purple-300")}>
                                      📝 Bullet Outline Points
                                    </Label>
                                    {(editableSlides[index]?.content ?? slide.content).map((point, ptIdx) => (
                                      <div key={ptIdx} className="flex gap-2 items-center">
                                        <Input 
                                          value={point}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setEditableSlides(prev => {
                                              const updated = prev.length > 0 ? [...prev] : JSON.parse(JSON.stringify(presentation?.slides || []));
                                              if (updated[index] && updated[index].content) {
                                                const newContent = [...updated[index].content];
                                                newContent[ptIdx] = val;
                                                updated[index] = { ...updated[index], content: newContent };
                                              }
                                              return updated;
                                            });
                                          }}
                                          className={cn(
                                            "text-xs sm:text-sm h-10 rounded-xl border px-3 transition-colors flex-1",
                                            isThemeLight 
                                              ? "bg-white/95 border-stone-300 text-stone-900 focus:border-stone-500 shadow-sm" 
                                              : "bg-slate-950/90 border-slate-700 text-white focus:border-purple-400 shadow-md"
                                          )}
                                          placeholder={`Point ${ptIdx + 1}...`}
                                        />
                                        <Button 
                                          size="icon" 
                                          variant="ghost" 
                                          onClick={() => {
                                            setEditableSlides(prev => {
                                              const updated = prev.length > 0 ? [...prev] : JSON.parse(JSON.stringify(presentation?.slides || []));
                                              if (updated[index] && updated[index].content) {
                                                const newContent = [...updated[index].content];
                                                newContent.splice(ptIdx, 1);
                                                updated[index] = { ...updated[index], content: newContent };
                                              }
                                              return updated;
                                            });
                                          }}
                                          className="h-9 w-9 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl shrink-0"
                                          title="Delete bullet point"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    ))}
                                    <Button 
                                      size="sm" 
                                      variant="outline" 
                                      onClick={() => {
                                        setEditableSlides(prev => {
                                          const updated = prev.length > 0 ? [...prev] : JSON.parse(JSON.stringify(presentation?.slides || []));
                                          if (updated[index]) {
                                            const newContent = [...(updated[index].content || []), "New slide point outline statement."];
                                            updated[index] = { ...updated[index], content: newContent };
                                          }
                                          return updated;
                                        });
                                      }}
                                      className={cn(
                                        "h-9 text-xs font-bold rounded-xl border mt-1",
                                        isThemeLight 
                                          ? "border-stone-300 bg-white/80 hover:bg-white text-stone-700" 
                                          : "border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-300"
                                      )}
                                    >
                                      <Plus className="mr-1.5 h-3.5 w-3.5 text-purple-400" /> Add slide point
                                    </Button>
                                  </div>
                                ) : (
                                  <>
                                    <ul className={cn("list-none pl-0 w-full mb-3 sm:mb-5 select-text cursor-text",
                                      align === 'center' ? 'text-center' : 'text-left',
                                      !isFullscreen 
                                        ? fontSize.className 
                                        : fontSize.fullScreenClassName
                                    )}>
                                      {renderAnimatedContent(slide.content, visibleWordCounts[index] !== undefined ? visibleWordCounts[index] : (allWordsOnSlide.current[index]?.length || Infinity), index)}
                                    </ul>
                                    {(visibleWordCounts[index] !== undefined ? visibleWordCounts[index] : (allWordsOnSlide.current[index]?.length || 0)) < (allWordsOnSlide.current[index]?.length || 0) && !isEditMode && (
                                      <p className={cn("text-xs sm:text-sm mt-2 sm:mt-3 flex items-center gap-1.5 select-none opacity-80",
                                        isThemeLight ? "text-purple-700 font-medium" : "text-purple-300/80"
                                      )}>
                                        <span>👆 Tap anywhere to reveal next point</span>
                                        <span className={isThemeLight ? "text-stone-400" : "text-slate-500"}>•</span>
                                        <span className={isThemeLight ? "text-stone-600" : "text-slate-400"}>or click &quot;Reveal All&quot; above</span>
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>

                              {/* Beautiful dynamic slide photo with auto-fit, vertical stretch and interactive zoom */}
                              {hasSlidePhoto && (
                                <div className={cn(
                                  "w-full select-none flex flex-col items-center justify-center",
                                  !isFullscreen && "animate-in zoom-in-95 duration-500 md:w-[54%] flex-1 min-h-[350px] h-full my-auto",
                                  isFullscreen && "w-full lg:w-[56%] xl:w-[58%] shrink-0 flex items-center justify-center mt-3 sm:mt-4 lg:my-auto lg:h-full mb-4 lg:mb-0 pb-2 lg:pb-0"
                                )}>
                                  {brokenSlideImages[index] ? (
                                    <div className={cn(
                                      "relative w-full rounded-2xl overflow-hidden border p-3 sm:p-5 flex flex-col items-center justify-center text-center backdrop-blur-md transition-all duration-300",
                                      isThemeLight
                                        ? "bg-amber-500/10 border-amber-500/25 text-stone-800 shadow-sm"
                                        : "bg-slate-900/90 border-amber-500/30 text-slate-100 shadow-[0_15px_40px_rgba(245,158,11,0.12)]",
                                      isFullscreen
                                        ? "min-h-[140px] max-h-[200px] sm:min-h-[220px] lg:h-[76vh] xl:h-[80vh] lg:min-h-[520px] lg:max-h-none"
                                        : "min-h-[240px] md:min-h-[440px]"
                                    )}>
                                      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-purple-500/10 pointer-events-none" />
                                      
                                      {regeneratingSlide[index] ? (
                                        <div className="relative z-10 flex flex-col items-center gap-3">
                                          <div className="relative">
                                            <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
                                              <Loader2 className="h-6 w-6 text-purple-400 animate-spin" />
                                            </div>
                                            <Sparkles className="h-4 w-4 text-amber-400 absolute -top-1 -right-1 animate-pulse" />
                                          </div>
                                          <div className="space-y-1">
                                            <p className="text-xs font-black text-slate-100 uppercase tracking-wider">Generating Image...</p>
                                            <p className="text-[11px] text-slate-400 max-w-[220px] truncate">
                                              Topic: "{slide.title}"
                                            </p>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="relative z-10 flex flex-col items-center gap-3 w-full max-w-xs">
                                          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
                                            <ImageOff className="h-6 w-6" />
                                          </div>
                                          
                                          <div className="space-y-1">
                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                                              <AlertCircle className="h-3 w-3" /> Image Failed to Load
                                            </div>
                                            <p className="text-xs text-slate-300 font-medium leading-snug pt-0.5">
                                              The visual for this slide is broken or unavailable.
                                            </p>
                                          </div>

                                          <div className="flex flex-col gap-2 w-full pt-1">
                                            <Button
                                              size="sm"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleRegenerateSlideImage(index, slide.title);
                                              }}
                                              className="w-full h-9 text-xs font-black rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md shadow-indigo-500/25 transition-all hover:scale-[1.02] active:scale-95"
                                            >
                                              <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-300 animate-pulse" /> Generate New Image
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleOpenSideSearchForSlide(index, slide.title);
                                              }}
                                              className="w-full h-9 text-xs font-bold rounded-xl border-slate-700 bg-slate-950/80 hover:bg-slate-800 text-slate-200 shadow-sm transition-all hover:scale-[1.02] active:scale-95"
                                            >
                                              <PanelRightOpen className="mr-1.5 h-3.5 w-3.5 text-purple-400" /> Search Visual Image on Side
                                            </Button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="relative group w-full h-full flex flex-col items-center justify-center">
                                      <div 
                                        className={cn(
                                          "relative w-full flex items-center justify-center rounded-2xl overflow-hidden border select-none transition-all",
                                          isFullscreen
                                            ? "h-[28vh] min-h-[160px] max-h-[240px] sm:h-[38vh] sm:max-h-[340px] md:h-[48vh] md:max-h-[440px] lg:h-[76vh] lg:min-h-[520px] lg:max-h-[82vh] xl:h-[80vh] xl:min-h-[600px] xl:max-h-[84vh] bg-black/20 backdrop-blur-sm border-white/10 shadow-2xl"
                                            : "h-[360px] sm:h-[420px] md:h-[500px] lg:h-[560px] min-h-[340px] md:min-h-[460px] lg:min-h-[560px] border-white/15 bg-slate-950/80 shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-md"
                                        )}
                                        onClick={(e) => e.stopPropagation()}
                                        onMouseDown={(slideImageZooms[index] || 1) > 1 ? (e) => handleSlideImageMouseDown(index, e) : undefined}
                                        onMouseMove={(slideImageZooms[index] || 1) > 1 ? (e) => handleSlideImageMouseMove(index, e) : undefined}
                                        onMouseUp={handleSlideImageMouseUp}
                                        onMouseLeave={handleSlideImageMouseUp}
                                        onTouchStart={(slideImageZooms[index] || 1) > 1 ? (e) => handleSlideImageTouchStart(index, e) : undefined}
                                        onTouchMove={(slideImageZooms[index] || 1) > 1 ? (e) => handleSlideImageTouchMove(index, e) : undefined}
                                        onTouchEnd={handleSlideImageMouseUp}
                                        onWheel={(e) => handleSlideImageWheel(index, e)}
                                      >
                                        <div className={cn(
                                          "w-full h-full flex items-center justify-center overflow-hidden",
                                          slideImageFitModes[index] === 'cover' ? "p-0" : "p-1.5 sm:p-2.5"
                                        )}>
                                          <div 
                                            className="relative w-full h-full flex items-center justify-center"
                                            style={{
                                              transform: `translate(${slideImagePans[index]?.x || 0}px, ${slideImagePans[index]?.y || 0}px) scale(${slideImageZooms[index] || 1})`,
                                              transformOrigin: "center center",
                                              transition: (isDraggingSlide || (slideImageZooms[index] || 1) <= 1) ? "none" : "transform 0.15s ease-out"
                                            }}
                                          >
                                            <img
                                              src={slidePhotos[index] || (slide as any).photoUrl}
                                              alt={slide.title}
                                              onError={() => {
                                                const activeSrc = slidePhotos[index] || (slide as any).photoUrl || '';
                                                if (activeSrc.startsWith('http') && !activeSrc.includes('/api/image-proxy')) {
                                                  setSlidePhotos(prev => ({
                                                    ...prev,
                                                    [index]: `/api/image-proxy?url=${encodeURIComponent(activeSrc)}`
                                                  }));
                                                } else {
                                                  setBrokenSlideImages(prev => ({ ...prev, [index]: true }));
                                                }
                                              }}
                                              className={cn(
                                                "w-full h-full max-w-full max-h-full object-contain select-none pointer-events-auto rounded-xl drop-shadow-md block",
                                                slideImageFitModes[index] === 'cover' && "!w-full !h-full !max-w-none !max-h-none !object-cover !rounded-none",
                                                slideImageFitModes[index] === 'fill' && "!w-full !h-full !max-w-none !max-h-none object-fill",
                                                (slideImageZooms[index] || 1) > 1 && activeDrawSlideIndex !== index ? (isDraggingSlide ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
                                              )}
                                              draggable={false}
                                            />

                                            {/* Digital Annotation Canvas Overlay */}
                                            <SlideAnnotationCanvas
                                              slideIndex={index}
                                              isActive={activeDrawSlideIndex === index}
                                              tool={drawingTool}
                                              color={drawingColor}
                                              size={drawingThickness}
                                              strokes={slideDrawings[index] || []}
                                              onAddStroke={(newStroke) => {
                                                setSlideDrawings(prev => ({
                                                  ...prev,
                                                  [index]: [...(prev[index] || []), newStroke]
                                                }));
                                                if (autoHideDrawToolbar) {
                                                  setIsDrawToolbarCollapsed(true);
                                                }
                                              }}
                                            />
                                          </div>
                                        </div>

                                        {/* Top Controls Overlay (Fit Mode, Expand Lightbox, Regenerate & Side Search) */}
                                        <div className="absolute top-2 inset-x-2 z-20 flex items-center justify-between gap-1 max-w-full overflow-x-auto no-scrollbar py-0.5 opacity-90 group-hover:opacity-100 transition-opacity pointer-events-auto select-none">
                                          {/* Clear Segmented Fit Mode Selector: Full Picture vs Fill Frame */}
                                          <div className="flex items-center gap-0.5 sm:gap-1 bg-black/90 p-1 rounded-xl border border-white/20 shadow-lg shrink-0">
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              title="Display entire uncropped image (100% full picture)"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setSlideImageFitModes(prev => ({ ...prev, [index]: 'contain' }));
                                              }}
                                              className={cn(
                                                "h-7 px-2 sm:px-2.5 text-[10px] font-black rounded-lg transition-all flex items-center gap-1",
                                                (slideImageFitModes[index] || 'contain') === 'contain'
                                                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                                                  : "text-slate-300 hover:text-white hover:bg-white/10"
                                              )}
                                            >
                                              <Scan className="h-3.5 w-3.5 text-cyan-300" />
                                              <span className="hidden sm:inline">Full Picture (Auto)</span>
                                              <span className="sm:hidden">Full</span>
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              title="Fill entire box (may crop outer edges)"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setSlideImageFitModes(prev => ({ ...prev, [index]: 'cover' }));
                                              }}
                                              className={cn(
                                                "h-7 px-2 sm:px-2.5 text-[10px] font-black rounded-lg transition-all flex items-center gap-1",
                                                slideImageFitModes[index] === 'cover'
                                                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                                                  : "text-slate-300 hover:text-white hover:bg-white/10"
                                              )}
                                            >
                                              <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
                                              <span className="hidden sm:inline">Fill Frame</span>
                                              <span className="sm:hidden">Fill</span>
                                            </Button>
                                          </div>

                                          <div className="flex items-center gap-1 shrink-0">
                                            {/* Digital Marker / Pen Button */}
                                            <Button
                                              size="sm"
                                              variant={activeDrawSlideIndex === index ? "default" : "secondary"}
                                              title="Digital Pen & Marker - Draw or write directly on this picture"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                if (activeDrawSlideIndex === index) {
                                                  if (isDrawToolbarCollapsed) {
                                                    setIsDrawToolbarCollapsed(false);
                                                  } else {
                                                    setActiveDrawSlideIndex(null);
                                                  }
                                                } else {
                                                  setActiveDrawSlideIndex(index);
                                                  setIsDrawToolbarCollapsed(false);
                                                }
                                              }}
                                              className={cn(
                                                "h-7 px-2 sm:px-2.5 text-[10px] font-bold rounded-lg border shadow-md flex items-center gap-1 transition-all",
                                                activeDrawSlideIndex === index
                                                  ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-400 shadow-[0_0_12px_rgba(168,85,247,0.5)]"
                                                  : "bg-black/90 hover:bg-black text-white border-white/15"
                                              )}
                                            >
                                              <PenTool className="h-3.5 w-3.5 text-amber-300" />
                                              <span className="hidden sm:inline">{activeDrawSlideIndex === index ? (isDrawToolbarCollapsed ? "Tools Hidden" : "Drawing...") : "Draw / Pen"}</span>
                                              <span className="sm:hidden">{activeDrawSlideIndex === index ? "Draw" : "Pen"}</span>
                                              {slideDrawings[index] && slideDrawings[index].length > 0 && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse ml-0.5" />
                                              )}
                                            </Button>

                                            {/* Expand / Detailed Full View */}
                                            <Button
                                              size="icon"
                                              variant="secondary"
                                              title="Expand image to large fullscreen view"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setIsLightboxError(false);
                                                setActiveLightboxImage({
                                                  url: slidePhotos[index] || (slide as any).photoUrl,
                                                  title: slide.title,
                                                  index
                                                });
                                                setLightboxZoom(1);
                                                setLightboxPan({ x: 0, y: 0 });
                                              }}
                                              className="h-7 w-7 rounded-lg bg-black/85 hover:bg-black text-white border border-white/15 shadow-md"
                                            >
                                              <Maximize2 className="h-3.5 w-3.5 text-blue-300" />
                                            </Button>

                                            <Button
                                              size="sm"
                                              variant="secondary"
                                              title="Generate a new image related to this slide topic"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleRegenerateSlideImage(index, slide.title);
                                              }}
                                              className="h-7 px-2 text-[10px] font-bold rounded-lg bg-black/85 hover:bg-black text-white border border-white/15 shadow-md flex items-center gap-1"
                                            >
                                              <RefreshCw className={cn("h-3 w-3 text-purple-400", regeneratingSlide[index] && "animate-spin")} />
                                              <span className="hidden sm:inline">Change</span>
                                            </Button>

                                            <Button
                                              size="sm"
                                              variant="secondary"
                                              title="Search visual images on the side panel"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleOpenSideSearchForSlide(index, slide.title);
                                              }}
                                              className="h-7 px-2 text-[10px] font-bold rounded-lg bg-black/85 hover:bg-black text-white border border-white/15 shadow-md flex items-center gap-1"
                                            >
                                              <PanelRightOpen className="h-3 w-3 text-indigo-400" />
                                              <span className="hidden sm:inline">Search</span>
                                            </Button>
                                          </div>
                                        </div>

                                        {/* Floating Digital Whiteboard & Marker Toolbar (Full View) */}
                                        {activeDrawSlideIndex === index && !isDrawToolbarCollapsed && (
                                          <div 
                                            className="absolute top-12 sm:top-14 inset-x-2 sm:inset-x-4 z-30 flex flex-wrap items-center justify-between gap-2 p-2 sm:p-2.5 rounded-2xl bg-slate-950/95 border border-purple-500/40 shadow-[0_15px_35px_rgba(0,0,0,0.8)] backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200 pointer-events-auto select-none"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            {/* Tools Selector (Pen, Highlighter, Eraser) */}
                                            <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10">
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setDrawingTool('pen')}
                                                className={cn(
                                                  "h-7 px-2.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5",
                                                  drawingTool === 'pen'
                                                    ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                                                    : "text-slate-300 hover:text-white hover:bg-white/10"
                                                )}
                                                title="Solid Ink Pen"
                                              >
                                                <PenTool className="h-3.5 w-3.5 text-amber-300" />
                                                <span className="hidden sm:inline">Pen</span>
                                              </Button>

                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setDrawingTool('highlighter')}
                                                className={cn(
                                                  "h-7 px-2.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5",
                                                  drawingTool === 'highlighter'
                                                    ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                                                    : "text-slate-300 hover:text-white hover:bg-white/10"
                                                )}
                                                title="Highlighter Marker (Translucent)"
                                              >
                                                <Highlighter className="h-3.5 w-3.5 text-yellow-300" />
                                                <span className="hidden sm:inline">Marker</span>
                                              </Button>

                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setDrawingTool('eraser')}
                                                className={cn(
                                                  "h-7 px-2.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5",
                                                  drawingTool === 'eraser'
                                                    ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                                                    : "text-slate-300 hover:text-white hover:bg-white/10"
                                                )}
                                                title="Precision Eraser (Freehand)"
                                              >
                                                <Eraser className="h-3.5 w-3.5 text-rose-300" />
                                                <span className="hidden sm:inline">Eraser</span>
                                              </Button>
                                            </div>

                                            {/* Color Palette (dimmed when eraser is active) */}
                                            <div className={cn(
                                              "flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10 transition-opacity",
                                              drawingTool === 'eraser' && "opacity-40 pointer-events-none"
                                            )}>
                                              {MARKER_COLORS.map((c) => (
                                                <button
                                                  key={c.hex}
                                                  type="button"
                                                  onClick={() => { setDrawingColor(c.hex); if (drawingTool === 'eraser') setDrawingTool('pen'); }}
                                                  title={c.name}
                                                  className={cn(
                                                    "w-5 h-5 sm:w-6 sm:h-6 rounded-full border transition-all transform hover:scale-110",
                                                    drawingColor === c.hex
                                                      ? "ring-2 ring-purple-400 ring-offset-1 ring-offset-black scale-110 border-white shadow-[0_0_8px_rgba(255,255,255,0.6)]"
                                                      : "border-black/50 opacity-80 hover:opacity-100"
                                                  )}
                                                  style={{ backgroundColor: c.hex }}
                                                />
                                              ))}

                                              {/* Custom Color Input */}
                                              <label className="relative cursor-pointer w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-tr from-rose-500 via-yellow-400 to-indigo-500 border border-white/40 flex items-center justify-center hover:scale-110 transition-transform">
                                                <input 
                                                  type="color" 
                                                  value={drawingColor} 
                                                  onChange={(e) => { setDrawingColor(e.target.value); if (drawingTool === 'eraser') setDrawingTool('pen'); }} 
                                                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                                                  title="Pick Custom Color"
                                                />
                                                <Palette className="h-2.5 w-2.5 text-white drop-shadow" />
                                              </label>
                                            </div>

                                            {/* Thickness Selector */}
                                            <div className="flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-white/10">
                                              {MARKER_THICKNESSES.map((t) => (
                                                <button
                                                  key={t.value}
                                                  type="button"
                                                  onClick={() => setDrawingThickness(t.value)}
                                                  title={`Thickness: ${t.label} (${t.value}px)`}
                                                  className={cn(
                                                    "h-6 px-1.5 sm:px-2 rounded-lg flex items-center gap-1 text-[10px] font-bold transition-all",
                                                    drawingThickness === t.value
                                                      ? "bg-purple-600 text-white shadow"
                                                      : "text-slate-400 hover:text-white hover:bg-white/10"
                                                  )}
                                                >
                                                  <span 
                                                    className={cn("rounded-full", t.dotSize)} 
                                                    style={{ backgroundColor: drawingTool === 'eraser' ? '#ffffff' : drawingColor }} 
                                                  />
                                                  <span className="hidden md:inline">{t.label}</span>
                                                </button>
                                              ))}
                                            </div>

                                            {/* Optional Hide Button & Auto-hide */}
                                            <div className="flex items-center gap-1.5">
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setIsDrawToolbarCollapsed(true)}
                                                className="h-7 px-2.5 text-xs font-bold text-purple-200 hover:text-white bg-purple-950/50 hover:bg-purple-900/70 border border-purple-500/40 rounded-xl flex items-center gap-1.5 transition-all shadow-sm"
                                                title="Hide toolbar so it doesn't block the picture at the top (drawing remains active)"
                                              >
                                                <EyeOff className="h-3.5 w-3.5 text-cyan-300" />
                                                <span className="text-[11px] font-bold">Hide Bar</span>
                                              </Button>

                                              <label 
                                                className="hidden lg:flex items-center gap-1.5 text-[10px] text-slate-300 font-bold cursor-pointer bg-black/60 px-2 py-1 rounded-xl border border-white/10 hover:text-white select-none transition-colors"
                                                title="Automatically collapse toolbar when drawing begins"
                                              >
                                                <input 
                                                  type="checkbox" 
                                                  checked={autoHideDrawToolbar} 
                                                  onChange={(e) => setAutoHideDrawToolbar(e.target.checked)} 
                                                  className="w-3.5 h-3.5 rounded accent-purple-500 cursor-pointer" 
                                                />
                                                <span>Auto-hide</span>
                                              </label>
                                            </div>

                                            {/* Actions (Undo, Clear, Done) */}
                                            <div className="flex items-center gap-1 ml-auto">
                                              <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => handleUndoDrawing(index)}
                                                disabled={!slideDrawings[index] || slideDrawings[index].length === 0}
                                                className="h-7 w-7 text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 rounded-lg"
                                                title="Undo last stroke"
                                              >
                                                <Undo2 className="h-3.5 w-3.5" />
                                              </Button>

                                              <Button
                                                size="icon"
                                                variant="ghost"
                                                onClick={() => handleClearDrawings(index)}
                                                disabled={!slideDrawings[index] || slideDrawings[index].length === 0}
                                                className="h-7 w-7 text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 rounded-lg"
                                                title="Clear all drawings on this slide"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </Button>

                                              <Button
                                                size="sm"
                                                onClick={() => {
                                                  setActiveDrawSlideIndex(null);
                                                  setIsDrawToolbarCollapsed(false);
                                                }}
                                                className="h-7 px-3 text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-md transition-all ml-1 flex items-center gap-1"
                                                title="Finished drawing / Hide toolbar"
                                              >
                                                <Check className="h-3.5 w-3.5" />
                                                <span>Done</span>
                                              </Button>
                                            </div>
                                          </div>
                                        )}

                                        {/* Collapsed Compact Floating Marker Pill (Unblocks view of the generated picture at the top) */}
                                        {activeDrawSlideIndex === index && isDrawToolbarCollapsed && (
                                          <div 
                                            className="absolute top-12 sm:top-14 right-2 sm:right-4 z-30 flex items-center gap-1.5 p-1.5 px-3 rounded-2xl bg-slate-950/90 border border-purple-500/50 shadow-2xl backdrop-blur-xl animate-in fade-in duration-200 pointer-events-auto select-none"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            {/* Active Feature Indicator */}
                                            <div className="flex items-center gap-1.5 pr-2 border-r border-white/15">
                                              <span 
                                                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/50 shrink-0" 
                                                style={{ backgroundColor: drawingTool === 'eraser' ? '#ffffff' : drawingColor }} 
                                              />
                                              <span className="text-[10px] font-extrabold text-purple-200 capitalize tracking-wide">
                                                {drawingTool} ({drawingThickness}px)
                                              </span>
                                            </div>

                                            {/* Expand / Show Full Toolbar */}
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              onClick={() => setIsDrawToolbarCollapsed(false)}
                                              className="h-6 px-2.5 text-[10px] font-black bg-purple-600/40 hover:bg-purple-600 text-white rounded-lg flex items-center gap-1 transition-all shadow-sm"
                                              title="Show full toolbar, colors & thickness settings"
                                            >
                                              <Eye className="h-3 w-3 text-cyan-300" />
                                              <span>Show Tools</span>
                                            </Button>

                                            {/* Quick Undo */}
                                            <Button
                                              size="icon"
                                              variant="ghost"
                                              onClick={() => handleUndoDrawing(index)}
                                              disabled={!slideDrawings[index] || slideDrawings[index].length === 0}
                                              className="h-6 w-6 text-slate-300 hover:text-white rounded-lg disabled:opacity-30"
                                              title="Undo last stroke"
                                            >
                                              <Undo2 className="h-3 w-3" />
                                            </Button>

                                            {/* Done / Finish drawing */}
                                            <Button
                                              size="sm"
                                              onClick={() => {
                                                setActiveDrawSlideIndex(null);
                                                setIsDrawToolbarCollapsed(false);
                                              }}
                                              className="h-6 px-2 text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center gap-0.5 transition-all shadow-sm"
                                              title="Finish drawing"
                                            >
                                              <Check className="h-3 w-3" />
                                              <span>Done</span>
                                            </Button>
                                          </div>
                                        )}

                                        {/* Bottom Controls Overlay: Zoom In, Zoom Out, Reset, and Pan Nudge */}
                                        <div className="absolute bottom-2 inset-x-2 z-20 flex items-center justify-between gap-1 max-w-full overflow-x-auto no-scrollbar pointer-events-auto">
                                          {/* Pan hint when zoomed */}
                                          {(slideImageZooms[index] || 1) > 1 ? (
                                            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/90 border border-purple-500/30 text-[9px] font-mono text-purple-300 shadow-md shrink-0">
                                              <Move className="h-2.5 w-2.5 animate-pulse" />
                                              <span className="hidden sm:inline">Drag image to pan</span>
                                              <span className="sm:hidden">Drag to pan</span>
                                            </div>
                                          ) : (
                                            <p className="text-[9px] text-white/70 font-mono italic bg-black/75 px-1.5 py-0.5 rounded truncate max-w-[120px] sm:max-w-none shrink-0">
                                              Source: {photoSource}
                                            </p>
                                          )}

                                          {/* Zoom Controls Pill with Quick Reset to Full Picture */}
                                          <div 
                                            className="flex items-center gap-1 bg-black/90 p-1 rounded-xl border border-white/15 shadow-xl text-white ml-auto shrink-0"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            {((slideImageZooms[index] || 1) !== 1 || (slideImagePans[index]?.x || 0) !== 0 || (slideImagePans[index]?.y || 0) !== 0 || slideImageFitModes[index] === 'cover') && (
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleZoomSlideImage(index, 'reset');
                                                  setSlideImageFitModes(prev => ({ ...prev, [index]: 'contain' }));
                                                }}
                                                className="h-6 px-1.5 sm:px-2 text-[10px] font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 hover:bg-cyan-900/90 rounded-lg flex items-center gap-1 mr-1"
                                                title="Reset to 100% uncropped full picture"
                                              >
                                                <RotateCcw className="h-3 w-3" />
                                                <span className="hidden sm:inline">Full Picture</span>
                                                <span className="sm:hidden">Reset</span>
                                              </Button>
                                            )}
                                            <Button
                                              size="icon"
                                              variant="ghost"
                                              onClick={(e) => { e.stopPropagation(); handleZoomSlideImage(index, 'out'); }}
                                              className="h-6 w-6 text-white hover:bg-white/20 rounded-lg"
                                              title="Zoom Out"
                                              disabled={(slideImageZooms[index] || 1) <= 0.6}
                                            >
                                              <ZoomOut className="h-3.5 w-3.5" />
                                            </Button>
                                            <button
                                              onClick={(e) => { e.stopPropagation(); handleZoomSlideImage(index, 'reset'); }}
                                              className="text-[10px] text-white/90 hover:text-white font-mono font-bold px-1.5 min-w-[36px] text-center"
                                              title="Click to reset zoom"
                                            >
                                              {Math.round((slideImageZooms[index] || 1) * 100)}%
                                            </button>
                                            <Button
                                              size="icon"
                                              variant="ghost"
                                              onClick={(e) => { e.stopPropagation(); handleZoomSlideImage(index, 'in'); }}
                                              className="h-6 w-6 text-white hover:bg-white/20 rounded-lg"
                                              title="Zoom In"
                                              disabled={(slideImageZooms[index] || 1) >= 3.5}
                                            >
                                              <ZoomIn className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* 1. Left Library Sidebar Manager */}
      <div className="lg:col-span-1 space-y-4 select-none animate-in fade-in slide-in-from-left duration-500">
        <Card className="border border-slate-800 bg-slate-900/60 backdrop-blur-md text-white rounded-3xl overflow-hidden shadow-2xl p-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm tracking-wider uppercase text-purple-400">Library Outlines</h3>
              <div className="flex items-center gap-1">
                <Button 
                  size="icon" 
                  variant="ghost" 
                  onClick={() => setShowFolderInput(!showFolderInput)} 
                  title="Create Folder"
                  className="h-8 w-8 text-slate-400 hover:text-white"
                >
                  <FolderPlus className="h-4.5 w-4.5" />
                </Button>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  onClick={handleCreateNew} 
                  title="New Outline Generator"
                  className="h-8 w-8 text-slate-400 hover:text-white"
                >
                  <Wand2 className="h-4.5 w-4.5" />
                </Button>
              </div>
            </div>

            {/* Folder creation box */}
            {showFolderInput && (
              <div className="flex gap-1.5 p-2 rounded-xl bg-slate-950/60 border border-slate-800 animate-in slide-in-from-top-2 duration-300">
                <Input 
                  placeholder="Folder name..." 
                  value={folderName} 
                  onChange={(e) => setFolderName(e.target.value)}
                  className="h-8 text-xs bg-slate-900 border-slate-700 text-white rounded-lg"
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                />
                <Button size="sm" onClick={handleCreateFolder} className="h-8 text-xs font-bold rounded-lg px-2 bg-purple-600 hover:bg-purple-500">Add</Button>
                <Button size="icon" variant="ghost" onClick={() => setShowFolderInput(false)} className="h-8 w-8 text-slate-500 hover:text-white"><X className="h-3.5 w-3.5"/></Button>
              </div>
            )}

            {/* Search outline titles */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <Input 
                placeholder="Search presentations..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 text-xs bg-slate-950/50 border-slate-800 text-white rounded-xl"
              />
            </div>

            {/* Tree View Folder list */}
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {/* Loaded folders */}
              {dbFolders.map(folder => {
                const isExpanded = expandedFolders.includes(folder.id);
                const presentationsInFolder = filteredPresentations.filter(p => p.folderId === folder.id);

                return (
                  <div key={folder.id} className="space-y-1">
                    <div className="flex items-center justify-between group p-1.5 rounded-xl hover:bg-white/5 transition-colors">
                      <div className="flex items-center gap-2 cursor-pointer flex-1 min-w-0" onClick={() => toggleFolder(folder.id)}>
                        {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-slate-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-500" />}
                        {isExpanded ? <FolderOpen className="h-4.5 w-4.5 text-yellow-500 shrink-0" /> : <Folder className="h-4.5 w-4.5 text-yellow-600 shrink-0" />}
                        <span className="text-xs font-bold truncate text-slate-200">{folder.name}</span>
                        <span className="text-[10px] text-slate-500 font-bold">({presentationsInFolder.length})</span>
                      </div>
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                        <Button size="icon" variant="ghost" className="h-6 w-6 text-slate-500 hover:text-white" onClick={() => handleRenameFolder(folder.id, folder.name)}><Edit className="h-3 w-3"/></Button>
                        <Button size="icon" variant="ghost" className="h-6 w-6 text-slate-500 hover:text-red-400" onClick={() => handleDeleteFolder(folder.id, folder.name)}><Trash2 className="h-3 w-3"/></Button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pl-6 border-l border-slate-800 ml-3 space-y-1 py-1 animate-in fade-in duration-300">
                        {presentationsInFolder.length > 0 ? (
                          presentationsInFolder.map(pres => (
                            <div 
                              key={pres.id} 
                              className={cn(
                                "flex items-center justify-between group p-1.5 rounded-lg text-xs cursor-pointer hover:bg-white/5 transition-all",
                                activeDbId === pres.id ? "bg-purple-600/40 text-purple-200 border-l-2 border-purple-500" : "text-slate-400"
                              )}
                            >
                              <div className="flex items-center gap-1.5 flex-1 min-w-0" onClick={() => loadDbPresentation(pres)}>
                                <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span className="font-medium truncate">{pres.title}</span>
                              </div>
                              <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0 ml-1 transition-opacity">
                                <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-white" onClick={() => handleRenamePresentation(pres.id, pres.title)}><Edit className="h-2.5 w-2.5"/></Button>
                                <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-white" onClick={() => setMovingPresId(movingPresId === pres.id ? null : pres.id)} title="Move Folder"><FolderSymlink className="h-2.5 w-2.5"/></Button>
                                <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-red-400" onClick={() => handleDeletePresentation(pres.id, pres.title)}><Trash2 className="h-2.5 w-2.5"/></Button>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-[10px] text-slate-600 italic pl-3 py-1">Folder is empty</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Unsorted Outlines */}
              <div className="pt-2 border-t border-slate-800/80">
                <p className="text-[10px] uppercase tracking-wider font-extrabold text-slate-500 pl-1 mb-2">Unsorted Outlines</p>
                <div className="space-y-1">
                  {filteredPresentations.filter(p => !p.folderId).length > 0 ? (
                    filteredPresentations.filter(p => !p.folderId).map(pres => (
                      <div 
                        key={pres.id} 
                        className={cn(
                          "flex items-center justify-between group p-1.5 rounded-lg text-xs cursor-pointer hover:bg-white/5 transition-all",
                          activeDbId === pres.id ? "bg-purple-600/40 text-purple-200 border-l-2 border-purple-500" : "text-slate-400"
                        )}
                      >
                        <div className="flex items-center gap-1.5 flex-1 min-w-0" onClick={() => loadDbPresentation(pres)}>
                          <FileText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          <span className="font-medium truncate">{pres.title}</span>
                        </div>
                        <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0 ml-1 transition-opacity">
                          <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-white" onClick={() => handleRenamePresentation(pres.id, pres.title)}><Edit className="h-2.5 w-2.5"/></Button>
                          <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-white" onClick={() => setMovingPresId(movingPresId === pres.id ? null : pres.id)} title="Move Folder"><FolderSymlink className="h-2.5 w-2.5"/></Button>
                          <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-red-400" onClick={() => handleDeletePresentation(pres.id, pres.title)}><Trash2 className="h-2.5 w-2.5"/></Button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-[10px] text-slate-600 italic pl-1">No unsorted outlines found</div>
                  )}
                </div>
              </div>
            </div>

            {/* Folder Move Dialog selector */}
            {movingPresId && (
              <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800 text-xs space-y-2 animate-in fade-in duration-300">
                <p className="font-bold text-slate-400 flex justify-between items-center">
                  <span>Move Outline To:</span>
                  <Button size="icon" variant="ghost" className="h-5 w-5 text-slate-500 hover:text-white animate-pulse" onClick={() => setMovingPresId(null)}><X className="h-3 w-3"/></Button>
                </p>
                <div className="space-y-1 max-h-[140px] overflow-y-auto">
                  <div 
                    onClick={() => handleMovePresentation(movingPresId, null)} 
                    className="p-1.5 rounded bg-slate-900 hover:bg-purple-950/40 text-left cursor-pointer"
                  >
                    📂 Unsorted Root
                  </div>
                  {dbFolders.map(f => (
                    <div 
                      key={f.id} 
                      onClick={() => handleMovePresentation(movingPresId, f.id)} 
                      className="p-1.5 rounded bg-slate-900 hover:bg-purple-950/40 text-left cursor-pointer"
                    >
                      📁 {f.name}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 2. Right Main Editor & Preview workspace */}
      <div className="lg:col-span-3 space-y-6 animate-in fade-in slide-in-from-right duration-500">
        {isLoading && (
          <div className="flex items-center justify-center rounded-lg border border-slate-800 bg-slate-950/60 p-12 text-white">
            <Loader2 className="mr-2 h-8 w-8 animate-spin text-purple-500" />
            <p className="ml-4 text-muted-foreground font-bold">
              Generating your presentation outline...
            </p>
          </div>
        )}

        {presentation ? (
          <div className="space-y-4 animate-in zoom-in-95 duration-500">
            {/* Outline configuration card */}
            <Card className="border border-slate-800 bg-slate-900/60 backdrop-blur-md text-white rounded-3xl overflow-hidden shadow-2xl">
              <CardHeader className="pb-4">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 sm:gap-4 w-full">
                  <div className="flex-1 min-w-0 w-full">
                    {isEditMode ? (
                      <Input 
                        value={editableTitle} 
                        onChange={(e) => setEditableTitle(e.target.value)}
                        className="text-xl sm:text-2xl font-black bg-slate-950 border-slate-800 text-white rounded-xl tracking-tight animate-pulse"
                      />
                    ) : (
                      <CardTitle className="text-xl sm:text-2xl font-black text-slate-100 flex flex-wrap items-center gap-2.5 break-words">
                        <span>{presentation.title}</span>
                        {((presentation as any).language === 'th' || /[\u0E00-\u0E7F]/.test(presentation.title)) ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                            🇹🇭 ภาษาไทย (Thai)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                            🇬🇧 English (EN)
                          </span>
                        )}
                      </CardTitle>
                    )}
                    <CardDescription className="text-slate-400 font-medium text-xs sm:text-sm mt-0.5">
                      Generated presentation outlines with {presentation.slides.length} slides.
                    </CardDescription>
                  </div>
                  <div className="w-full lg:w-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <Button 
                      onClick={handleFullScreen} 
                      variant="outline" 
                      className="h-9 sm:h-10 px-3 sm:px-4 text-xs font-bold rounded-xl border-cyan-500/50 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-900/60 hover:text-white shadow-sm flex items-center gap-1.5"
                      title="Open Fullscreen Presentation"
                    >
                      <Maximize className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Fullscreen</span>
                    </Button>
                    <Button onClick={handleCreateNew} variant="secondary" className="h-9 sm:h-10 px-3 sm:px-4 text-xs font-bold rounded-xl bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 flex items-center gap-1.5">
                      <Wand2 className="h-3.5 w-3.5 text-amber-400" />
                      <span>Create New</span>
                    </Button>
                    <Button 
                      onClick={handleClosePresentation} 
                      variant="outline" 
                      className="h-9 sm:h-10 px-3 sm:px-4 text-xs font-bold rounded-xl border-rose-900/50 bg-rose-950/20 text-rose-300 hover:bg-rose-900/40 hover:text-white flex items-center gap-1.5"
                      title="Exit and close current presentation"
                    >
                      <X className="h-3.5 w-3.5 text-rose-400" />
                      <span>Close</span>
                    </Button>
                    <Button onClick={handleDownload} variant="outline" className="h-9 sm:h-10 px-2.5 sm:px-3 text-xs font-bold rounded-xl border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white flex items-center gap-1.5">
                      <Download className="h-3.5 w-3.5" />
                      <span><span className="hidden sm:inline">Download </span>HTML</span>
                    </Button>
                    <Button 
                      onClick={handleDownloadPptx} 
                      disabled={isDownloadingPptx}
                      variant="outline" 
                      className="h-9 sm:h-10 px-2.5 sm:px-3 text-xs font-bold rounded-xl border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white flex items-center gap-1.5"
                    >
                      {isDownloadingPptx ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5 text-indigo-400" />
                      )}
                      <span><span className="hidden sm:inline">Download </span>PPTX</span>
                    </Button>
                    <Button 
                      onClick={() => {
                        const idx = api?.selectedScrollSnap() || 0;
                        setCoveredTexts(prev => ({ ...prev, [idx]: [] }));
                        setRevealedTexts(prev => ({ ...prev, [idx]: [] }));
                        toast({
                          title: "Covers Cleared 👁️",
                          description: `All covered words on Slide ${idx + 1} have been reset.`
                        });
                      }}
                      variant="outline" 
                      className="h-9 sm:h-10 px-2.5 sm:px-3 text-xs font-bold rounded-xl border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white flex items-center gap-1.5"
                    >
                      <Eye className="h-3.5 w-3.5 text-purple-400" />
                      <span><span className="hidden sm:inline">Clear </span>Covers</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 border-t border-slate-850 pt-4">
                {/* Visual Selectors bar */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 pb-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="theme-select" className="text-xs font-bold text-slate-400 uppercase tracking-widest">Theme Mode</Label>
                    <Select value={theme} onValueChange={setTheme}>
                      <SelectTrigger id="theme-select" className="bg-slate-950 border-slate-800 text-slate-200 h-10 rounded-xl">
                        <SelectValue placeholder="Select a theme" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-950 border-slate-800 text-slate-300 max-h-72">
                        {themes.map((t) => (
                          <SelectItem key={t.name} value={t.className}>
                            <div className="flex items-center gap-2">
                              <span className={cn("w-2.5 h-2.5 rounded-full border shrink-0", !t.isDark ? "bg-amber-100 border-amber-400" : "bg-indigo-950 border-indigo-500")} />
                              <span>{t.name}</span>
                              {!t.isDark && (
                                <span className="text-[9px] uppercase font-bold text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded ml-auto">Light</span>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="font-select" className="text-xs font-bold text-slate-400 uppercase tracking-widest">Font Family</Label>
                    <Select value={fontFamily} onValueChange={setFontFamily}>
                      <SelectTrigger id="font-select" className="bg-slate-950 border-slate-800 text-slate-200 h-10 rounded-xl">
                        <SelectValue placeholder="Select a font" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-950 border-slate-800 text-slate-300">
                        {fontFamilies.map((f) => (
                          <SelectItem key={f.name} value={f.className} className={f.className}>{f.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="size-select" className="text-xs font-bold text-slate-400 uppercase tracking-widest">Text Size</Label>
                    <Select value={fontSize.className} onValueChange={(value) => setFontSize(fontSizes.find(s => s.className === value) || fontSizes[3])}>
                      <SelectTrigger id="size-select" className="bg-slate-950 border-slate-800 text-slate-200 h-10 rounded-xl">
                        <SelectValue placeholder="Select a size" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-950 border-slate-800 text-slate-300">
                        {fontSizes.map((s) => (
                          <SelectItem key={s.name} value={s.className}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="transition-select" className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <span>🎬</span> Transition
                    </Label>
                    <Select value={slideTransition} onValueChange={(val: SlideTransitionEffect) => setSlideTransition(val)}>
                      <SelectTrigger id="transition-select" className="bg-slate-950 border-slate-800 text-slate-200 h-10 rounded-xl">
                        <SelectValue placeholder="Transition Effect" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-950 border-slate-800 text-slate-300">
                        {SLIDE_TRANSITIONS.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            <div className="flex items-center gap-2">
                              <span>{t.icon}</span>
                              <span>{t.name}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5 col-span-2 sm:col-span-1">
                    <Label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Alignment</Label>
                    <div className="flex gap-1 bg-slate-950 p-1 border border-slate-800 rounded-xl h-10">
                      <Button 
                        type="button" 
                        variant="ghost" 
                        onClick={() => setAlign('left')}
                        className={cn("flex-1 h-full rounded-lg text-xs gap-1 text-slate-400 hover:text-white", align === 'left' && "bg-slate-800 text-white")}
                      >
                        <AlignLeft className="h-3.5 w-3.5"/> Left
                      </Button>
                      <Button 
                        type="button" 
                        variant="ghost" 
                        onClick={() => setAlign('center')}
                        className={cn("flex-1 h-full rounded-lg text-xs gap-1 text-slate-400 hover:text-white", align === 'center' && "bg-slate-800 text-white")}
                      >
                        <AlignCenter className="h-3.5 w-3.5"/> Center
                      </Button>
                    </div>
                  </div>
                </div>

                {/* DB Save and Live Edit Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-850">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button 
                      onClick={() => {
                        if (isEditMode) {
                          applyEditedSlidesAndReveal(editableSlides, editableTitle);
                          setIsEditMode(false);
                          toast({
                            title: "Edits Applied ✨",
                            description: "Your updated slides are now visible."
                          });
                        } else {
                          setEditableTitle(editableTitle || presentation.title);
                          setEditableSlides(JSON.parse(JSON.stringify(presentation.slides)));
                          setIsEditMode(true);
                        }
                      }} 
                      variant="outline" 
                      className={cn("w-full sm:w-auto h-9 text-xs font-extrabold rounded-lg border-slate-800", isEditMode ? "bg-purple-950 border-purple-500 text-purple-200" : "bg-slate-950 text-slate-400")}
                    >
                      <Edit className="mr-1.5 h-3.5 w-3.5" />
                      {isEditMode ? "Done Editing" : "Edit Slide Content"}
                    </Button>
                    {isEditMode && (
                      <Button
                        onClick={handleAddNewSlide}
                        variant="outline"
                        className="h-9 text-xs font-extrabold rounded-lg border-purple-500/40 bg-purple-950/60 hover:bg-purple-900 text-purple-200"
                      >
                        <Plus className="mr-1.5 h-3.5 w-3.5" /> Add New Slide
                      </Button>
                    )}
                  </div>
                  <Button 
                    onClick={handleSaveToDb} 
                    disabled={isSavingDb} 
                    className="w-full sm:w-auto h-9 px-4 text-xs font-extrabold rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg"
                  >
                    {isSavingDb ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                    {activeDbId ? "Save Outline Changes" : "Save to Outline Library"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Quick Guide on Top (Expandable Before Entering Fullscreen) */}
            <div className={cn("mt-4 animate-in fade-in slide-in-from-top-2 duration-300 select-none", isFullscreen && "hidden")}>
              <div 
                onClick={() => setShowTips(!showTips)}
                className="flex items-center justify-between p-3.5 sm:p-4 bg-slate-900/70 border border-purple-500/30 rounded-2xl hover:bg-slate-900 hover:border-purple-500/50 transition-all cursor-pointer shadow-md group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-amber-400 text-lg">💡</span>
                  <div>
                    <span className="text-xs font-black text-slate-100 tracking-wide block sm:inline">LingoLand Interactive Slide Guide & Shortcuts</span>
                    <span className="text-[11px] text-purple-300 sm:ml-2 font-medium hidden sm:inline">(Learn text cover, image search & word reveal shortcuts)</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-purple-400 group-hover:text-purple-300 shrink-0">
                  <span>{showTips ? "Hide Quick Guide" : "Expand Quick Guide"}</span>
                  <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", showTips && "rotate-180")} />
                </div>
              </div>
              
              {showTips && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2.5 p-5 bg-slate-900/80 border border-purple-500/30 rounded-2xl animate-in slide-in-from-top-2 duration-200 shadow-xl">
                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-purple-400 uppercase tracking-widest flex items-center gap-1.5">
                      <span>🔍</span> Dynamic Visual Image Search
                    </h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Highlight any word or phrase on a slide to show the floating visual search pill. Fetch related images from <strong>Google</strong>, <strong>Bing</strong>, <strong>Pinterest</strong>, or <strong>Unsplash</strong> instantly.
                    </p>

                    <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest flex items-center gap-1.5 pt-1">
                      <span>⌨️</span> Multi-Word Selection with Shift Key
                    </h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Highlight a word, then hold the <kbd className="px-1.5 py-0.5 rounded bg-black/60 border border-white/20 text-[10px] font-mono text-purple-200 font-bold">Shift</kbd> key to easily select multiple words or longer sentences to search an image or cover the text.
                    </p>
                    
                    <h4 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5 pt-1">
                      <span>🫣</span> Classroom Cover & Reveal
                    </h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Highlight text and click <strong>&quot;Cover Text&quot;</strong> to disguise it behind a purple blur pill. Click the covered pill anytime during your presentation to reveal it to students, and click again to re-cover it!
                    </p>
                  </div>
                  
                  <div className="space-y-3">
                    <h4 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                      <span>⏳</span> Tap-to-Reveal Word Animation
                    </h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Slides start with bullet text hidden so you can reveal words progressively. Tap anywhere on the slide or press the <strong>Spacebar / Right Arrow</strong> to reveal words step-by-step. Click <strong>&quot;Reveal All&quot;</strong> at any time to instantly display all text.
                    </p>

                    <h4 className="text-xs font-black text-cyan-400 uppercase tracking-widest flex items-center gap-1.5 pt-1">
                      <span>✏️</span> Digital Pen & Whiteboard Annotation
                    </h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Click the <strong>&quot;Pen / Draw&quot;</strong> button on any slide image to draw, circle, or highlight key details directly onto the picture with customizable colors and sizes.
                    </p>

                    <h4 className="text-xs font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5 pt-1">
                      <span>👁️</span> Clear Covers & Exit Fullscreen
                    </h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Click <strong>&quot;Clear Covers&quot;</strong> in the toolbar to quickly reset all covered text on the slide. Press <strong>Escape</strong> or click <strong>&quot;Exit&quot;</strong> to leave fullscreen mode.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Sliding Carousel Render */}
            <div
              ref={presentationContainerRef}
              className={cn(
                  'relative min-h-[580px] h-[78vh] max-h-[850px] w-full mt-4 select-text overflow-hidden rounded-3xl border transition-all duration-300', 
                  isThemeLight ? "bg-white border-slate-200" : "bg-slate-950 border-slate-800",
                  isFullscreen && 'fixed inset-0 z-50 w-full h-full h-[100dvh] max-h-[100dvh] !m-0 !max-h-none !min-h-none rounded-none touch-manipulation select-text overflow-hidden !transition-none overscroll-none',
                  isFullscreen && activeFullscreenBg,
                  showSplitSearch && 'flex flex-row',
                  !isEditMode && activeDrawSlideIndex === null && 'cursor-pointer'
              )}
            >
              {/* Three.js 3D Background Canvas (Disabled in fullscreen and on light themes to maintain clean readability) */}
              {presentation && !isFullscreen && (
                <ThreeBackground 
                  themeStyle={theme}
                  activeSlideIndex={current - 1}
                  threeDStyle={presentation.slides[current - 1]?.threeDObjectStyle || ''}
                  enabled={enable3D && !isFullscreen && !isThemeLight}
                />
              )}

              {/* Left Side: Slide Carousel & Overlays */}
              <div className={cn(
                "h-full flex flex-col justify-between relative",
                isFullscreen && "w-full h-full bg-transparent",
                showSplitSearch ? "flex-1 overflow-hidden" : "w-full"
              )}>
                {isFullscreen ? (
                  <>
                    {/* Fullscreen Floating Controls Bar */}
                    <div 
                      className="absolute right-2.5 sm:right-4 z-40 flex items-center gap-1.5 sm:gap-2 max-w-[95vw] overflow-x-auto scrollbar-none py-1"
                      style={{ top: 'max(0.625rem, calc(env(safe-area-inset-top, 0px) + 0.5rem))' }}
                    >
                      {/* Edit Slides Toggle in Fullscreen */}
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isEditMode) {
                            applyEditedSlidesAndReveal(editableSlides, editableTitle);
                            setIsEditMode(false);
                            toast({
                              title: "Edits Applied ✨",
                              description: "Your updated slides are now visible."
                            });
                          } else {
                            setEditableTitle(editableTitle || presentation.title);
                            setEditableSlides(JSON.parse(JSON.stringify(presentation.slides)));
                            setIsEditMode(true);
                          }
                        }}
                        variant="secondary"
                        size="sm"
                        className={cn(
                          "h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 rounded-xl shadow-lg transition-all active:scale-95 border shrink-0",
                          isEditMode 
                            ? "bg-purple-600 hover:bg-purple-500 text-white border-purple-400 shadow-purple-500/30" 
                            : "bg-slate-950 hover:bg-slate-900 text-white border-white/20"
                        )}
                        title={isEditMode ? "Done Editing Slides" : "Edit Slide Content directly in Fullscreen"}
                      >
                        <Edit className="h-3.5 w-3.5 text-amber-400" />
                        <span className="text-xs font-bold">{isEditMode ? "Done Editing" : "Edit Slides"}</span>
                      </Button>

                      {/* Add New Slide Button in Fullscreen */}
                      {isEditMode && (
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddNewSlide();
                          }}
                          variant="secondary"
                          size="sm"
                          className="h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 bg-purple-700 hover:bg-purple-600 text-white border border-purple-400 rounded-xl shadow-lg transition-all active:scale-95 shrink-0"
                          title="Add a new slide to this presentation"
                        >
                          <Plus className="h-3.5 w-3.5 text-amber-300" />
                          <span className="text-xs font-bold">+ New Slide</span>
                        </Button>
                      )}

                      {/* Save Outline Button when editing in Fullscreen */}
                      {isEditMode && (
                        <Button
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            handleSaveToDb(); 
                          }}
                          disabled={isSavingDb}
                          variant="secondary"
                          size="sm"
                          className="h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 rounded-xl shadow-lg transition-all active:scale-95 shrink-0"
                          title="Save Changes to Library"
                        >
                          {isSavingDb ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                          <span className="text-xs font-bold">{isSavingDb ? "Saving..." : "Save"}</span>
                        </Button>
                      )}

                      {/* Reveal All / Hide Text */}
                      <Button
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          const idx = api?.selectedScrollSnap() || 0;
                          const total = allWordsOnSlide.current[idx]?.length || (editableSlides[idx] || presentation.slides[idx])?.content.flatMap(p => p.split(' ')).length || 0;
                          const curCount = visibleWordCounts[idx] ?? total;
                          setVisibleWordCounts(prev => ({
                            ...prev,
                            [idx]: curCount >= total ? 0 : total
                          }));
                        }}
                        variant="secondary"
                        size="sm"
                        className="h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 bg-slate-950 text-white hover:bg-slate-900 border border-white/20 rounded-xl shadow-lg transition-all active:scale-95 shrink-0"
                        title="Reveal all text on this slide, or hide to tap-reveal again"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                        <span className="text-xs font-bold hidden xs:inline sm:inline">
                          {(visibleWordCounts[api?.selectedScrollSnap() || 0] ?? (allWordsOnSlide.current[api?.selectedScrollSnap() || 0]?.length || 1)) >= (allWordsOnSlide.current[api?.selectedScrollSnap() || 0]?.length || 1)
                            ? "Hide Text"
                            : "Reveal All"}
                        </span>
                      </Button>

                      {/* Clear Covers */}
                      <Button
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          const idx = api?.selectedScrollSnap() || 0;
                          setCoveredTexts(prev => ({ ...prev, [idx]: [] }));
                          setRevealedTexts(prev => ({ ...prev, [idx]: [] }));
                          toast({
                            title: "Covers Cleared 👁️",
                            description: `All covered words on Slide ${idx + 1} have been reset.`
                          });
                        }}
                        variant="secondary"
                        size="sm"
                        className="h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 bg-slate-950 text-white hover:bg-slate-900 border border-white/20 rounded-xl shadow-lg shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5 text-purple-400" />
                        <span className="text-xs font-bold hidden sm:inline">Clear Covers</span>
                      </Button>

                      {/* Slide Transition Selector in Fullscreen */}
                      <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                        <Select value={slideTransition} onValueChange={(val: SlideTransitionEffect) => {
                          setSlideTransition(val);
                          toast({
                            title: "Transition Updated 🎬",
                            description: `Applied ${SLIDE_TRANSITIONS.find(t => t.id === val)?.name || val} effect.`
                          });
                        }}>
                          <SelectTrigger className="h-8 sm:h-9 px-2 sm:px-2.5 gap-1.5 bg-slate-950 text-white hover:bg-slate-900 border border-white/20 rounded-xl shadow-lg text-xs font-bold shrink-0">
                            <span className="text-sm">{SLIDE_TRANSITIONS.find(t => t.id === slideTransition)?.icon || '🎬'}</span>
                            <span className="hidden md:inline">{SLIDE_TRANSITIONS.find(t => t.id === slideTransition)?.name || 'Transition'}</span>
                          </SelectTrigger>
                          <SelectContent className="bg-slate-950 border-slate-800 text-slate-200">
                            {SLIDE_TRANSITIONS.map((opt) => (
                              <SelectItem key={opt.id} value={opt.id} className="text-xs">
                                <div className="flex items-center gap-2">
                                  <span>{opt.icon}</span>
                                  <span>{opt.name}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Exit Fullscreen */}
                      <Button
                        onClick={(e) => { e.stopPropagation(); handleFullScreen(); }}
                        variant="secondary"
                        size="sm"
                        className="h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 bg-slate-950 text-white hover:bg-slate-900 border border-white/20 rounded-xl shadow-lg shrink-0"
                      >
                        <Minimize className="h-3.5 w-3.5 text-amber-400" />
                        <span className="text-xs font-bold">Exit</span>
                      </Button>
                    </div>

                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-slate-950/95 border border-white/20 text-white/90 px-3 py-1 text-xs select-none shadow-2xl touch-manipulation">
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.preventDefault();
                          e.stopPropagation(); 
                          handleFullscreenPrev(); 
                        }}
                        disabled={current <= 1}
                        className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-transform active:scale-90 touch-manipulation"
                        title="Previous Slide"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-xs px-1 font-bold">{current} / {count}</span>
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.preventDefault();
                          e.stopPropagation(); 
                          handleFullscreenNext(); 
                        }}
                        disabled={current >= count}
                        className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-transform active:scale-90 touch-manipulation"
                        title="Next Slide"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Always visible Fullscreen button directly on presentation canvas */}
                    <Button
                      onClick={(e) => { e.stopPropagation(); handleFullScreen(); }}
                      variant="secondary"
                      size="sm"
                      className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 h-8 sm:h-9 px-2.5 sm:px-3 gap-1.5 bg-slate-900/90 text-white hover:bg-slate-800 border border-slate-700/80 shadow-xl backdrop-blur-md rounded-xl transition-all active:scale-95"
                      title="Enter Fullscreen Presentation Mode"
                    >
                      <Maximize className="h-3.5 w-3.5 text-cyan-400" />
                      <span className="text-xs font-bold uppercase tracking-wider">Full</span>
                    </Button>
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-black/50 backdrop-blur-md border border-white/10 text-white/90 px-3 py-1 text-xs select-none shadow-md touch-manipulation">
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.preventDefault();
                          e.stopPropagation(); 
                          if (api?.canScrollPrev()) api.scrollPrev(); 
                        }}
                        disabled={!api?.canScrollPrev()}
                        className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-transform active:scale-90 touch-manipulation"
                        title="Previous Slide"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono text-xs px-1 font-bold">{current} / {count}</span>
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.preventDefault();
                          e.stopPropagation(); 
                          if (api?.canScrollNext()) api.scrollNext(); 
                        }}
                        disabled={!api?.canScrollNext()}
                        className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-transform active:scale-90 touch-manipulation"
                        title="Next Slide"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
                
                {isFullscreen ? (
                  /* Dedicated Fullscreen Virtualized Presentation Deck (Single/Two-Slide Max, Zero Dropped GPU Tiles) */
                  <div 
                    className="relative w-full h-full overflow-hidden select-text touch-pan-y"
                    onTouchStart={handleFullscreenTouchStart}
                    onTouchEnd={handleFullscreenTouchEnd}
                  >
                    <style>{fullscreenKeyframeStyles}</style>
                    {(isEditMode ? (editableSlides.length > 0 ? editableSlides : (presentation?.slides || [])) : (presentation?.slides || [])).map((slide, index) => {
                      const isCurrent = index === current - 1;
                      const isExiting = index === fsExitingIndex;
                      if (!isCurrent && !isExiting) return null;

                      const isIncoming = isCurrent && fsExitingIndex !== null;
                      const animStyle = getFullscreenSlideAnimationStyle(slideTransition, isIncoming, isExiting, fsDirection);

                      return (
                        <div
                          key={`fs-slide-${index}`}
                          className={cn(
                            "absolute inset-0 w-full h-full flex flex-col select-text overflow-hidden",
                            theme,
                            fontFamily,
                            isCurrent ? "z-10" : "z-0 pointer-events-none"
                          )}
                          style={animStyle}
                          onClick={(e) => {
                            if (isEditMode || activeDrawSlideIndex !== null || showSplitSearch) return;
                            handleRevealNextWord(index);
                          }}
                        >
                          {renderSlideInner(slide, index, true)}
                        </div>
                      );
                    })}

                    {/* Desktop Side Navigation Buttons in Fullscreen */}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleFullscreenPrev(); }}
                      disabled={current <= 1}
                      className={cn(
                        "hidden md:flex absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-40 h-11 w-11 lg:h-12 lg:w-12 items-center justify-center rounded-full bg-black/75 hover:bg-black text-white border border-white/25 shadow-2xl transition-all active:scale-90",
                        current <= 1 && "opacity-0 pointer-events-none"
                      )}
                      title="Previous Slide"
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleFullscreenNext(); }}
                      disabled={current >= count}
                      className={cn(
                        "hidden md:flex absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-40 h-11 w-11 lg:h-12 lg:w-12 items-center justify-center rounded-full bg-black/75 hover:bg-black text-white border border-white/25 shadow-2xl transition-all active:scale-90",
                        current >= count && "opacity-0 pointer-events-none"
                      )}
                      title="Next Slide"
                    >
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </div>
                ) : (
                  <Carousel 
                    setApi={setApi} 
                    opts={{ 
                      watchDrag: false,
                      align: "start",
                      containScroll: "trimSnaps",
                      loop: false,
                      skipSnaps: false,
                      duration: 25,
                      dragFree: false,
                    }} 
                    className="w-full h-full select-text"
                  >
                    <CarouselContent className="-ml-4 h-full w-full">
                      {(isEditMode ? (editableSlides.length > 0 ? editableSlides : (presentation?.slides || [])) : (presentation?.slides || [])).map((slide, index) => (
                        <CarouselItem 
                          key={index} 
                          className="h-full w-full min-w-full max-w-full shrink-0 grow-0 basis-full select-text pl-4"
                        >
                          <div 
                            className={cn(
                              "w-full h-full min-w-full max-w-full flex flex-col cursor-pointer overflow-hidden transition-all duration-700 ease-out",
                              theme,
                              fontFamily
                            )}
                            style={getSlideTransitionStyle(slideTransition, index, current, false)}
                            onClick={(e) => {
                              if (isEditMode || activeDrawSlideIndex !== null || showSplitSearch) return;
                              handleRevealNextWord(index);
                            }}
                          >
                            {renderSlideInner(slide, index, false)}
                          </div>
                        </CarouselItem>
                      ))}
                    </CarouselContent>
                    <CarouselPrevious 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation(); 
                        if (api?.canScrollPrev()) api.scrollPrev();
                      }}
                      className="absolute z-40 h-10 w-10 sm:h-12 sm:w-12 rounded-full shadow-2xl transition-all active:scale-90 touch-manipulation left-2 sm:left-4 top-1/2 -translate-y-1/2 bg-slate-950/90 border border-slate-800 text-white hover:bg-slate-900" 
                    />
                    <CarouselNext 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation(); 
                        if (api?.canScrollNext()) api.scrollNext();
                      }}
                      className="absolute z-40 h-10 w-10 sm:h-12 sm:w-12 rounded-full shadow-2xl transition-all active:scale-90 touch-manipulation right-2 sm:right-4 top-1/2 -translate-y-1/2 bg-slate-950/90 border border-slate-800 text-white hover:bg-slate-900" 
                    />
                  </Carousel>
                )}

                {/* Highlighted text visual search option button */}
                {showPill && !showImageModal && !showTextModal && !activeLightboxImage && (
                  <div 
                    data-selection-pill="true"
                    className={cn(
                      "absolute z-40 transition-all duration-200 select-none animate-in fade-in zoom-in-95 flex items-center gap-1.5 bg-slate-900/95 border border-purple-500/40 p-1.5 rounded-full shadow-[0_10px_30px_rgba(99,102,241,0.5)] backdrop-blur-md",
                      "fixed bottom-24 left-1/2 -translate-x-1/2 md:absolute md:bottom-auto md:left-auto"
                    )}
                    style={typeof window !== 'undefined' && window.innerWidth >= 768 && selectionCoords ? {
                      left: `${selectionCoords.x}px`,
                      top: `${selectionCoords.y}px`,
                      transform: 'translateX(-50%)',
                    } : undefined}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShowImage(selectionText);
                      }}
                      style={{ backgroundColor: '#7c3aed', color: '#ffffff' }}
                      className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider bg-purple-600 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-full flex items-center gap-1 transition-all active:scale-95 shrink-0 shadow-sm border border-purple-400/50"
                    >
                      <Search className="h-3 w-3 text-white" /> Show Image
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCoverText(selectionText);
                      }}
                      style={{ backgroundColor: '#1e293b', color: '#f1f5f9' }}
                      className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-full flex items-center gap-1 transition-all active:scale-95 shrink-0 border border-slate-600 hover:border-purple-500/50"
                    >
                      <EyeOff className="h-3 w-3 text-purple-300" /> Cover Text
                    </button>
                  </div>
                )}

                {/* Floating glassmorphic image search modal */}
                {showImageModal && (
                  <div 
                    className="absolute inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300 select-none"
                    onClick={() => setShowImageModal(false)}
                  >
                    <div 
                      className={cn(
                        "relative bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-[0_20px_50px_rgba(99,102,241,0.3)] animate-in zoom-in-95 duration-300 text-center space-y-4 backdrop-blur-md",
                        isFullscreen ? "w-full max-w-4xl max-h-[85vh] flex flex-col justify-between" : "w-full max-w-sm sm:max-w-md"
                      )}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex justify-between items-center pb-2 border-b border-slate-850">
                        <h4 className="text-xs font-black text-purple-400 uppercase tracking-widest">
                          {isFullscreen && pickerImages.length > 0 ? "Image Picker" : "Visual Search"}
                        </h4>
                        <button 
                          onClick={() => setShowImageModal(false)}
                          className="p-1 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className={cn(
                        "relative rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center border border-slate-800 p-4",
                        isFullscreen ? "h-[60vh] min-h-[420px] max-h-[68vh] w-full flex-1" : "aspect-square w-full"
                      )}>
                        {isLoadingImage || isLoadingPicker ? (
                          <div className="flex flex-col items-center gap-3">
                            <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest animate-pulse">Searching Libraries...</p>
                          </div>
                        ) : searchImage ? (
                            <div 
                              className="w-full h-full overflow-hidden relative rounded-xl"
                              onMouseDown={(e) => {
                                if (zoomScale > 1) {
                                  e.preventDefault();
                                  setIsPanning(true);
                                  setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
                                }
                              }}
                              onMouseMove={(e) => {
                                if (isPanning && zoomScale > 1) {
                                  setPanOffset({
                                    x: e.clientX - panStart.x,
                                    y: e.clientY - panStart.y
                                  });
                                }
                              }}
                              onMouseUp={() => {
                                setIsPanning(false);
                              }}
                              onMouseLeave={() => {
                                setIsPanning(false);
                              }}
                            >
                              <img 
                                src={searchImage} 
                                alt={selectionText} 
                                className={cn(
                                  "w-full h-full object-contain animate-in fade-in zoom-in-95 duration-500 transition-transform select-none",
                                  isPanning ? "cursor-grabbing" : zoomScale > 1 ? "cursor-grab" : "cursor-default"
                                )}
                                style={{ 
                                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`, 
                                  transformOrigin: "center center",
                                  transition: isPanning ? "none" : "transform 0.15s ease-out"
                                }}
                                onError={() => {
                                  if (searchImageThumbnail && searchImage !== searchImageThumbnail) {
                                    setSearchImage(searchImageThumbnail);
                                  } else {
                                    setSearchImage(null);
                                    setImageSearchError(`The image for "${selectionText}" failed to load from the remote library.`);
                                  }
                                }}
                              />
                              
                              {/* Floating Zoom & Pan Controls Overlay */}
                              <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-2 items-end">
                                {/* Directional Panning Pad (only visible when zoomed in) */}
                                {zoomScale > 1 && (
                                  <div className="grid grid-cols-3 gap-1 bg-black/70 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-lg select-none">
                                    <div />
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => { e.stopPropagation(); handlePan('up'); }}
                                      className="h-6 w-6 text-white hover:bg-white/20 rounded-md"
                                      title="Pan Up"
                                    >
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </Button>
                                    <div />
                                    
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => { e.stopPropagation(); handlePan('left'); }}
                                      className="h-6 w-6 text-white hover:bg-white/20 rounded-md"
                                      title="Pan Left"
                                    >
                                      <ArrowLeft className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => { e.stopPropagation(); setPanOffset({ x: 0, y: 0 }); }}
                                      className="h-6 w-6 text-purple-400 hover:bg-white/20 rounded-md"
                                      title="Center View"
                                    >
                                      <Maximize className="h-3 w-3" />
                                    </Button>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => { e.stopPropagation(); handlePan('right'); }}
                                      className="h-6 w-6 text-white hover:bg-white/20 rounded-md"
                                      title="Pan Right"
                                    >
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                    
                                    <div />
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => { e.stopPropagation(); handlePan('down'); }}
                                      className="h-6 w-6 text-white hover:bg-white/20 rounded-md"
                                      title="Pan Down"
                                    >
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </Button>
                                    <div />
                                  </div>
                                )}

                                {/* Zoom Controls */}
                                <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-lg">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => { e.stopPropagation(); setZoomScale(prev => Math.max(0.5, prev - 0.25)); }}
                                    className="h-7 w-7 text-white hover:bg-white/20 hover:text-white rounded-lg"
                                    title="Zoom Out"
                                  >
                                    <ZoomOut className="h-4 w-4" />
                                  </Button>
                                  <span className="text-[10px] text-white font-mono font-bold flex items-center px-1 min-w-[32px] justify-center">
                                    {Math.round(zoomScale * 100)}%
                                  </span>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={(e) => { e.stopPropagation(); setZoomScale(prev => Math.min(3, prev + 0.25)); }}
                                    className="h-7 w-7 text-white hover:bg-white/20 hover:text-white rounded-lg"
                                    title="Zoom In"
                                  >
                                    <ZoomIn className="h-4 w-4" />
                                  </Button>
                                  {(zoomScale !== 1 || panOffset.x !== 0 || panOffset.y !== 0) && (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => { 
                                        e.stopPropagation(); 
                                        setZoomScale(1); 
                                        setPanOffset({ x: 0, y: 0 }); 
                                        setTransformOrigin("center center"); 
                                      }}
                                      className="h-7 w-7 text-purple-400 hover:bg-white/20 hover:text-purple-300 rounded-lg"
                                      title="Reset View"
                                    >
                                      <Maximize className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                        ) : imageSearchError ? (
                          (() => {
                            const fallbackEmoji = getEmojiFallback(selectionText);
                            // Show image picker in fullscreen mode when no emoji fallback and picker has images
                            if (isFullscreen && !fallbackEmoji && pickerImages.length > 0) {
                              return (
                                <div className="flex flex-col items-center justify-center gap-3 w-full h-full">
                                  {isLoadingPicker ? (
                                    <>
                                      <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
                                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Loading Images...</p>
                                    </>
                                  ) : (
                                    <div className="grid grid-cols-2 gap-2 w-full h-full overflow-y-auto">
                                      {pickerImages.map((img, idx) => (
                                        <button
                                          key={idx}
                                          onClick={() => handlePickerImageSelect(img.url, img.thumb)}
                                          className="relative aspect-square rounded-lg overflow-hidden border border-slate-700 hover:border-purple-500 hover:shadow-[0_0_15px_rgba(168,85,247,0.4)] transition-all group"
                                        >
                                          <img 
                                            src={img.thumb || img.url} 
                                            alt={img.title}
                                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                          />
                                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                                            <span className="text-white text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">Select</span>
                                          </div>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            }
                            return (
                              <div className="flex flex-col items-center justify-center text-center p-4 space-y-4 w-full">
                                {fallbackEmoji ? (
                                  <>
                                    <span className="text-7xl filter drop-shadow-[0_10px_20px_rgba(168,85,247,0.5)] animate-bounce select-none">
                                      {fallbackEmoji}
                                    </span>
                                    <div className="space-y-1">
                                      <p className="text-[11px] text-purple-300 font-extrabold uppercase tracking-widest">Emoji Fallback Loaded</p>
                                      <p className="text-[10px] text-slate-400 leading-normal font-medium">{imageSearchError}</p>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <span className="text-5xl select-none">⚠️</span>
                                    <div className="space-y-1">
                                      <p className="text-[11px] text-rose-400 font-extrabold uppercase tracking-widest">No Visual Found</p>
                                      {isFullscreen && !pickerImages.length ? (
                                        <p className="text-[10px] text-slate-400 leading-normal font-medium">Searching for images...</p>
                                      ) : (
                                        <p className="text-[10px] text-slate-400 leading-normal font-medium">{imageSearchError} No matching emoji fallback available.</p>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <p className="text-xs text-slate-500 italic">Ready to search</p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <p className="text-sm font-extrabold text-white">"{selectionText}"</p>
                        <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider leading-normal">
                          {searchImage
                            ? searchImageEngine === 'user-selected'
                              ? 'User selected from picker'
                              : searchImageEngine === 'placeholder'
                                ? 'Generated fallback image'
                                : searchImageEngine === 'unsplash-featured'
                                  ? 'Unsplash featured fallback image'
                                  : 'Dynamically fetched from Unsplash or Wikipedia'
                            : pickerImages.length > 0
                              ? 'Select an image from Unsplash'
                              : 'LingoLand Visual Search Engine'}
                        </p>

                        {/* Apply image to current slide option */}
                        {searchImage && (
                          <div className="pt-2 border-t border-slate-850">
                            <Button
                              onClick={() => {
                                const targetIdx = targetSlideIndex ?? (api?.selectedScrollSnap() ?? (current > 0 ? current - 1 : 0));
                                setSlidePhotos(prev => ({ ...prev, [targetIdx]: searchImage }));
                                setBrokenSlideImages(prev => ({ ...prev, [targetIdx]: false }));
                                setShowImageModal(false);
                                toast({
                                  title: "Slide Image Updated! 🎨",
                                  description: `Applied image to Slide ${targetIdx + 1}.`,
                                });
                              }}
                              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold h-9 rounded-xl flex items-center justify-center gap-1.5 shadow-md text-xs transition-all hover:scale-[1.01] active:scale-95"
                            >
                              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                              Apply to Slide {(targetSlideIndex ?? (api?.selectedScrollSnap() ?? (current > 0 ? current - 1 : 0))) + 1}
                            </Button>
                          </div>
                        )}

                        {/* Premium Split Search button inside Modal */}
                        {(searchImageEngine === 'placeholder' || imageSearchError || !searchImage) && (
                          <div className="pt-2.5 border-t border-slate-850 mt-2 space-y-1.5">
                            <Button 
                              onClick={() => {
                                setShowImageModal(false);
                                setShowSplitSearch(true);
                                setSplitQuery(selectionText);
                                handleSearchSplit(selectionText, activeSplitSource);
                              }}
                              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold h-9 rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/10 text-xs"
                            >
                              <Search className="h-3.5 w-3.5 animate-pulse" />
                              Search External Web Library (Split Screen)
                            </Button>
                            <div className="flex gap-2">
                              <Button 
                                onClick={() => {
                                  setShowImageModal(false);
                                  setShowSplitSearch(true);
                                  setActiveSplitSource('google');
                                  setSplitQuery(selectionText);
                                  handleSearchSplit(selectionText, 'google');
                                }}
                                variant="outline"
                                className="flex-1 h-8 text-[10px] font-bold border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-900 rounded-xl flex items-center justify-center gap-1"
                              >
                                <Globe className="h-3 w-3 text-blue-400" />
                                Google
                              </Button>
                              <Button 
                                onClick={() => {
                                  setShowImageModal(false);
                                  setShowSplitSearch(true);
                                  setActiveSplitSource('pinterest');
                                  setSplitQuery(selectionText);
                                  handleSearchSplit(selectionText, 'pinterest');
                                }}
                                variant="outline"
                                className="flex-1 h-8 text-[10px] font-bold border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-900 rounded-xl flex items-center justify-center gap-1"
                              >
                                <span className="text-[10px] text-red-500 font-extrabold">P</span>
                                Pinterest
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Floating Presentation Text Lightbox/Viewer Modal */}
              {showTextModal && (
                <div 
                  className="absolute inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300 select-none"
                  onClick={() => setShowTextModal(false)}
                >
                  <div 
                    className="relative w-full max-w-2xl bg-slate-900/95 border border-slate-800 rounded-3xl p-6 shadow-[0_20px_50px_rgba(99,102,241,0.4)] animate-in zoom-in-95 duration-300 text-center flex flex-col justify-between backdrop-blur-md min-h-[350px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Header */}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-850 select-none">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🌐</span>
                        <div className="text-left">
                          <h4 className="text-xs font-black text-purple-400 uppercase tracking-widest leading-none">
                            Presentation Text Viewer
                          </h4>
                          <p className="text-[9px] text-slate-500 font-mono mt-0.5 truncate max-w-[300px] select-all">
                            {selectedTextUrl}
                          </p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setShowTextModal(false)}
                        className="p-1 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Content View Area */}
                    <div className="flex-1 my-5 overflow-y-auto px-2 flex flex-col justify-center text-left">
                      <h2 
                        className="font-black text-slate-100 mb-3 border-l-4 border-purple-500 pl-3.5 leading-snug tracking-tight"
                        style={{ fontSize: `${textZoomScale * 1.3}rem` }}
                      >
                        {selectedTextTitle}
                      </h2>
                      <div 
                        className="bg-slate-950/40 border border-slate-850 p-5 rounded-2xl text-slate-200 leading-relaxed font-semibold select-text overflow-y-auto max-h-[250px]"
                        style={{ fontSize: `${textZoomScale}rem` }}
                      >
                        {selectedTextContent}
                      </div>
                    </div>

                    {/* Dynamic Font-Size Adjuster Panel */}
                    <div className="pt-4 border-t border-slate-850 flex flex-wrap items-center justify-between gap-4 select-none">
                      <div className="flex items-center gap-3 bg-slate-950 border border-slate-850 px-3.5 py-1.5 rounded-2xl text-[10px] font-black uppercase text-slate-400">
                        <span>Font Legibility:</span>
                        <button 
                          type="button"
                          onClick={() => setTextZoomScale(prev => Math.max(0.8, prev - 0.1))}
                          className="h-6 w-6 flex items-center justify-center bg-slate-900 border border-slate-800 rounded-lg text-xs hover:text-white"
                          title="Decrease text size"
                        >
                          A-
                        </button>
                        <span className="text-[10px] font-mono text-purple-400">
                          {Math.round(textZoomScale * 100)}%
                        </span>
                        <button 
                          type="button"
                          onClick={() => setTextZoomScale(prev => Math.min(2.5, prev + 0.1))}
                          className="h-6 w-6 flex items-center justify-center bg-slate-900 border border-slate-800 rounded-lg text-xs hover:text-white"
                          title="Increase text size"
                        >
                          A+
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(selectedTextContent);
                            toast({ title: "Copied! 📋", description: "Snippet copied to clipboard." });
                          }}
                          className="h-10 text-xs font-bold border-slate-850 bg-slate-950 text-slate-300 hover:bg-slate-900 rounded-xl"
                        >
                          Copy Snippet
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            handleInsertTextToSlide(selectedTextContent);
                            setShowTextModal(false);
                          }}
                          className="h-10 text-xs font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl shadow-md"
                        >
                          Insert to Slide
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Slide Picture Expanded High-Resolution Lightbox Modal */}
              {activeLightboxImage && (
                <div 
                  className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xl flex flex-col items-center justify-between p-4 md:p-6 animate-in fade-in duration-200 select-none"
                  onClick={() => setActiveLightboxImage(null)}
                >
                  {/* Top Bar */}
                  <div 
                    className="w-full max-w-5xl flex items-center justify-between gap-2 z-10 pointer-events-auto"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-2 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-white/15 text-white shadow-xl min-w-0 flex-1 sm:flex-initial">
                      <Sparkles className="h-4 w-4 text-purple-400 shrink-0" />
                      <span className="text-xs font-black tracking-wide truncate max-w-[130px] sm:max-w-md">
                        {activeLightboxImage.title}
                      </span>
                      <span className="text-[10px] text-purple-300/80 font-mono px-1.5 py-0.5 rounded bg-purple-950/60 border border-purple-500/20 shrink-0">
                        Slide {activeLightboxImage.index + 1}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Zoom Controls (hidden on small mobile screens to keep Close button accessible) */}
                      <div className="hidden sm:flex items-center gap-1 bg-black/60 backdrop-blur-md p-1 rounded-2xl border border-white/10 text-white shadow-xl">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={(e) => { e.stopPropagation(); setLightboxZoom(prev => Math.max(0.5, prev - 0.25)); }}
                          className="h-7 w-7 text-white hover:bg-white/20 rounded-xl"
                          title="Zoom Out"
                        >
                          <ZoomOut className="h-3.5 w-3.5" />
                        </Button>
                        <span className="text-[11px] font-mono font-bold px-2 min-w-[36px] text-center">
                          {Math.round(lightboxZoom * 100)}%
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={(e) => { e.stopPropagation(); setLightboxZoom(prev => Math.min(4, prev + 0.25)); }}
                          className="h-7 w-7 text-white hover:bg-white/20 rounded-xl"
                          title="Zoom In"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </Button>
                        {lightboxZoom !== 1 && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => { e.stopPropagation(); setLightboxZoom(1); setLightboxPan({ x: 0, y: 0 }); }}
                            className="h-7 w-7 text-purple-400 hover:bg-white/20 rounded-xl"
                            title="Reset Zoom"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      <Button
                        size="sm"
                        onClick={(e) => { e.stopPropagation(); setActiveLightboxImage(null); }}
                        className="h-8 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-xl shrink-0"
                        title="Close preview"
                      >
                        <X className="h-4 w-4" />
                        <span>Close</span>
                      </Button>
                    </div>
                  </div>

                  {/* Image Viewport */}
                  <div 
                    className="relative w-full flex-1 max-w-6xl max-h-[82vh] flex items-center justify-center overflow-hidden my-auto"
                    onClick={() => setActiveLightboxImage(null)}
                  >
                    {activeLightboxImage.url && !isLightboxError ? (
                      <img
                        src={activeLightboxImage.url}
                        alt={activeLightboxImage.title}
                        onError={() => {
                          setIsLightboxError(true);
                        }}
                        className={cn(
                          "max-w-full max-h-full object-contain transition-transform select-none rounded-2xl shadow-2xl border border-white/10",
                          lightboxZoom > 1 ? "cursor-grab" : "cursor-pointer"
                        )}
                        style={{
                          transform: `translate(${lightboxPan.x}px, ${lightboxPan.y}px) scale(${lightboxZoom})`,
                          transition: "transform 0.15s ease-out"
                        }}
                        draggable={false}
                      />
                    ) : (
                      <div className="text-center p-6 text-slate-300 text-sm max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <p className="font-semibold text-slate-200">Slide visual preview unavailable</p>
                        <p className="text-xs text-slate-400 mt-1">The image could not be loaded or is unavailable for this slide.</p>
                        <Button 
                          size="sm" 
                          variant="secondary"
                          onClick={() => setActiveLightboxImage(null)}
                          className="mt-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs"
                        >
                          Return to Presentation
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Footer hint */}
                  <div className="text-[10px] text-white/50 font-mono">
                    Click outside or press Close to return to presentation
                  </div>
                </div>
              )}

              {/* Right Side: Split Screen Visual Search Sidebar */}
              {showSplitSearch && (
                <div 
                  className="w-80 md:w-96 h-full border-l border-slate-800 bg-slate-900/95 p-5 flex flex-col shrink-0 select-none z-40 text-left animate-in slide-in-from-right duration-300"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Header */}
                  <div className="flex justify-between items-center pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <Search className="h-4.5 w-4.5 text-purple-400 animate-pulse" />
                      <h3 className="text-xs font-black text-slate-100 uppercase tracking-widest">
                        Visual Search
                      </h3>
                    </div>
                    <button 
                      onClick={() => {
                        setShowSplitSearch(false);
                        setTargetSlideIndex(null);
                      }}
                      className="p-1 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-colors"
                      title="Close Split Search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Target Slide Indicator */}
                  {targetSlideIndex !== null && (
                    <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-between text-[11px] animate-in fade-in">
                      <span className="text-purple-300 font-bold flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-400 animate-pulse" /> Target: Slide {targetSlideIndex + 1}
                      </span>
                      <button
                        onClick={() => setTargetSlideIndex(null)}
                        className="text-slate-400 hover:text-white text-[10px] font-semibold underline"
                      >
                        Reset
                      </button>
                    </div>
                  )}

                  {/* Search Input Box */}
                  <div className="relative mt-4">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                    <Input 
                      placeholder="Search web images..." 
                      value={splitQuery}
                      onChange={(e) => setSplitQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchSplit(splitQuery, activeSplitSource)}
                      className="h-10 pl-9 pr-9 text-xs bg-slate-950 border-slate-850 text-white rounded-xl placeholder-slate-500 focus:outline-none focus:border-purple-500"
                    />
                    {splitQuery && (
                      <button 
                        onClick={() => {
                          setSplitQuery("");
                          setSplitImages([]);
                        }}
                        className="absolute right-3 top-3.5 text-slate-500 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  {/* Edge-like Filters Tab Bar */}
                  <div className="flex gap-2.5 border-b border-slate-850 mt-4 pb-2 overflow-x-auto text-[10px] font-black tracking-wider uppercase text-slate-400 select-none">
                    {['ALL', 'SEARCH', 'IMAGES', 'VIDEOS'].map((tab) => (
                      <button
                        key={tab}
                        onClick={() => setActiveSplitTab(tab)}
                        className={cn(
                          "pb-1 border-b-2 px-1 transition-all",
                          activeSplitTab === tab ? "border-purple-500 text-purple-400 font-extrabold" : "border-transparent text-slate-500 hover:text-slate-300"
                        )}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  {/* Scrollable grid container */}
                  <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-3">
                    {isLoadingSplit ? (
                      <div className="grid grid-cols-2 gap-2">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div key={idx} className="relative aspect-[3/4] w-full rounded-xl bg-slate-950 border border-slate-850 animate-pulse flex items-center justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-slate-800" />
                          </div>
                        ))}
                      </div>
                    ) : activeSplitTab === 'IMAGES' ? (
                      splitImages.length > 0 ? (
                        <div className="grid grid-cols-2 gap-2">
                          {splitImages.map((img, idx) => {
                            const activeSlideIdx = targetSlideIndex ?? (api?.selectedScrollSnap() ?? (current > 0 ? current - 1 : 0));
                            return (
                              <button
                                key={idx}
                                onClick={() => {
                                  setSlidePhotos(prev => ({ ...prev, [activeSlideIdx]: img.url }));
                                  setBrokenSlideImages(prev => ({ ...prev, [activeSlideIdx]: false }));
                                  setSearchImage(img.url);
                                  setSearchImageThumbnail(img.thumb || img.url);
                                  setSearchImageEngine('user-selected');
                                  toast({
                                    title: "Slide Image Updated! 🎨",
                                    description: `Applied image to Slide ${activeSlideIdx + 1}.`,
                                  });
                                }}
                                className="relative aspect-[3/4] w-full rounded-xl overflow-hidden border border-slate-850 hover:border-purple-500 hover:shadow-[0_0_15px_rgba(168,85,247,0.4)] transition-all group bg-slate-950"
                              >
                                <img 
                                  src={img.thumb || img.url} 
                                  alt={img.title} 
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/75 transition-colors flex flex-col items-center justify-center p-2 text-center">
                                  <span className="text-[10px] text-purple-300 font-black opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-wider flex items-center gap-1">
                                    <Sparkles className="h-3 w-3 text-amber-300" /> Use on Slide {activeSlideIdx + 1}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center p-6 space-y-2 h-full text-slate-500">
                          <span className="text-3xl">🔍</span>
                          <p className="text-xs font-bold text-slate-400">No images found</p>
                          <p className="text-[10px] leading-normal font-medium">Type a word in the box above to search external photo libraries.</p>
                        </div>
                      )
                    ) : activeSplitTab === 'SEARCH' ? (
                      splitWebResults.length > 0 ? (
                        <div className="space-y-3">
                          {splitWebResults.map((result, idx) => (
                            <div key={idx} className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-850 hover:border-purple-500/50 hover:bg-slate-950 transition-all space-y-2 shadow-sm text-left">
                              <a 
                                href={result.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-xs font-black text-purple-450 hover:text-purple-350 hover:underline line-clamp-1 block"
                              >
                                {result.title}
                              </a>
                              <p className="text-[10px] text-slate-350 leading-relaxed font-medium line-clamp-3">
                                {result.snippet}
                              </p>
                              <div className="flex items-center justify-between pt-1 border-t border-slate-900/60">
                                <span className="text-[9px] text-slate-500 font-mono truncate max-w-[120px]">
                                  {result.url.replace('https://', '').replace('www.', '')}
                                </span>
                                <div className="flex gap-1.5 shrink-0">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setSelectedTextTitle(result.title);
                                        setSelectedTextContent(result.snippet);
                                        setSelectedTextUrl(result.url);
                                        setShowTextModal(true);
                                      }}
                                      className="h-6 px-2 text-[9px] font-bold border-slate-800 bg-slate-900 text-slate-300 hover:text-white rounded-lg flex items-center gap-0.5"
                                      title="View Clearly on Presentation"
                                    >
                                      🔍 View
                                    </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => navigator.clipboard.writeText(result.snippet).then(() => toast({ title: "Copied! 📋", description: "Snippet copied to clipboard." }))}
                                    className="h-6 px-2 text-[9px] font-bold border-slate-800 bg-slate-900 text-slate-300 hover:text-white rounded-lg"
                                  >
                                    Copy
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => handleInsertTextToSlide(result.snippet)}
                                    className="h-6 px-2 text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-lg"
                                  >
                                    Insert Snippet
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center p-6 space-y-2 h-full text-slate-500">
                          <span className="text-3xl">🌐</span>
                          <p className="text-xs font-bold text-slate-400">No search results found</p>
                        </div>
                      )
                    ) : activeSplitTab === 'VIDEOS' ? (
                      splitVideos.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3">
                          {splitVideos.map((video, idx) => (
                            <div key={idx} className="p-3 rounded-2xl bg-slate-950/80 border border-slate-850 space-y-2.5 shadow-sm text-left hover:border-slate-800 transition-all">
                              <div 
                                onClick={() => {
                                  setActiveVideoUrl(video.embedUrl || video.url);
                                  setActiveVideoTitle(video.title);
                                  setShowVideoLightbox(true);
                                }}
                                className="relative aspect-video w-full rounded-xl overflow-hidden cursor-pointer group border border-slate-850 bg-black flex items-center justify-center"
                              >
                                <img 
                                  src={video.thumb} 
                                  alt={video.title} 
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90"
                                />
                                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors flex items-center justify-center">
                                  <div className="h-9 w-9 rounded-full bg-purple-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                    <span className="text-[10px] pl-0.5">▶</span>
                                  </div>
                                </div>
                                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 text-[9px] text-white font-mono font-bold tracking-tight">
                                  {video.duration}
                                </span>
                              </div>
                              <div className="space-y-1">
                                <h4 className="text-[11px] font-black text-slate-200 line-clamp-1 leading-normal">
                                  {video.title}
                                </h4>
                                <div className="flex justify-between items-center text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                                  <span>{video.channel}</span>
                                  <span>{video.views}</span>
                                </div>
                              </div>
                              <div className="flex gap-2 pt-1 border-t border-slate-900/60 justify-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setActiveVideoUrl(video.embedUrl || video.url);
                                    setActiveVideoTitle(video.title);
                                    setShowVideoLightbox(true);
                                  }}
                                  className="h-6.5 text-[9px] font-bold border-slate-800 bg-slate-900 text-slate-350 hover:bg-slate-800 hover:text-white rounded-lg flex-1"
                                >
                                  Watch Preview
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleInsertTextToSlide(`Video Reference: [${video.title}](${video.url})`)}
                                  className="h-6.5 text-[9px] font-black uppercase tracking-widest bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-lg flex-1"
                                >
                                  Insert Link
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center p-6 space-y-2 h-full text-slate-500">
                          <span className="text-3xl">🎥</span>
                          <p className="text-xs font-bold text-slate-400">No videos found</p>
                        </div>
                      )
                    ) : (
                      <div className="space-y-4 text-left">
                        {splitImages.length > 0 && (
                          <div className="space-y-1.5">
                            <h4 className="text-[9px] font-black uppercase tracking-widest text-purple-400">Related Images</h4>
                            <div className="flex gap-2 overflow-x-auto pb-1.5 pr-1 select-none scrollbar-none snap-x">
                              {splitImages.slice(0, 4).map((img, idx) => (
                                <button
                                  key={idx}
                                  onClick={() => {
                                    setSearchImage(img.url);
                                    setSearchImageThumbnail(img.thumb || img.url);
                                    setSearchImageEngine('user-selected');
                                    setShowImageModal(true);
                                  }}
                                  className="relative aspect-square w-24 rounded-lg overflow-hidden border border-slate-850 shrink-0 hover:border-purple-500 transition-all group snap-start bg-slate-950 animate-in fade-in duration-300"
                                >
                                  <img src={img.thumb || img.url} alt={img.title} className="w-full h-full object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {splitWebResults.length > 0 && (
                          <div className="space-y-2 animate-in fade-in duration-500">
                            <h4 className="text-[9px] font-black uppercase tracking-widest text-purple-400">Web Summaries</h4>
                            <div className="space-y-2">
                              {splitWebResults.slice(0, 2).map((res, idx) => (
                                <div key={idx} className="p-3 rounded-xl bg-slate-950/80 border border-slate-850 space-y-1 text-left">
                                  <p className="text-[10px] font-black text-indigo-400 truncate">{res.title}</p>
                                  <p className="text-[9px] text-slate-400 line-clamp-2 leading-relaxed">{res.snippet}</p>
                                  <div className="flex justify-between items-center pt-1 border-t border-slate-900/40 mt-1 select-none">
                                    <button 
                                      onClick={() => {
                                        setSelectedTextTitle(res.title);
                                        setSelectedTextContent(res.snippet);
                                        setSelectedTextUrl(res.url);
                                        setShowTextModal(true);
                                      }}
                                      className="text-[9px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest"
                                    >
                                      🔍 View Clearly
                                    </button>
                                    <button 
                                      onClick={() => handleInsertTextToSlide(res.snippet)}
                                      className="text-[9px] font-black text-purple-400 hover:text-purple-300 uppercase tracking-widest"
                                    >
                                      + Insert Snippet
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {splitVideos.length > 0 && (
                          <div className="space-y-2 animate-in fade-in duration-700">
                            <h4 className="text-[9px] font-black uppercase tracking-widest text-purple-400">Video Tutorials</h4>
                            <div className="space-y-2">
                              {splitVideos.slice(0, 2).map((vid, idx) => (
                                <div key={idx} className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-850 flex gap-2 items-center text-left">
                                  <div 
                                    onClick={() => {
                                      setActiveVideoUrl(vid.embedUrl || vid.url);
                                      setActiveVideoTitle(vid.title);
                                      setShowVideoLightbox(true);
                                    }}
                                    className="relative h-12 w-20 rounded-lg overflow-hidden shrink-0 cursor-pointer border border-slate-850 bg-black flex items-center justify-center"
                                  >
                                    <img src={vid.thumb} className="w-full h-full object-cover opacity-80" />
                                    <span className="absolute bottom-0.5 right-0.5 bg-black/90 text-[8px] text-white px-0.5 rounded font-mono">{vid.duration}</span>
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <p className="text-[9px] font-bold text-slate-200 truncate leading-snug">{vid.title}</p>
                                    <p className="text-[8px] text-slate-500 font-bold uppercase tracking-wider">{vid.channel}</p>
                                    <button 
                                      onClick={() => handleInsertTextToSlide(`Video Link: [${vid.title}](${vid.url})`)}
                                      className="text-[8px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest block"
                                    >
                                      + Insert Link
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Visual Search Engine Source Selector */}
                  <div className="pt-3 border-t border-slate-850 mt-4 space-y-2">
                    <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest text-center">
                      Choose Search Engine Source
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 justify-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEngineChange('unsplash')}
                        className={cn(
                          "h-8 text-[10px] font-bold border-slate-800 flex items-center gap-1 py-1 px-2 transition-all rounded-xl",
                          activeSplitSource === 'unsplash' 
                            ? "bg-purple-950 border-purple-500 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.3)]" 
                            : "bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white"
                        )}
                      >
                        <Search className="h-3 w-3 text-purple-400" />
                        Unsplash
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEngineChange('google')}
                        className={cn(
                          "h-8 text-[10px] font-bold border-slate-800 flex items-center gap-1 py-1 px-2 transition-all rounded-xl",
                          activeSplitSource === 'google' 
                            ? "bg-purple-950 border-purple-500 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.3)]" 
                            : "bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white"
                        )}
                      >
                        <Globe className="h-3 w-3 text-blue-400" />
                        Google
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEngineChange('pinterest')}
                        className={cn(
                          "h-8 text-[10px] font-bold border-slate-800 flex items-center gap-1 py-1 px-2 transition-all rounded-xl",
                          activeSplitSource === 'pinterest' 
                            ? "bg-purple-950 border-purple-500 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.3)]" 
                            : "bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white"
                        )}
                      >
                        <span className="text-[10px] text-red-500 font-extrabold">P</span>
                        Pinterest
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEngineChange('bing')}
                        className={cn(
                          "h-8 text-[10px] font-bold border-slate-800 flex items-center gap-1 py-1 px-2 transition-all rounded-xl",
                          activeSplitSource === 'bing' 
                            ? "bg-purple-950 border-purple-500 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.3)]" 
                            : "bg-slate-950 text-slate-300 hover:bg-slate-900 hover:text-white"
                        )}
                      >
                        <Search className="h-3 w-3 text-cyan-400" />
                        Bing
                      </Button>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="pt-3 border-t border-slate-850 mt-4 text-center">
                    <p className="text-[8px] text-slate-500 font-extrabold uppercase tracking-widest">
                      LingoLand Visual Search Engine
                    </p>
                  </div>
                </div>
              )}

              {showVideoLightbox && activeVideoUrl && (
                <div 
                  className="absolute inset-0 z-55 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none animate-in fade-in duration-300"
                  onClick={() => {
                    setShowVideoLightbox(false);
                    setActiveVideoUrl(null);
                    setActiveVideoTitle(null);
                  }}
                >
                  <div 
                    className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-[0_25px_60px_rgba(99,102,241,0.25)] animate-in zoom-in-95 duration-300 text-center space-y-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                      <h4 className="text-xs font-black text-purple-400 uppercase tracking-widest truncate max-w-[80%]">
                        {activeVideoTitle || "Educational Video Preview"}
                      </h4>
                      <button 
                        onClick={() => {
                          setShowVideoLightbox(false);
                          setActiveVideoUrl(null);
                          setActiveVideoTitle(null);
                        }}
                        className="p-1 rounded-lg text-slate-500 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-850 shadow-inner">
                      {activeVideoUrl.includes('youtube.com/embed') ? (
                        <iframe 
                          src={`${activeVideoUrl}?autoplay=1`} 
                          title={activeVideoTitle || "Video Player"}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                          allowFullScreen
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                          <Video className="h-10 w-10 text-slate-600 animate-pulse" />
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">External Video Link Available</p>
                          <a 
                            href={activeVideoUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-black uppercase rounded-xl transition-all shadow-md"
                          >
                            Open Video in New Tab
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-3 justify-end pt-2 border-t border-slate-850">
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setShowVideoLightbox(false);
                          setActiveVideoUrl(null);
                          setActiveVideoTitle(null);
                        }}
                        className="h-9 px-4 text-xs font-bold border-slate-800 bg-slate-950 text-slate-350 hover:bg-slate-900 rounded-xl"
                      >
                        Close Preview
                      </Button>
                      <Button
                        onClick={() => {
                          if (activeVideoTitle && activeVideoUrl) {
                            handleInsertTextToSlide(`Video Reference: [${activeVideoTitle}](${activeVideoUrl.replace('embed/', 'watch?v=')})`);
                            setShowVideoLightbox(false);
                          }
                        }}
                        className="h-9 px-4 text-xs font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl shadow-md"
                      >
                        Insert Video Reference Link
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className={cn('py-2 text-center text-sm text-muted-foreground font-bold', isFullscreen && 'hidden')}>
              Slide {current} of {count}
            </div>
            {!isEditMode && (
              <div className={cn("mt-2 flex items-center justify-center gap-2 rounded-full bg-slate-950 border border-slate-850 px-4 py-2 text-sm text-muted-foreground", isFullscreen && "hidden")}>
                <MousePointerClick className="h-4 w-4 text-purple-400" />
                <p className="font-bold">Click inside slides or press Spacebar to dynamically reveal content text</p>
              </div>
            )}
          </div>
        ) : (
          /* 4. Presentation Maker Generator Input Form */
          <Card className="border border-slate-800 bg-slate-900/60 backdrop-blur-md text-white rounded-3xl overflow-hidden shadow-2xl">
            <CardHeader className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white">
              <CardTitle className="font-black text-2xl tracking-tight">Presentation Maker Generator</CardTitle>
              <CardDescription className="text-gray-200">
                Enter a topic or upload your lesson plan/document, and our Genkit AI agent will construct a stunning slideshow.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              {/* 1. Presentation Language Switcher */}
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 shadow-inner space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                      <Languages className="h-5 w-5 text-purple-400" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white flex items-center gap-2">
                        Presentation Language / ภาษาในการนำเสนอ
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {presentationLanguage === 'th' ? '🇹🇭 ภาษาไทย' : '🇬🇧 English'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400">
                        Select language for titles, slide content, and educational points. Photo searches remain optimized in English.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPresentationLanguage('en')}
                      className={cn(
                        "h-8 px-3 rounded-lg text-xs font-bold transition-all",
                        presentationLanguage === 'en'
                          ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20"
                          : "text-slate-400 hover:text-white hover:bg-slate-800"
                      )}
                    >
                      🇬🇧 English (EN)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPresentationLanguage('th')}
                      className={cn(
                        "h-8 px-3 rounded-lg text-xs font-bold transition-all",
                        presentationLanguage === 'th'
                          ? "bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-md shadow-amber-500/20"
                          : "text-slate-400 hover:text-white hover:bg-slate-800"
                      )}
                    >
                      🇹🇭 ภาษาไทย (TH)
                    </Button>
                  </div>
                </div>
              </div>

              {/* 2. Topic Search & Subject Explorer */}
              <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-850 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      <h4 className="text-sm font-bold text-slate-200">
                        {presentationLanguage === 'th' ? 'ค้นหาหัวข้อวิชาเรียน & ธุรกิจ (Quick Topic Explorer)' : 'Search Topics & Subjects (Quick Explorer)'}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-400">
                      {presentationLanguage === 'th' 
                        ? 'เลือกหัวข้อวิชาเรียนในโรงเรียน ธุรกิจ หรือค้นหาเป็นภาษาไทยเพื่อสร้างสไลด์ได้ทันที'
                        : 'Explore or search pre-curated school subjects, business pitch decks, and tech topics'}
                    </p>
                  </div>

                  {/* Search Input */}
                  <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <Input
                      value={topicSearchTerm}
                      onChange={(e) => setTopicSearchTerm(e.target.value)}
                      placeholder={presentationLanguage === 'th' ? "ค้นหาวิชาเรียน, ธุรกิจ, อวกาศ..." : "Search topics, biology, startup..."}
                      className="pl-9 pr-8 h-9 text-xs bg-slate-900 border-slate-800 text-white rounded-xl placeholder:text-slate-500"
                    />
                    {topicSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setTopicSearchTerm('')}
                        className="absolute right-2.5 top-2.5 text-slate-500 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                  {[
                    { id: 'all', label: presentationLanguage === 'th' ? 'ทั้งหมด (All)' : 'All Topics', icon: Sparkles },
                    { id: 'school', label: presentationLanguage === 'th' ? '🎒 วิชาเรียน (School Subjects)' : '🎒 School Subjects', icon: GraduationCap },
                    { id: 'business', label: presentationLanguage === 'th' ? '💼 ธุรกิจ & สตาร์ทอัพ (Business)' : '💼 Business & Pitch', icon: Briefcase },
                    { id: 'other', label: presentationLanguage === 'th' ? '🚀 ทั่วไป & เทคโนโลยี (Other / Tech)' : '🚀 Other / Tech', icon: BookOpen },
                  ].map((tab) => {
                    const isActive = activeCategoryTab === tab.id;
                    return (
                      <Button
                        key={tab.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveCategoryTab(tab.id as any)}
                        className={cn(
                          "h-7 px-2.5 text-xs font-semibold rounded-lg shrink-0 transition-all border",
                          isActive
                            ? "bg-purple-600/20 text-purple-300 border-purple-500/50 shadow-sm"
                            : "bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-900"
                        )}
                      >
                        {tab.label}
                      </Button>
                    );
                  })}
                </div>

                {/* Presets Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto p-1 pr-2 scrollbar-thin">
                  {PRESET_TOPICS
                    .filter((preset) => {
                      const matchesCat = activeCategoryTab === 'all' || preset.category === activeCategoryTab;
                      const matchesLang = !topicSearchTerm ? (preset.language === presentationLanguage) : true;
                      const matchesSearch = !topicSearchTerm || 
                        preset.title.toLowerCase().includes(topicSearchTerm.toLowerCase()) ||
                        preset.categoryLabel.toLowerCase().includes(topicSearchTerm.toLowerCase()) ||
                        preset.description.toLowerCase().includes(topicSearchTerm.toLowerCase());
                      return matchesCat && matchesLang && matchesSearch;
                    })
                    .map((preset) => (
                      <div
                        key={preset.id}
                        onClick={() => {
                          form.setValue('topic', preset.title);
                          form.setValue('slideCount', preset.slideCount);
                          setPresentationLanguage(preset.language);
                          toast({
                            title: preset.language === 'th' ? "เลือกหัวข้อเรียบร้อย 🇹🇭" : "Topic Selected 🇬🇧",
                            description: preset.title,
                          });
                        }}
                        className="group text-left p-3 rounded-xl bg-slate-900/80 hover:bg-purple-950/30 border border-slate-800/80 hover:border-purple-500/50 cursor-pointer transition-all duration-200 hover:shadow-lg flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1.5 mb-1.5">
                            <span className="text-lg">{preset.icon}</span>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                {preset.categoryLabel.split(' ')[0]}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/30">
                                {preset.slideCount} slides
                              </span>
                            </div>
                          </div>
                          <p className="text-xs font-bold text-slate-100 group-hover:text-purple-300 transition-colors line-clamp-1">
                            {preset.title}
                          </p>
                          <p className="text-[11px] text-slate-400 group-hover:text-slate-300 line-clamp-2 mt-1">
                            {preset.description}
                          </p>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-500 group-hover:text-purple-400 font-bold">
                          <span>{preset.language === 'th' ? '🇹🇭 ภาษาไทย' : '🇬🇧 English'}</span>
                          <span className="group-hover:translate-x-0.5 transition-transform">Use this &rarr;</span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-6"
                >
                  <FormField
                    control={form.control}
                    name="topic"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold text-slate-200">
                          {presentationLanguage === 'th' 
                            ? 'หัวข้อการนำเสนอ หรือ เนื้อหาที่ต้องการ (Topic or Theme)'
                            : 'Topic or Presentation Theme (Optional if document uploaded)'}
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder={
                              presentationLanguage === 'th'
                                ? 'เช่น ระบบสุริยะจักรวาล, การสังเคราะห์ด้วยแสง, แผนธุรกิจสตาร์ทอัพ หรือ การตลาดดิจิทัล'
                                : 'e.g., The History of the Internet, Benefits of Regular Exercise, Startup Pitch Deck'
                            }
                            className="bg-slate-950 border-slate-800 text-white rounded-xl h-11"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Document Uploader Field */}
                  <div className="space-y-3 p-5 rounded-2xl bg-slate-950/40 border border-slate-850">
                    <Label className="text-base font-semibold text-slate-200 block">
                      Optionally Upload Document or Lesson Plan
                    </Label>
                    <p className="text-xs text-slate-450">
                      Upload a PDF, DOCX, TXT, or MD file. The AI will extract the lesson plan/document content and build a beautiful, relevant PowerPoint presentation!
                    </p>
                    
                    <div className="flex flex-col gap-3">
                      <div className="relative border-2 border-dashed border-slate-800 hover:border-purple-500/50 rounded-2xl p-6 transition-all bg-slate-950 flex flex-col items-center justify-center text-center cursor-pointer group">
                        <Input
                          type="file"
                          accept=".pdf,.docx,.txt,.md"
                          onChange={handleFileUpload}
                          disabled={isParsing}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="flex flex-col items-center gap-2 pointer-events-none select-none">
                          {isParsing ? (
                            <Loader2 className="h-10 w-10 text-purple-500 animate-spin" />
                          ) : uploadedFile ? (
                            <FileText className="h-10 w-10 text-emerald-400 group-hover:scale-110 transition-transform" />
                          ) : (
                            <FileUp className="h-10 w-10 text-slate-500 group-hover:text-purple-400 group-hover:scale-110 transition-transform" />
                          )}
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-slate-200">
                              {uploadedFile ? uploadedFile.name : "Drag & Drop or Click to Upload"}
                            </p>
                            <p className="text-[10px] text-slate-500 font-medium">
                              PDF, DOCX, TXT, or MD (Max 10MB)
                            </p>
                          </div>
                        </div>
                      </div>

                      {uploadedFile && (
                        <div className="flex justify-between items-center bg-slate-950 p-2.5 rounded-xl border border-slate-850 animate-in slide-in-from-top-2 duration-300">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 text-emerald-400 shrink-0" />
                            <span className="text-xs text-slate-300 font-bold truncate max-w-[200px]">{uploadedFile.name}</span>
                            {uploadedText && <span className="text-[9px] bg-emerald-500/10 text-emerald-400 font-mono px-1.5 py-0.5 rounded border border-emerald-500/20">Read ({Math.round(uploadedText.length / 1024)} KB)</span>}
                          </div>
                          <Button 
                            type="button" 
                            variant="ghost" 
                            onClick={() => {
                              setUploadedFile(null);
                              setUploadedText(null);
                            }}
                            className="h-7 w-7 text-slate-500 hover:text-red-400 hover:bg-slate-900 rounded-lg p-0"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Settings Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 rounded-2xl bg-slate-950/40 border border-slate-850">
                    <FormField
                      control={form.control}
                      name="slideCount"
                      render={({ field }) => (
                        <FormItem className="space-y-1.5">
                          <FormLabel className="text-base font-semibold text-slate-200">
                            Desired Number of Slides
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="3"
                              max="20"
                              className="w-full bg-slate-950 border-slate-850 text-white rounded-xl h-11"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* New Presentation Options Section */}
                    <div className="space-y-4">
                      <Label className="text-base font-semibold text-slate-200 block">
                        Visual & 3D Options
                      </Label>
                      
                      <div className="space-y-3">
                        {/* Insert Photos Options */}
                        <div className="flex flex-col gap-2.5">
                          <div className="flex items-center gap-2">
                            <input 
                              type="checkbox" 
                              id="insert-photos-checkbox" 
                              checked={insertPhotos} 
                              onChange={(e) => setInsertPhotos(e.target.checked)} 
                              className="h-4 w-4 rounded border-slate-800 bg-slate-950 text-purple-600 focus:ring-purple-500/20"
                            />
                            <Label htmlFor="insert-photos-checkbox" className="text-xs font-bold text-slate-300 cursor-pointer">
                              Insert related photos on slides
                            </Label>
                          </div>

                          {insertPhotos && (
                            <div className="pl-6 animate-in slide-in-from-top-1 duration-200 flex items-center gap-2">
                              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Source:</span>
                              <Select value={photoSource} onValueChange={(val: any) => setPhotoSource(val)}>
                                <SelectTrigger className="h-8 w-36 bg-slate-950 border-slate-850 text-slate-300 text-xs rounded-lg">
                                  <SelectValue placeholder="Photo Source" />
                                </SelectTrigger>
                                <SelectContent className="bg-slate-950 border-slate-800 text-slate-350 text-xs">
                                  <SelectItem value="google">Google Images</SelectItem>
                                  <SelectItem value="bing">Bing Images</SelectItem>
                                  <SelectItem value="unsplash">Unsplash (High-Def)</SelectItem>
                                  <SelectItem value="pinterest">Pinterest</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          {/* Slide Transition Option */}
                          <div className="space-y-1.5 w-full sm:w-auto">
                            <Label htmlFor="gen-transition-select" className="text-xs font-bold text-slate-350 flex items-center gap-1.5">
                              <span>🎬</span> Slide Transition Effect
                            </Label>
                            <Select value={slideTransition} onValueChange={(val: SlideTransitionEffect) => setSlideTransition(val)}>
                              <SelectTrigger id="gen-transition-select" className="bg-slate-950 border-slate-800 text-slate-300 text-xs h-9 rounded-xl w-full sm:w-48">
                                <SelectValue placeholder="Transition Effect" />
                              </SelectTrigger>
                              <SelectContent className="bg-slate-950 border-slate-800 text-slate-300 text-xs">
                                {SLIDE_TRANSITIONS.map((opt) => (
                                  <SelectItem key={opt.id} value={opt.id}>
                                    <div className="flex items-center gap-2">
                                      <span>{opt.icon}</span>
                                      <span>{opt.name}</span>
                                    </div>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Enable 3D Animations */}
                        <div className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            id="enable-3d-checkbox" 
                            checked={enable3D} 
                            onChange={(e) => setEnable3D(e.target.checked)} 
                            className="h-4 w-4 rounded border-slate-800 bg-slate-950 text-purple-600 focus:ring-purple-500/20"
                          />
                          <Label htmlFor="enable-3d-checkbox" className="text-xs font-bold text-slate-300 cursor-pointer">
                            Enable 3D Themes & Background Effects
                          </Label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Button type="submit" disabled={isLoading || isParsing} className="h-11 px-6 font-extrabold rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg">
                    {isLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Wand2 className="mr-2 h-4 w-4" />
                    )}
                    Generate Presentation Outline
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
