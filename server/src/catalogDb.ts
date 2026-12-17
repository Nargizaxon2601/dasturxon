import { db } from "./db.js";
import { dateTimeStr } from "./time.js";

/** Menyu va ombor mahsulotlari jadvallari */
export async function migrateCatalog() {
  const s = () => db.schema;
  if (!(await s().hasTable("categories"))) await s().createTable("categories", (t) => {
    t.increments("id").primary(); t.string("name", 60).notNullable().unique(); t.string("icon", 30).notNullable().defaultTo("utensils");
    t.string("color", 20).notNullable().defaultTo("orange"); t.integer("sort").notNullable().defaultTo(0); t.boolean("is_active").notNullable().defaultTo(true);
  });
  if (!(await s().hasTable("products"))) await s().createTable("products", (t) => {
    t.increments("id").primary(); t.string("name", 80).notNullable().unique(); t.string("unit", 10).notNullable(); t.decimal("cost", 14, 2).notNullable().defaultTo(0);
  });
  if (!(await s().hasTable("dishes"))) await s().createTable("dishes", (t) => {
    t.increments("id").primary(); t.string("code", 20).notNullable().unique(); t.string("name", 80).notNullable(); t.string("subtitle", 60);
    t.integer("category_id").notNullable().references("categories.id"); t.decimal("price", 14, 2).notNullable(); t.string("image", 200);
    t.string("unit", 20).notNullable().defaultTo("1 porsiya"); t.integer("prep_minutes"); t.integer("calories"); t.text("description");
    t.boolean("is_active").notNullable().defaultTo(true); t.boolean("available").notNullable().defaultTo(true);
    t.boolean("delivery").notNullable().defaultTo(true); t.boolean("dine_in").notNullable().defaultTo(true); t.boolean("mobile").notNullable().defaultTo(true);
    t.boolean("temp_disabled").notNullable().defaultTo(false); t.boolean("seasonal").notNullable().defaultTo(false);
    t.string("created_at", 19).notNullable(); t.string("updated_at", 19).notNullable();
  });
  if (!(await s().hasTable("recipes"))) await s().createTable("recipes", (t) => {
    t.integer("dish_id").notNullable().references("dishes.id").onDelete("CASCADE"); t.integer("product_id").notNullable().references("products.id");
    t.decimal("qty", 12, 3).notNullable(); t.primary(["dish_id", "product_id"]);
  });
  if (!(await s().hasTable("dish_branches"))) await s().createTable("dish_branches", (t) => {
    t.integer("dish_id").notNullable().references("dishes.id").onDelete("CASCADE"); t.integer("branch_id").notNullable().references("branches.id").onDelete("CASCADE");
    t.primary(["dish_id", "branch_id"]);
  });
  if (!(await s().hasTable("modifiers"))) await s().createTable("modifiers", (t) => {
    t.increments("id").primary(); t.string("name", 60).notNullable(); t.string("group_name", 40).notNullable(); t.decimal("price", 14, 2).notNullable().defaultTo(0); t.boolean("is_active").notNullable().defaultTo(true);
  });
  if (!(await s().hasTable("dish_modifiers"))) await s().createTable("dish_modifiers", (t) => {
    t.integer("dish_id").notNullable().references("dishes.id").onDelete("CASCADE"); t.integer("modifier_id").notNullable().references("modifiers.id").onDelete("CASCADE");
    t.primary(["dish_id", "modifier_id"]);
  });
  if (!(await s().hasTable("combos"))) await s().createTable("combos", (t) => {
    t.increments("id").primary(); t.string("name", 80).notNullable(); t.decimal("price", 14, 2).notNullable(); t.text("items").notNullable().defaultTo("[]"); t.boolean("is_active").notNullable().defaultTo(true);
  });
  if (!(await s().hasTable("promos"))) await s().createTable("promos", (t) => {
    t.increments("id").primary(); t.string("title", 80).notNullable(); t.integer("discount").notNullable(); t.integer("category_id").references("categories.id").onDelete("SET NULL");
    t.string("starts", 10).notNullable(); t.string("ends", 10).notNullable(); t.boolean("is_active").notNullable().defaultTo(true);
  });
  await seedCatalog();
}

const CATS: [string, string, string][] = [
  ["Asosiy taomlar", "utensils", "orange"], ["Go‘shtli taomlar", "beef", "red"], ["Salatlar", "salad", "green"], ["Xamirli taomlar", "dumpling", "purple"],
  ["Non va buterlar", "croissant", "orange"], ["Ichimliklar", "cup", "blue"], ["Sho‘rvalar", "soup", "orange"], ["Shirinliklar", "cake", "purple"],
  ["Nonushta", "egg", "green"], ["Bolalar menyusi", "baby", "blue"], ["Fast food", "pizza", "red"], ["Souslar", "droplet", "green"],
];
const PRODUCTS: [string, string, number][] = [
  ["Guruch", "kg", 14000], ["Mol go‘shti", "kg", 85000], ["Qo‘y go‘shti", "kg", 95000], ["Tovuq go‘shti", "kg", 38000], ["Sabzi", "kg", 6000], ["Piyoz", "kg", 5000],
  ["O‘simlik yog‘i", "l", 22000], ["Zira", "kg", 120000], ["Tuz", "kg", 3000], ["Un", "kg", 7000], ["Pomidor", "kg", 15000], ["Bodring", "kg", 12000],
  ["Salat bargi", "kg", 30000], ["Pishloq", "kg", 90000], ["Tuxum", "dona", 1500], ["Choy (quruq)", "kg", 80000], ["Shakar", "kg", 12000], ["Mevalar (aralash)", "kg", 25000],
  ["Kartoshka", "kg", 5000], ["Qaymoq", "kg", 40000], ["Sut", "l", 11000], ["Bulg‘or qalampiri", "kg", 18000],
];
type D = [code: string, name: string, sub: string | null, cat: number, price: number, img: string | null, prep: number, kcal: number, recipe: [number, number][], extra?: Record<string, unknown>];
const DISHES: D[] = [
  ["OSH-001", "Osh", null, 0, 35000, "/uploads/dishes/osh-big.jpg", 20, 850, [[0, .3], [1, .2], [4, .15], [5, .1], [6, .05], [7, .005], [8, .005]]],
  ["SHA-001", "Shashlik", "(mol go‘shti)", 1, 48000, "/uploads/dishes/shashlik.jpg", 25, 620, [[1, .3], [5, .08], [8, .005], [7, .003]]],
  ["LAG-001", "Lag‘mon", null, 0, 32000, "/uploads/dishes/lagmon.jpg", 20, 700, [[9, .15], [1, .12], [10, .08], [21, .05], [6, .03], [8, .005]]],
  ["SAL-001", "Sezar salat", null, 2, 28000, "/uploads/dishes/sezar.jpg", 10, 380, [[3, .1], [12, .08], [13, .04], [10, .05], [14, 1]]],
  ["MAN-001", "Manti", null, 3, 30000, "/uploads/dishes/manti.jpg", 35, 640, [[9, .12], [2, .15], [5, .08], [8, .004]]],
  ["SOM-001", "Somsa", "(go‘shtli)", 4, 7000, "/uploads/dishes/somsa.jpg", 30, 320, [[9, .06], [2, .03], [5, .02]]],
  ["CHO-001", "Choy", "(yashil)", 5, 5000, "/uploads/dishes/choy.jpg", 3, 5, [[15, .01]]],
  ["KOM-001", "Kompot", "(mavsumi)", 5, 12000, "/uploads/dishes/kompot.jpg", 5, 140, [[17, .15], [16, .03]], { available: false, seasonal: true }],
  ["QOZ-001", "Qozon kabob", null, 1, 55000, "/uploads/dishes/qozon-kabob.jpg", 40, 900, [[2, .3], [18, .2], [6, .04], [5, .05]]],
  ["NOR-001", "Norin", null, 0, 38000, null, 30, 680, [[9, .12], [2, .15], [5, .05]]],
  ["CHU-001", "Chuchvara", null, 3, 27000, null, 25, 520, [[9, .1], [1, .1], [5, .04], [19, .03]]],
  ["SHO-001", "Sho‘rva", null, 6, 30000, "/uploads/dishes/shorva.jpg", 15, 450, [[2, .15], [18, .1], [4, .05], [5, .04]]],
  ["MAS-001", "Mastava", null, 6, 26000, null, 15, 420, [[0, .06], [1, .08], [18, .08], [10, .04]]],
  ["ACH-001", "Achchiq-chuchuk", null, 2, 15000, null, 5, 90, [[10, .15], [5, .05], [8, .002]]],
  ["TOV-001", "Tovuq kabob", null, 1, 42000, null, 25, 540, [[3, .3], [5, .05], [6, .02]]],
  ["NON-001", "Tandir non", null, 4, 4000, null, 20, 260, [[9, .2]]],
  ["MED-001", "Medovik", null, 7, 22000, null, 5, 410, [[9, .05], [16, .04], [19, .05], [14, 1]]],
  ["NAP-001", "Napoleon", null, 7, 22000, null, 5, 430, [[9, .06], [16, .04], [20, .1], [14, 1]]],
  ["QUY-001", "Quymoq", null, 8, 18000, null, 10, 380, [[9, .08], [14, 2], [20, .1]]],
  ["TUX-001", "Tuxum barak", null, 3, 24000, null, 20, 400, [[9, .1], [14, 3]]],
  ["BOL-001", "Bolalar oshi", null, 9, 20000, null, 15, 450, [[0, .15], [1, .08], [4, .07]]],
  ["BUR-001", "Burger", null, 10, 32000, null, 10, 650, [[1, .15], [9, .08], [10, .04], [13, .03]]],
  ["LAV-001", "Lavash", null, 10, 28000, null, 8, 560, [[3, .15], [9, .07], [10, .04], [11, .04]]],
  ["FRI-001", "Kartoshka fri", null, 10, 15000, null, 7, 360, [[18, .2], [6, .05]]],
  ["SOU-001", "Pomidor sousi", null, 11, 3000, null, 2, 30, [[10, .05]]],
  ["LIM-001", "Limonad", null, 5, 15000, null, 3, 120, [[17, .1], [16, .04]]],
  ["OLI-001", "Olivye", null, 2, 24000, "/uploads/dishes/olivye.jpg", 10, 420, [[18, .1], [14, 1], [11, .04]]],
  ["PIZ-001", "Pizza", "(Margarita)", 10, 28000, "/uploads/dishes/pizza.jpg", 15, 780, [[9, .15], [13, .08], [10, .06]]],
];

async function seedCatalog() {
  if (await db("categories").first()) return;
  const now = dateTimeStr(new Date());
  await db("categories").insert(CATS.map(([name, icon, color], i) => ({ name, icon, color, sort: i + 1 })));
  await db("products").insert(PRODUCTS.map(([name, unit, cost]) => ({ name, unit, cost })));
  const cats = await db("categories").orderBy("id");
  const prods = await db("products").orderBy("id");
  const branches = await db("branches").select("id");
  for (const [code, name, sub, cat, price, image, prep, kcal, recipe, extra] of DISHES) {
    const [row] = await db("dishes").insert({
      code, name, subtitle: sub, category_id: cats[cat].id, price, image, prep_minutes: prep, calories: kcal,
      description: code === "OSH-001" ? "An’anaviy o‘zbek oshi, mol go‘shti, ziravorlar va sarxil guruch bilan." : null,
      created_at: now, updated_at: now, ...(extra ?? {}),
    }).returning("id");
    const id = typeof row === "object" ? row.id : row;
    await db("recipes").insert(recipe.map(([p, qty]) => ({ dish_id: id, product_id: prods[p].id, qty })));
    await db("dish_branches").insert(branches.map((b: any) => ({ dish_id: id, branch_id: b.id })));
  }
  await db("modifiers").insert([
    { name: "Qo‘shimcha go‘sht", group_name: "Qo‘shimchalar", price: 15000 }, { name: "Qo‘shimcha pishloq", group_name: "Qo‘shimchalar", price: 6000 },
    { name: "Achchiq", group_name: "Ta’m", price: 0 }, { name: "Piyozsiz", group_name: "Ta’m", price: 0 }, { name: "Katta porsiya", group_name: "Hajm", price: 12000 },
  ]);
  const dishes = await db("dishes").orderBy("id");
  await db("dish_modifiers").insert([{ dish_id: dishes[0].id, modifier_id: 1 }, { dish_id: dishes[0].id, modifier_id: 5 }, { dish_id: dishes[1].id, modifier_id: 3 }, { dish_id: dishes[21].id, modifier_id: 2 }]);
  await db("combos").insert([
    { name: "Oilaviy set", price: 150000, items: JSON.stringify([{ dishId: dishes[0].id, qty: 3 }, { dishId: dishes[3].id, qty: 1 }, { dishId: dishes[6].id, qty: 3 }]) },
    { name: "Tushlik kombo", price: 42000, items: JSON.stringify([{ dishId: dishes[2].id, qty: 1 }, { dishId: dishes[5].id, qty: 1 }, { dishId: dishes[6].id, qty: 1 }]) },
  ]);
  const today = new Date();
  const d = (n: number) => dateTimeStr(new Date(today.getTime() + n * 864e5)).slice(0, 10);
  await db("promos").insert([
    { title: "Hafta taomi -10%", discount: 10, category_id: cats[0].id, starts: d(-3), ends: d(4) },
    { title: "Shirinliklar -15%", discount: 15, category_id: cats[7].id, starts: d(-1), ends: d(13) },
  ]);
}
