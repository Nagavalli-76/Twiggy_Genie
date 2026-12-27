export interface FoodImageMeta {
  src: string;
  alt: string;
  category: string;
}

const DISH_IMAGE_RULES: Array<{
  keywords: string[];
  src: string;
  category: string;
  altTemplate: (name: string) => string;
}> = [
  {
    keywords: ["biryani"],
    src: "/images/biryani.webp",
    category: "Biryani",
    altTemplate: (name) => `${name} served in a traditional copper handi with saffron basmati rice`,
  },
  {
    keywords: ["dosa"],
    src: "/images/dosa.webp",
    category: "South Indian",
    altTemplate: (name) => `Crisp golden ${name} plated with coconut chutney and sambar`,
  },
  {
    keywords: ["idli", "vada", "upma"],
    src: "/images/idli-vada.webp",
    category: "South Indian",
    altTemplate: (name) => `${name} served fresh on a dark platter with sambar and chutneys`,
  },
  {
    keywords: ["paneer butter", "kadai paneer", "chilli paneer", "paneer"],
    src: "/images/paneer.webp",
    category: "Paneer",
    altTemplate: (name) => `${name} prepared in rich spiced gravy`,
  },
  {
    keywords: ["pizza", "burger", "slider"],
    src: "/images/burger-pizza.webp",
    category: "Artisan Grill",
    altTemplate: (name) => `${name} freshly prepared on a dark slate board`,
  },
  {
    keywords: ["butter chicken", "rogan josh", "chettinad", "dal makhani"],
    src: "/images/north-indian-curry.webp",
    category: "Signature Curry",
    altTemplate: (name) => `Slow-simmered ${name} served in a dark artisanal bowl`,
  },
  {
    keywords: ["thali", "chole", "paratha", "khichdi", "jeera rice", "lemon rice"],
    src: "/images/indian-thali.webp",
    category: "Indian Meals",
    altTemplate: (name) => `${name} presented with traditional accompaniments`,
  },
  {
    keywords: ["noodles", "fried rice", "manchurian", "kung pao", "schezwan", "hakka"],
    src: "/images/chinese-wok.webp",
    category: "Asian Wok",
    altTemplate: (name) => `Wok-tossed ${name} served in a matte black bowl`,
  },
  {
    keywords: ["pav bhaji", "vada pav", "pani puri", "dabeli", "bhel", "kathi roll"],
    src: "/images/street-food.webp",
    category: "Street Food",
    altTemplate: (name) => `Gourmet ${name} plated with fresh garnishes`,
  },
  {
    keywords: ["salad", "sprouts", "quinoa", "grilled chicken bowl", "tikka salad"],
    src: "/images/healthy-bowl.webp",
    category: "Healthy Bowls",
    altTemplate: (name) => `Freshly crafted ${name} in a stoneware bowl`,
  },
  {
    keywords: ["fish", "crab", "prawn", "seafood"],
    src: "/images/seafood.webp",
    category: "Coastal Seafood",
    altTemplate: (name) => `Coastal-spiced ${name} garnished with curry leaves and lime`,
  },
  {
    keywords: ["gulab jamun", "rasmalai", "custard", "chikki", "brownie", "dessert"],
    src: "/images/desserts.webp",
    category: "Desserts",
    altTemplate: (name) => `${name} plated as a warm luxury dessert`,
  },
  {
    keywords: ["chai", "lassi", "coffee", "juice", "shake", "beverage"],
    src: "/images/beverages.webp",
    category: "Beverages",
    altTemplate: (name) => `Chilled or spiced ${name} served in artisanal glassware`,
  },
];

const CUISINE_IMAGE_MAP: Record<string, FoodImageMeta> = {
  "South Indian": {
    src: "/images/dosa.webp",
    alt: "South Indian culinary showcase featuring crisp masala dosa and chutneys",
    category: "South Indian",
  },
  "North Indian": {
    src: "/images/north-indian-curry.webp",
    alt: "North Indian culinary showcase featuring slow-simmered curries and naan",
    category: "North Indian",
  },
  Biryani: {
    src: "/images/biryani.webp",
    alt: "Biryani culinary showcase featuring saffron basmati rice in a copper handi",
    category: "Biryani",
  },
  Chinese: {
    src: "/images/chinese-wok.webp",
    alt: "Indo-Chinese culinary showcase featuring wok-tossed noodles and starters",
    category: "Chinese",
  },
  "Street Food": {
    src: "/images/street-food.webp",
    alt: "Street Food culinary showcase featuring gourmet chaat and pav bhaji",
    category: "Street Food",
  },
  Healthy: {
    src: "/images/healthy-bowl.webp",
    alt: "Healthy culinary showcase featuring artisan grain and protein bowls",
    category: "Healthy",
  },
  Seafood: {
    src: "/images/seafood.webp",
    alt: "Coastal Seafood culinary showcase featuring spiced prawns and fish fry",
    category: "Seafood",
  },
  Desserts: {
    src: "/images/desserts.webp",
    alt: "Desserts culinary showcase featuring Indian sweets and warm chocolate",
    category: "Desserts",
  },
};

export function getDishImage(dishName: string, cuisine?: string): FoodImageMeta {
  const lower = dishName.toLowerCase();
  for (const rule of DISH_IMAGE_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return {
        src: rule.src,
        alt: rule.altTemplate(dishName),
        category: rule.category,
      };
    }
  }
  if (cuisine && CUISINE_IMAGE_MAP[cuisine]) {
    return {
      src: CUISINE_IMAGE_MAP[cuisine].src,
      alt: `${dishName} — ${cuisine} dish`,
      category: cuisine,
    };
  }
  return {
    src: "/images/indian-thali.webp",
    alt: `${dishName} plated in dark luxury tableware`,
    category: "Chef's Selection",
  };
}

export function getCuisineImage(cuisine: string): FoodImageMeta {
  return (
    CUISINE_IMAGE_MAP[cuisine] ?? {
      src: "/images/hero-feast.webp",
      alt: `${cuisine} culinary showcase`,
      category: cuisine,
    }
  );
}
