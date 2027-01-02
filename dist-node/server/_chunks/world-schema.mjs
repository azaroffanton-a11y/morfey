import { r as __exportAll } from "../_runtime.mjs";
import { a as enumType, c as objectType, f as unknownType, n as booleanType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { c as knowledgeTagSchema } from "./knowledge.mjs";
var STORY_SOUNDS = Object.keys({
	knock: "стук по дереву, в деревянную дверь",
	knock_metal: "стук или постукивание по металлу, трубе, вентилю, железной стенке",
	knock_glass: "лёгкий стук по стеклу, по иллюминатору, по банке",
	knock_stone: "стук камня о камень",
	door: "скрип двери",
	door_open: "дверь открылась",
	door_close: "дверь закрылась",
	creak: "скрип дерева, половицы, старой петли",
	hatch: "металлическая дверца, люк или крышка открылась либо закрылась",
	key: "ключ повернулся в замке, замок открылся",
	keys: "звякнула связка ключей",
	latch: "щёлкнула защёлка или задвижка",
	click: "щелчок механизма",
	switch: "щёлкнул выключатель, кнопка, рычажок или тумблер",
	chain: "звякнула цепь или цепочка",
	spring: "дзынькнула пружина",
	coins: "звякнули монеты",
	gem: "тонко звякнул камушек, кристалл, стеклянная бусина",
	book: "книгу открыли или закрыли",
	pages: "перелистывание страниц",
	paper: "шуршание бумаги, развернули записку или карту",
	thud: "предмет мягко поставили или положили на стол, полку, пол",
	cloth: "шорох ткани",
	bag: "рюкзак, сумка, карман, ремешок: в них роются или застёгивают",
	glass: "звякнуло стекло: стакан, банка, пузырёк",
	dishes: "звякнула посуда, чашка",
	pot: "звякнула кастрюля или металлическая крышка",
	hammer: "удар молотка",
	tools: "работа инструментом: гаечный ключ, трещотка, отвёртка",
	drop_wood: "деревянная вещь упала на пол",
	drop_metal: "упала железка: болтик, гайка, монетка",
	pebbles: "посыпались или покатились камешки",
	crack: "треск дерева или льда",
	twig: "хруст веточки",
	motor: "загудел, заработал мотор или механизм",
	clock: "тиканье часов",
	whoosh: "что-то пронеслось мимо, взмах, порыв воздуха",
	water: "слышимое течение воды, журчание",
	splash: "всплеск",
	drip: "упала капля, булькнуло",
	bubbles: "забулькали пузырьки",
	boil: "закипела вода",
	rain: "зашумел дождь",
	steps: "слышимые шаги",
	steps_wood: "шаги по деревянному полу, доскам, палубе",
	steps_stone: "шаги по камню, плитке",
	steps_sand: "шаги по песку или траве",
	steps_leaves: "шаги по сухим листьям",
	steps_wet: "шаги по лужам или грязи",
	wings: "взмах крыльев",
	wind: "слышимый ветер, шелест листвы",
	fire: "треск огня",
	thunder: "далёкий гром",
	birds: "щебет птиц",
	owl: "ухнула сова",
	purr: "мурлыканье",
	squeak: "пискнул маленький зверёк или существо",
	bark: "гавкнула собака",
	bell: "колокольчик",
	gong: "мягкий гонг",
	ring: "металл тихо зазвенел, загудел от удара",
	pluck: "тронули струну",
	chime: "явно звучащий волшебный перезвон",
	sparkle: "явно звучащий звон искр или волшебной пыли",
	magic: "предмет явно отозвался волшебным звуком",
	radio_static: "шипение радиопомех, настройка радиоприёмника",
	beep_electronic: "короткий электронный писк, прибор подал сигнал",
	servo: "жужжание привода, движение роботизированного механизма",
	gears: "вращение и стрекот небольшого механизма с шестерёнками",
	terminal: "серия электронных откликов работающего пульта или терминала",
	keyboard: "печатание на компьютерной клавиатуре",
	typewriter: "стук клавиш механической печатной машинки",
	air_hiss: "шипение выпускаемого воздуха или пара из клапана",
	pump: "работа насоса, качают насосом",
	car_motor: "заработал двигатель автомобиля",
	bike_bell: "звонок велосипеда",
	bike_spokes: "вращение велосипедного колеса, треск спиц или трещотки",
	bike_horn: "мягкий гудок велосипедного рожка",
	steps_snow: "хруст шагов по снегу",
	steps_ice: "шаги по заснеженной ледяной корке с хрустом",
	steps_grass: "шорох шагов по траве",
	run: "быстрые шаги бегущего в обуви героя",
	tree_creak: "дерево или толстая ветка слышимо скрипит на ветру",
	cricket: "стрекот сверчка",
	cicada: "стрекот цикад",
	crow: "карканье вороны",
	frog: "кваканье лягушки",
	sheep: "блеяние овцы",
	meow: "тихое мяуканье кошки",
	zipper: "расстёгивают или застёгивают молнию сумки, куртки, палатки",
	velcro: "отрывают застёжку-липучку",
	pencil: "карандаш пишет или рисует по бумаге",
	crumple: "мнут или комкают бумагу",
	camera: "щелчок затвора фотоаппарата",
	plastic: "шорох или постукивание пластиковой вещи",
	cloth_heavy: "шорох плотной ткани, плаща или одеяла",
	bottle: "звяканье небольшого стеклянного флакона или бутылочки",
	beads: "перебирают бусины, звякают бусы",
	clock_wind: "заводят механические часы, поворачивают заводной ключ",
	mechanism_rattle: "дребезжание свободной части механизма",
	metal_clunk: "металлическая деталь переместилась и глухо лязгнула",
	scrape: "предмет скребёт или трётся по твёрдой поверхности",
	finger_snap: "герой щёлкнул пальцами",
	clap: "один хлопок в ладоши",
	whistle: "короткий свист человека, без слов и мелодии",
	phone_ring: "зазвонил телефон",
	phone_vibrate: "завибрировал телефон или небольшое устройство",
	mouse_click: "щелчок компьютерной мыши",
	plug: "штекер вытащили из разъёма",
	record_player: "затрещала пластинка на проигрывателе",
	saw: "пилят дерево пилой",
	rolling: "колесо или круглый предмет катится по поверхности",
	tap_water: "из открытого крана потекла вода в раковину",
	cutting_board: "режут или стучат кухонным инструментом по разделочной доске",
	drum: "удар по небольшому ручному барабану",
	spinner: "вращается небольшой ручной спиннер",
	button_push: "нажали кнопку на пульте, приборе, панели управления",
	magnet: "магнитный щелчок, детали примагнитились",
	clip: "защёлкнулся карабин, пряжка, застёжка шлема или ремня",
	pop: "чпокнула пробка, колпачок, клапан или присоска",
	lever: "перевели или потянули тяжёлый рычаг, рукоятку",
	buzz: "жужжание жука, шмеля или крупного насекомого",
	sigh: "сонное посапывание спящего зверя или существа",
	pour_sand: "шуршание пересыпаемого песка, камушков, порошка",
	water_lap: "тихий плеск мелкой волны о берег, лодку или мостки",
	skate_ice: "шуршащее скольжение коньков или лыж по льду и снегу",
	flap_sail: "хлопанье паруса, брезента, плаща на ветру",
	referee_whistle: "звонкий судейский или сигнальный свисток"
});
var ambienceSchema = enumType(Object.keys({
	forest: "дневной лес с птицами",
	night: "тихая ночь со сверчками, под открытым небом",
	stream: "у ручья или речки",
	sea: "берег моря или большого озера с волнами",
	underwater: "под водой",
	wind: "открытое ветреное место: поле, горы, крыша",
	engine: "внутри работающей машины, лодки, поезда, ракеты",
	workshop: "мастерская с ровным тихим гулом работающего станка",
	ventilation: "помещение с ровным тихим гулом вентиляции",
	space_station: "внутри космической станции, негромкий ровный гул оборудования",
	garden: "сад или парк, тихий фон птиц без людей",
	riverbank: "берег реки, ровный шум воды и окружающего парка",
	summer_field: "летнее открытое место с цикадами",
	rain_shelter: "слышен дождь снаружи укрытия",
	street: "возле дороги, далёкий ровный шум транспорта"
}));
var soundAnchorSchema = objectType({
	kind: enumType(STORY_SOUNDS),
	anchor: stringType().trim().min(4).max(180),
	count: numberType().int().min(1).max(5).optional().catch(void 0),
	when: enumType(["at", "after"]).optional().catch(void 0)
});
var storedSoundCuesSchema = arrayType(unknownType()).transform((items) => items.flatMap((item) => {
	const cue = soundAnchorSchema.safeParse(item);
	return cue.success ? [cue.data] : [];
}).slice(0, 8));
arrayType(unknownType()).transform((scenes) => scenes.flatMap((entry) => {
	const scene = objectType({
		scene: numberType().int().min(0),
		ambience: ambienceSchema.optional().catch(void 0),
		mood: enumType([
			"calm",
			"mystery",
			"funny",
			"adventure",
			"wonder"
		]).optional().catch(void 0),
		cues: storedSoundCuesSchema.catch([])
	}).safeParse(entry);
	return scene.success ? [scene.data] : [];
}));
//#endregion
//#region src/lib/world-schema.ts
var world_schema_exports = /* @__PURE__ */ __exportAll({
	childSchema: () => childSchema,
	generatedSchema: () => generatedSchema,
	voiceSchema: () => voiceSchema,
	worldSchema: () => worldSchema
});
var art = enumType([
	"space",
	"forest",
	"moon",
	"castle",
	"sea"
]);
var childSchema = objectType({
	name: stringType().trim().min(1).max(30),
	age: numberType().min(2).max(12),
	character: stringType().max(300),
	hobbies: stringType().max(300),
	favorites: stringType().max(300),
	dream: stringType().max(300).optional(),
	habits: stringType().max(300).optional(),
	comfort: stringType().max(300).optional(),
	growth: stringType().max(300).optional(),
	photo: stringType().max(5e5).optional()
});
var voiceSchema = objectType({
	recordingUrl: stringType().max(12e6).optional(),
	durationSec: numberType().optional(),
	status: enumType([
		"none",
		"recorded",
		"cloning",
		"cloned"
	]),
	recordedAt: stringType().optional()
});
var generatedSchema = objectType({
	title: stringType(),
	summary: stringType(),
	conflictType: stringType().optional(),
	genre: stringType(),
	mood: enumType([
		"calm",
		"mystery",
		"funny",
		"adventure",
		"wonder"
	]),
	art,
	scenes: arrayType(objectType({
		title: stringType(),
		text: stringType(),
		sfx: stringType(),
		soundCues: storedSoundCuesSchema.optional(),
		ambience: ambienceSchema.optional().catch(void 0),
		mood: enumType([
			"calm",
			"mystery",
			"funny",
			"adventure",
			"wonder"
		]).optional().catch(void 0)
	})).min(6).max(8)
});
var worldSchema = objectType({
	child: childSchema,
	voice: voiceSchema,
	knowledge: arrayType(unknownType()).transform((items) => items.flatMap((item) => {
		const tag = knowledgeTagSchema.safeParse(item);
		return tag.success ? [tag.data] : [];
	})).optional(),
	onboardingComplete: booleanType().optional(),
	stories: arrayType(objectType({
		id: stringType(),
		title: stringType(),
		summary: stringType(),
		conflictType: stringType().optional(),
		genre: stringType(),
		mood: generatedSchema.shape.mood,
		createdAt: stringType(),
		scenes: arrayType(objectType({
			title: stringType(),
			text: stringType(),
			art,
			sfx: stringType(),
			soundCues: storedSoundCuesSchema.optional(),
			ambience: ambienceSchema.optional().catch(void 0),
			mood: generatedSchema.shape.mood.optional().catch(void 0)
		})),
		favorite: booleanType().optional()
	})),
	lastGeneratedAt: stringType().nullable(),
	job: objectType({
		id: stringType(),
		status: enumType([
			"running",
			"done",
			"error"
		]),
		startedAt: stringType(),
		error: stringType().optional()
	}).nullable()
});
//#endregion
export { world_schema_exports as n, worldSchema as t };
