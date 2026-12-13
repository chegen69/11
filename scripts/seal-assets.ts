import fs from 'node:fs';
import path from 'node:path';
import { sealBinaryJson, sealJson } from '../src/game/vaultCrypto';

const dataDir = path.resolve(process.cwd(), 'public/game-assets/data');

const targets = [
  { src: 'levels_5000.json', out: 'levels_5000.vault', domain: 'aamoza-levels-vault-v2' },
  { src: 'lexicon.json', out: 'lexicon.vault', domain: 'aamoza-lexicon-vault-v2' },
  { src: 'meanings.json', out: 'meanings.vault', domain: 'aamoza-meanings-vault-v2' },
] as const;

for (const item of targets) {
  const srcPath = path.join(dataDir, item.src);
  const outPath = path.join(dataDir, item.out);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing source JSON: ${srcPath}`);
  }
  const parsed = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
  const sealed = sealBinaryJson(parsed, item.domain);
  fs.writeFileSync(outPath, sealed);
  console.log(`Sealed ${item.src} -> ${item.out} (${sealed.byteLength} bytes)`);
}

// Generate sealed starter bundle token for src/game/starterContent.ts
const starterPayload = {
  levels: [
    { id: 1, chapterId: 1, letters: ['گ', 'ل', 'د'], answers: ['گل', 'دل'], difficulty: 'خیلی ساده', difficultyScore: 1, rewardCoins: 10, category: 'general', source: 'curated' },
    { id: 2, chapterId: 1, letters: ['م', 'ا', 'ر'], answers: ['مار', 'رام'], difficulty: 'خیلی ساده', difficultyScore: 2, rewardCoins: 10, category: 'nature', source: 'curated' },
    { id: 3, chapterId: 1, letters: ['ن', 'ا', 'ب'], answers: ['آب', 'ناب'], difficulty: 'خیلی ساده', difficultyScore: 3, rewardCoins: 10, category: 'general', source: 'curated' },
    { id: 4, chapterId: 1, letters: ['ا', 'ب', 'د'], answers: ['آب', 'باد'], difficulty: 'خیلی ساده', difficultyScore: 4, rewardCoins: 10, category: 'general', source: 'curated' },
    { id: 5, chapterId: 1, letters: ['ش', 'ه', 'ا', 'م'], answers: ['ماه', 'شاه', 'شام'], difficulty: 'خیلی ساده', difficultyScore: 5, rewardCoins: 10, category: 'general', source: 'curated' },
    { id: 6, chapterId: 1, letters: ['ز', 'ر', 'ن', 'و'], answers: ['نور', 'روز', 'زور'], difficulty: 'خیلی ساده', difficultyScore: 6, rewardCoins: 10, category: 'general', source: 'curated' },
    { id: 7, chapterId: 1, letters: ['ا', 'ر', 'ه', 'ب'], answers: ['ابر', 'بار', 'راه', 'بهار'], difficulty: 'خیلی ساده', difficultyScore: 7, rewardCoins: 11, category: 'nature', source: 'curated' },
    { id: 8, chapterId: 1, letters: ['ی', 'ر', 'د', 'ا'], answers: ['یار', 'یاد', 'دیر', 'دریا'], difficulty: 'خیلی ساده', difficultyScore: 8, rewardCoins: 11, category: 'nature', source: 'curated' },
    { id: 9, chapterId: 1, letters: ['ب', 'ی', 'ز', 'س', 'ه'], answers: ['سبز', 'سیب', 'سبزه'], difficulty: 'خیلی ساده', difficultyScore: 9, rewardCoins: 10, category: 'nature', source: 'curated' },
    { id: 10, chapterId: 1, letters: ['ن', 'ا', 'ن', 'ا', 'و'], answers: ['نان', 'نوا', 'آوا', 'نانوا'], difficulty: 'خیلی ساده', difficultyScore: 10, rewardCoins: 22, category: 'food', source: 'curated' },
  ],
  proverbs: [
    { text: 'نابرده رنج، گنج میسر نمی‌شود', meaning: 'هیچ گنجی بدون تلاش به دست نمی‌آید؛ پشتکار کلید همه موفقیت‌هاست.', source: 'حکیم ابوالقاسم فردوسی' },
    { text: 'صبر تلخ است ولیکن برِ شیرین دارد', meaning: 'شکیبایی در آغاز دشوار است اما میوه‌ای دلپذیر و ماندگار دارد.', source: 'سعدی شیرازی' },
    { text: 'هرگز نمیرد آن که دلش زنده شد به عشق / ثبت است بر جریدهٔ عالم دوام ما', meaning: 'عاشق کار و آرزوهایت باش؛ عشق، نام تو را جاودانه می‌کند.', source: 'حافظ شیرازی' },
  ],
  meanings: [
    ['گل', 'زیباترین بخش خوشبو و رنگارنگ گیاه.'],
    ['دل', 'قلب؛ مرکز احساسات و مهر.'],
    ['مار', 'خزنده‌ای بی‌دست‌وپا با بدنی دراز و فلس‌دار.'],
    ['رام', 'آرام، مطیع و خوگرفته با انسان.'],
    ['آب', 'مایه حیات؛ مایع شفاف و گوارا.'],
    ['ناب', 'خالص، اصیل و بی‌غش.'],
    ['باد', 'جریان هوا در طبیعت؛ نسیم تند.'],
    ['ماه', 'قمر تابان زمین در آسمان شب؛ همچنین یک دوازدهم سال.'],
    ['شاه', 'پادشاه و فرمانروا؛ بهترین و بزرگ‌ترین از هر چیز.'],
    ['شام', 'هنگام غروب و سرشب؛ همچنین وعده غذای شب.'],
  ],
};

const starterToken = sealJson(starterPayload, 'aamoza-starter-vault-v2');
console.log('STARTER_TOKEN_LEN:', starterToken.length);
fs.writeFileSync(path.resolve(process.cwd(), 'scripts/.starter-token.txt'), starterToken);
