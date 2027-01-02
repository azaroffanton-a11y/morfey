import { a as enumType, c as objectType, f as unknownType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/story-sounds-BPaynzPz.js
var SOUND_CATALOG = {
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
};
var STORY_SOUNDS = Object.keys(SOUND_CATALOG);
var AMBIENCE_LOUDNESS = {
	forest: -26.1,
	night: -27,
	stream: -31.4,
	sea: -28,
	underwater: -29.3,
	wind: -30.1,
	engine: -33.7,
	workshop: -24.4,
	ventilation: -24.4,
	space_station: -25,
	garden: -24.2,
	riverbank: -24.3,
	summer_field: -23.6,
	rain_shelter: -25,
	street: -26.8
};
var AMBIENCE_CATALOG = {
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
};
var STORY_AMBIENCES = Object.keys(AMBIENCE_CATALOG);
var ambienceSchema = enumType(STORY_AMBIENCES);
var ambienceTrim = (kind) => Math.min(2, Math.max(.5, 10 ** ((-28 - AMBIENCE_LOUDNESS[kind]) / 20)));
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
var extractedSoundsSchema = arrayType(unknownType()).transform((scenes) => scenes.flatMap((entry) => {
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
function quotedInScene(text, anchor) {
	if (text.includes(anchor)) return anchor;
	const words = anchor.match(/[\p{L}\p{N}]+/gu);
	if (!words || words.length < 2) return null;
	const pattern = words.map((word) => word.replace(/[её]/giu, "[её]")).join("[^\\p{L}\\p{N}.!?…]+");
	return new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, "iu").exec(text)?.[0] ?? null;
}
function groundedSoundAnchors(text, anchors) {
	const found = [];
	for (const proposed of anchors) {
		const quote = quotedInScene(text, proposed.anchor);
		if (!quote || found.some((entry) => entry.anchor === quote)) continue;
		found.push({
			...proposed,
			anchor: quote
		});
		if (found.length === 8) break;
	}
	return found;
}
//#endregion
export { ambienceSchema as a, groundedSoundAnchors as c, STORY_SOUNDS as i, storedSoundCuesSchema as l, SOUND_CATALOG as n, ambienceTrim as o, STORY_AMBIENCES as r, extractedSoundsSchema as s, AMBIENCE_CATALOG as t };
