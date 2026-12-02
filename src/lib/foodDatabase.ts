export interface FoodCalorieItem {
  name: string;
  calories: number;
  aliases?: readonly string[];
}

export const DEFAULT_UNKNOWN_CALORIES = 300;

/**
 * Danh sách ~55 món ăn & thức uống Việt Nam phổ biến kèm lượng calo ước tính (kcal/phần).
 */
export const VIETNAMESE_FOOD_DATABASE: ReadonlyArray<FoodCalorieItem> = [
  { name: 'cơm gà', calories: 600, aliases: ['cơm gà xối mỡ', 'cơm gà hải nam', 'com ga'] },
  { name: 'phở bò', calories: 450, aliases: ['phở', 'phở tái', 'phở đặc biệt', 'pho bo', 'pho'] },
  { name: 'phở gà', calories: 400, aliases: ['pho ga'] },
  { name: 'bánh mì', calories: 350, aliases: ['bánh mì thịt', 'bánh mì chả', 'bánh mì ốp la', 'banh mi'] },
  { name: 'trà sữa', calories: 400, aliases: ['trà sữa trân châu', 'tra sua'] },
  { name: 'hủ tiếu', calories: 400, aliases: ['hủ tíu', 'hủ tiếu nam vang', 'hủ tiếu gõ', 'hu tieu'] },
  { name: 'xôi mặn', calories: 500, aliases: ['xôi thập cẩm', 'xoi man'] },
  { name: 'cà phê sữa', calories: 150, aliases: ['cafe sữa', 'cà phê sữa đá', 'bạc xỉu', 'bac xiu', 'ca phe sua'] },
  { name: 'cà phê đen', calories: 40, aliases: ['cafe đen', 'cà phê đen đá', 'americano', 'ca phe den'] },
  { name: 'cơm tấm', calories: 620, aliases: ['cơm tấm sườn', 'cơm sườn', 'cơm sườn bì chả', 'com tam'] },
  { name: 'cơm bình dân', calories: 550, aliases: ['cơm văn phòng', 'cơm trưa', 'cơm phần', 'com van phong'] },
  { name: 'cơm chiên', calories: 580, aliases: ['cơm rang', 'cơm chiên dương châu', 'cơm chiên trứng'] },
  { name: 'bún bò huế', calories: 520, aliases: ['bún bò', 'bun bo'] },
  { name: 'bún chả', calories: 500, aliases: ['bún chả hà nội', 'bun cha'] },
  { name: 'bún đậu mắm tôm', calories: 650, aliases: ['bún đậu', 'bun dau'] },
  { name: 'bún thịt nướng', calories: 500, aliases: ['bún nem nướng', 'bun thit nuong'] },
  { name: 'bún riêu', calories: 420, aliases: ['bún riêu cua', 'bun rieu'] },
  { name: 'bún cá', calories: 410, aliases: ['bún chả cá', 'bun ca'] },
  { name: 'bún mắm', calories: 560, aliases: ['bun mam'] },
  { name: 'bún măng vịt', calories: 460, aliases: ['bún vịt'] },
  { name: 'mì quảng', calories: 480, aliases: ['my quang', 'mi quang'] },
  { name: 'cao lầu', calories: 470, aliases: ['cao lau'] },
  { name: 'bánh canh', calories: 420, aliases: ['bánh canh cua', 'bánh canh chả cá', 'banh canh'] },
  { name: 'mì xào', calories: 520, aliases: ['mì xào bò', 'mì xào giòn', 'mi xao'] },
  { name: 'mì gói', calories: 380, aliases: ['mì tôm', 'mì ly', 'mì cay', 'mi goi', 'mi tom'] },
  { name: 'nui xào', calories: 460, aliases: ['nui xào bò', 'nui nước'] },
  { name: 'miến gà', calories: 380, aliases: ['miến ngan', 'miến măng'] },
  { name: 'cháo lòng', calories: 390, aliases: ['cháo sườn', 'cháo vịt'] },
  { name: 'cháo gà', calories: 340, aliases: ['cháo thịt bằm', 'cháo trắng'] },
  { name: 'xôi xéo', calories: 420, aliases: ['xôi đậu xanh', 'xoi xeo'] },
  { name: 'xôi gà', calories: 520, aliases: ['xoi ga'] },
  { name: 'bánh cuốn', calories: 380, aliases: ['bánh ướt', 'banh cuon', 'banh uot'] },
  { name: 'bánh xèo', calories: 480, aliases: ['bánh khọt', 'banh xeo'] },
  { name: 'bánh bao', calories: 280, aliases: ['bánh bao xá xíu', 'banh bao'] },
  { name: 'bánh giò', calories: 340, aliases: ['banh gio'] },
  { name: 'bánh tráng trộn', calories: 320, aliases: ['bánh tráng nướng', 'banh trang tron'] },
  { name: 'gỏi cuốn', calories: 220, aliases: ['chả giò', 'nem cuốn', 'bì cuốn'] },
  { name: 'bò kho', calories: 460, aliases: ['bánh mì bò kho', 'bo kho'] },
  { name: 'bò né', calories: 550, aliases: ['bít tết', 'beefsteak'] },
  { name: 'gà rán', calories: 520, aliases: ['kfc', 'jollibee', 'lotte', 'ga ran'] },
  { name: 'pizza', calories: 700, aliases: ['piza'] },
  { name: 'burger', calories: 500, aliases: ['hamburger'] },
  { name: 'sushi', calories: 400, aliases: ['kimbap', 'cơm cuộn'] },
  { name: 'lẩu', calories: 750, aliases: ['lẩu thái', 'lẩu bò', 'lẩu gà'] },
  { name: 'ốc', calories: 350, aliases: ['hải sản', 'nghêu hấp'] },
  { name: 'chè', calories: 280, aliases: ['chè thái', 'chè bưởi', 'chè đậu'] },
  { name: 'sinh tố', calories: 260, aliases: ['sinh tố bơ', 'sinh tố xoài'] },
  { name: 'nước mía', calories: 180, aliases: ['nuoc mia'] },
  { name: 'nước cam', calories: 120, aliases: ['nước ép', 'cam vắt'] },
  { name: 'trà đào', calories: 160, aliases: ['trà vải', 'trà tắc', 'tra dao'] },
  { name: 'trà chanh', calories: 110, aliases: ['tra chanh'] },
  { name: 'trà đá', calories: 0, aliases: ['nước lọc', 'nước suối', 'tra da'] },
  { name: 'matcha', calories: 320, aliases: ['matcha latte', 'trà xanh'] },
  { name: 'sữa chua', calories: 150, aliases: ['yaourt', 'sữa chua nếp cẩm'] },
  { name: 'bánh flan', calories: 180, aliases: ['caramen', 'tau hu'] },
  { name: 'nước ngọt', calories: 140, aliases: ['coca', 'pepsi', 'sting', '7up'] },
  { name: 'hột vịt lộn', calories: 180, aliases: ['trứng vịt lộn'] },
];

export function normalizeFoodText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\bcafe\b/g, 'ca phe')
    .replace(/\bcf\b/g, 'ca phe')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) {
    dp[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function stringSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

interface IndexedFoodCandidate {
  key: string;
  item: FoodCalorieItem;
}

const INDEXED_FOOD_CANDIDATES: ReadonlyArray<IndexedFoodCandidate> = VIETNAMESE_FOOD_DATABASE.flatMap(
  (item) => {
    const terms = [item.name, ...(item.aliases ?? [])];
    return terms.map((term) => ({
      key: normalizeFoodText(term),
      item,
    }));
  },
);

export interface FoodCalorieMatch {
  matchedName: string;
  calories: number;
  score: number;
}

/**
 * Tìm kiếm gần đúng (fuzzy search) tên món trong `VIETNAMESE_FOOD_DATABASE`.
 * Ưu tiên khớp chính xác -> khớp cụm từ dài nhất -> tương đồng Levenshtein >= 0.72.
 */
export function findFoodCalorieMatch(rawName: string): FoodCalorieMatch | null {
  const query = normalizeFoodText(rawName);
  if (!query) return null;

  let best: FoodCalorieMatch | null = null;

  for (const candidate of INDEXED_FOOD_CANDIDATES) {
    if (!candidate.key) continue;

    let score = 0;
    if (query === candidate.key) {
      score = 1.0;
    } else if (query.includes(candidate.key)) {
      // Ưu tiên cụm từ khớp dài hơn (VD: "cà phê sữa" dài hơn "cà phê")
      score = 0.85 + Math.min(0.14, candidate.key.length * 0.01);
    } else if (candidate.key.includes(query) && query.length >= 3) {
      score = 0.78 + Math.min(0.1, (query.length / candidate.key.length) * 0.1);
    } else if (query.length >= 4) {
      const sim = stringSimilarity(query, candidate.key);
      if (sim >= 0.72) {
        score = sim * 0.84;
      }
    }

    if (score > 0 && (!best || score > best.score)) {
      best = {
        matchedName: candidate.item.name,
        calories: candidate.item.calories,
        score,
      };
    }
  }

  return best;
}

/**
 * Dự đoán calo từ tên món ăn (mặc định 300 kcal cho món ăn chưa có trong database,
 * hoặc 0 kcal nếu đã phân loại rõ là khoản phi ăn uống).
 */
export function estimateCaloriesForExpense(
  dishName: string,
  category: string = 'Ăn uống',
): number {
  const match = findFoodCalorieMatch(dishName);
  if (match) {
    return match.calories;
  }
  if (category !== 'Ăn uống' && category !== 'Khác') {
    return 0;
  }
  return dishName.trim() ? DEFAULT_UNKNOWN_CALORIES : 0;
}
