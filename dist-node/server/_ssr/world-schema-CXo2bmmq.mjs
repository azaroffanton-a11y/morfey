import { r as __exportAll } from "../_runtime.mjs";
import { a as enumType, c as objectType, f as unknownType, n as booleanType, s as numberType, t as arrayType, u as stringType } from "../_libs/zod.mjs";
import { t as __exportAll$1 } from "./rolldown-runtime-D7D4PA-g.mjs";
import { d as knowledgeTagSchema } from "./knowledge-DwuPFrC1.mjs";
import { a as ambienceSchema, l as storedSoundCuesSchema } from "./story-sounds-BPaynzPz.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/world-schema-CXo2bmmq.js
var world_schema_CXo2bmmq_exports = /* @__PURE__ */ __exportAll({
	i: () => world_schema_exports,
	n: () => voiceSchema,
	r: () => worldSchema,
	t: () => childSchema
});
var world_schema_exports = /* @__PURE__ */ __exportAll$1({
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
export { world_schema_CXo2bmmq_exports as i, voiceSchema as n, worldSchema as r, childSchema as t };
