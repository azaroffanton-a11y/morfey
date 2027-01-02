import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime, n as DefaultChatTransport, t as useChat } from "../_libs/@ai-sdk/react+[...].mjs";
import { C as ClientOnly, S as useRouter, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as signOut, t as accountToken } from "./account-B2XVc_MU.mjs";
import { n as useAccount } from "./AccountSession-AhGiXTMq.mjs";
import { t as cva } from "../_libs/class-variance-authority+clsx.mjs";
import { t as cn } from "./utils-C_uf36nf.mjs";
import { t as Input } from "./input-B8Q2ztVi.mjs";
import { r as AnimatePresence, t as useReducedMotion } from "../_libs/framer-motion+[...].mjs";
import { t as motion } from "../_libs/motion.mjs";
import { C as ArrowUp, S as Cake, T as ArrowDown, _ as CornerDownLeft, a as Sparkles, b as ChevronDown, c as RotateCcw, d as Mail, f as LogOut, g as Heart, h as House, i as Square, l as Plus, m as LoaderCircle, n as UserRound, o as Settings, r as Trash2, s as ScrollText, t as X, u as Minus, v as ChevronUp, x as Check, y as ChevronRight } from "../_libs/lucide-react.mjs";
import { a as ageLabel, f as memoryTags, p as parentRules, t as COMMANDS } from "./knowledge-DwuPFrC1.mjs";
import { a as parentMetadataSchema, n as dayLabel, r as messageText } from "./parent-chat-CKC-WsGc.mjs";
import { a as journalDays, c as memoryTerms, i as highlightMemory, n as buildJournal, o as journalWindow } from "./journal-BPJRH-eO.mjs";
import { a as DialogPortal, n as DialogClose, o as DialogTitle, r as DialogContent, s as DialogTrigger, t as Dialog } from "../_libs/@radix-ui/react-dialog+[...].mjs";
import { n as useServerFn, t as Button } from "./button-DORkgfuV.mjs";
import { i as useQueryClient, n as useSuspenseQuery } from "../_libs/tanstack__react-query.mjs";
import { n as identityChange } from "./profile-settings-Dao1pRQz.mjs";
import { a as useKeyboardArea, i as saveKnowledge, n as clearAccountData, t as TagLabel } from "./use-keyboard-area-DfUVWXH4.mjs";
import { i as Trigger, n as Portal, r as Root2, t as Content2 } from "../_libs/@radix-ui/react-popover+[...].mjs";
import { i as parentChatQuery, n as cancelParentResponse, r as loadParentChat, t as Route } from "./parent-DpKs3Kx2.mjs";
import { n as useStickToBottomContext, t as StickToBottom } from "../_libs/use-stick-to-bottom.mjs";
import { t as v } from "../_libs/@streamdown/cjk+[...].mjs";
import { t as W } from "../_libs/shiki+streamdown__code.mjs";
import { t as h } from "../_libs/@streamdown/math+[...].mjs";
import { t as f } from "../_libs/@streamdown/mermaid+[...].mjs";
import { t as ic } from "../_libs/streamdown+[...].mjs";
import { t as nanoid } from "../_libs/nanoid.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/parent-D6kN5FZm.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var Conversation = ({ className, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StickToBottom, {
	className: cn("relative flex-1 overflow-y-hidden", className),
	initial: "smooth",
	resize: "smooth",
	role: "log",
	...props
});
var ConversationContent = ({ className, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StickToBottom.Content, {
	className: cn("flex flex-col gap-8 p-4", className),
	...props
});
var ConversationEmptyState = ({ className, title = "No messages yet", description = "Start a conversation to see messages here", icon, children, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
	className: cn("flex size-full flex-col items-center justify-center gap-3 p-8 text-center", className),
	...props,
	children: children ?? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [icon && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "text-muted-foreground",
		children: icon
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "space-y-1",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
			className: "font-medium text-sm",
			children: title
		}), description && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-muted-foreground text-sm",
			children: description
		})]
	})] })
});
var ConversationScrollButton = ({ className, ...props }) => {
	const { isAtBottom, scrollToBottom } = useStickToBottomContext();
	const handleScrollToBottom = (0, import_react.useCallback)(() => {
		scrollToBottom();
	}, [scrollToBottom]);
	return !isAtBottom && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		className: cn("absolute bottom-4 left-[50%] translate-x-[-50%] rounded-full dark:bg-background dark:hover:bg-muted", className),
		onClick: handleScrollToBottom,
		size: "icon",
		type: "button",
		variant: "outline",
		...props,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowDown, { className: "size-4" })
	});
};
var Message = ({ className, from, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
	className: cn("group flex w-full max-w-[95%] flex-col gap-2", from === "user" ? "is-user ml-auto justify-end" : "is-assistant", className),
	...props
});
var MessageContent = ({ children, className, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
	className: cn("is-user:dark flex w-fit min-w-0 max-w-full flex-col gap-2 overflow-hidden text-sm", "group-[.is-user]:ml-auto group-[.is-user]:rounded-lg group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-3 group-[.is-user]:text-foreground", "group-[.is-assistant]:text-foreground", className),
	...props,
	children
});
var MessageActions = ({ className, children, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
	className: cn("flex items-center gap-1", className),
	...props,
	children
});
(0, import_react.createContext)(null);
var streamdownPlugins = {
	cjk: v,
	code: W,
	math: h,
	mermaid: f
};
var MessageResponse = (0, import_react.memo)(({ className, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ic, {
	className: cn("size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className),
	plugins: streamdownPlugins,
	...props
}), (prevProps, nextProps) => prevProps.children === nextProps.children && nextProps.isAnimating === prevProps.isAnimating);
MessageResponse.displayName = "MessageResponse";
var Textarea = import_react.forwardRef(({ className, ...props }, ref) => {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
		className: cn("flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm", className),
		ref,
		...props
	});
});
Textarea.displayName = "Textarea";
function InputGroup({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		"data-slot": "input-group",
		role: "group",
		className: cn("group/input-group border-input dark:bg-input/30 shadow-xs relative flex w-full items-center rounded-md border outline-none transition-[color,box-shadow]", "h-9 has-[>textarea]:h-auto", "has-[>[data-align=inline-start]]:[&>input]:pl-2", "has-[>[data-align=inline-end]]:[&>input]:pr-2", "has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-start]]:[&>input]:pb-3", "has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3", "has-[[data-slot=input-group-control]:focus-visible]:ring-ring has-[[data-slot=input-group-control]:focus-visible]:ring-1", "has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[[data-slot][aria-invalid=true]]:border-destructive dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40", className),
		...props
	});
}
var inputGroupAddonVariants = cva("text-muted-foreground flex h-auto cursor-text select-none items-center justify-center gap-2 py-1.5 text-sm font-medium group-data-[disabled=true]/input-group:opacity-50 [&>kbd]:rounded-[calc(var(--radius)-5px)] [&>svg:not([class*='size-'])]:size-4", {
	variants: { align: {
		"inline-start": "order-first pl-3 has-[>button]:ml-[-0.45rem] has-[>kbd]:ml-[-0.35rem]",
		"inline-end": "order-last pr-3 has-[>button]:mr-[-0.4rem] has-[>kbd]:mr-[-0.35rem]",
		"block-start": "[.border-b]:pb-3 order-first w-full justify-start px-3 pt-3 group-has-[>input]/input-group:pt-2.5",
		"block-end": "[.border-t]:pt-3 order-last w-full justify-start px-3 pb-3 group-has-[>input]/input-group:pb-2.5"
	} },
	defaultVariants: { align: "inline-start" }
});
function InputGroupAddon({ className, align = "inline-start", ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "group",
		"data-slot": "input-group-addon",
		"data-align": align,
		className: cn(inputGroupAddonVariants({ align }), className),
		onClick: (e) => {
			if (e.target.closest("button")) return;
			e.currentTarget.parentElement?.querySelector("input")?.focus();
		},
		...props
	});
}
var inputGroupButtonVariants = cva("flex items-center gap-2 text-sm shadow-none", {
	variants: { size: {
		xs: "h-6 gap-1 rounded-[calc(var(--radius)-5px)] px-2 has-[>svg]:px-2 [&>svg:not([class*='size-'])]:size-3.5",
		sm: "h-8 gap-1.5 rounded-md px-2.5 has-[>svg]:px-2.5",
		"icon-xs": "size-6 rounded-[calc(var(--radius)-5px)] p-0 has-[>svg]:p-0",
		"icon-sm": "size-8 p-0 has-[>svg]:p-0"
	} },
	defaultVariants: { size: "xs" }
});
function InputGroupButton({ className, type = "button", variant = "ghost", size = "xs", ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		type,
		"data-size": size,
		variant,
		className: cn(inputGroupButtonVariants({ size }), className),
		...props
	});
}
function InputGroupTextarea({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Textarea, {
		"data-slot": "input-group-control",
		className: cn("flex-1 resize-none rounded-none border-0 bg-transparent py-3 shadow-none focus-visible:ring-0 dark:bg-transparent", className),
		...props
	});
}
function Spinner({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
		role: "status",
		"aria-label": "Загрузка",
		className: cn("size-4 animate-spin", className),
		...props
	});
}
var convertBlobUrlToDataUrl = async (url) => {
	try {
		const blob = await (await fetch(url)).blob();
		return new Promise((resolve) => {
			const reader = new FileReader();
			reader.onloadend = () => resolve(reader.result);
			reader.onerror = () => resolve(null);
			reader.readAsDataURL(blob);
		});
	} catch {
		return null;
	}
};
var PromptInputController = (0, import_react.createContext)(null);
var ProviderAttachmentsContext = (0, import_react.createContext)(null);
var useOptionalPromptInputController = () => (0, import_react.useContext)(PromptInputController);
var useOptionalProviderAttachments = () => (0, import_react.useContext)(ProviderAttachmentsContext);
var LocalAttachmentsContext = (0, import_react.createContext)(null);
var usePromptInputAttachments = () => {
	const provider = useOptionalProviderAttachments();
	const context = (0, import_react.useContext)(LocalAttachmentsContext) ?? provider;
	if (!context) throw new Error("usePromptInputAttachments must be used within a PromptInput or PromptInputProvider");
	return context;
};
var LocalReferencedSourcesContext = (0, import_react.createContext)(null);
var PromptInput = ({ className, accept, multiple, globalDrop, syncHiddenInput, maxFiles, maxFileSize, onError, onSubmit, children, ...props }) => {
	const controller = useOptionalPromptInputController();
	const usingProvider = !!controller;
	const inputRef = (0, import_react.useRef)(null);
	const formRef = (0, import_react.useRef)(null);
	const [items, setItems] = (0, import_react.useState)([]);
	const files = usingProvider ? controller.attachments.files : items;
	const [referencedSources, setReferencedSources] = (0, import_react.useState)([]);
	const filesRef = (0, import_react.useRef)(files);
	(0, import_react.useEffect)(() => {
		filesRef.current = files;
	}, [files]);
	const openFileDialogLocal = (0, import_react.useCallback)(() => {
		inputRef.current?.click();
	}, []);
	const matchesAccept = (0, import_react.useCallback)((f) => {
		if (!accept || accept.trim() === "") return true;
		return accept.split(",").map((s) => s.trim()).filter(Boolean).some((pattern) => {
			if (pattern.endsWith("/*")) {
				const prefix = pattern.slice(0, -1);
				return f.type.startsWith(prefix);
			}
			return f.type === pattern;
		});
	}, [accept]);
	const addLocal = (0, import_react.useCallback)((fileList) => {
		const incoming = [...fileList];
		const accepted = incoming.filter((f) => matchesAccept(f));
		if (incoming.length && accepted.length === 0) {
			onError?.({
				code: "accept",
				message: "No files match the accepted types."
			});
			return;
		}
		const withinSize = (f) => maxFileSize ? f.size <= maxFileSize : true;
		const sized = accepted.filter(withinSize);
		if (accepted.length > 0 && sized.length === 0) {
			onError?.({
				code: "max_file_size",
				message: "All files exceed the maximum size."
			});
			return;
		}
		setItems((prev) => {
			const capacity = typeof maxFiles === "number" ? Math.max(0, maxFiles - prev.length) : void 0;
			const capped = typeof capacity === "number" ? sized.slice(0, capacity) : sized;
			if (typeof capacity === "number" && sized.length > capacity) onError?.({
				code: "max_files",
				message: "Too many files. Some were not added."
			});
			const next = [];
			for (const file of capped) next.push({
				filename: file.name,
				id: nanoid(),
				mediaType: file.type,
				type: "file",
				url: URL.createObjectURL(file)
			});
			return [...prev, ...next];
		});
	}, [
		matchesAccept,
		maxFiles,
		maxFileSize,
		onError
	]);
	const removeLocal = (0, import_react.useCallback)((id) => setItems((prev) => {
		const found = prev.find((file) => file.id === id);
		if (found?.url) URL.revokeObjectURL(found.url);
		return prev.filter((file) => file.id !== id);
	}), []);
	const addWithProviderValidation = (0, import_react.useCallback)((fileList) => {
		const incoming = [...fileList];
		const accepted = incoming.filter((f) => matchesAccept(f));
		if (incoming.length && accepted.length === 0) {
			onError?.({
				code: "accept",
				message: "No files match the accepted types."
			});
			return;
		}
		const withinSize = (f) => maxFileSize ? f.size <= maxFileSize : true;
		const sized = accepted.filter(withinSize);
		if (accepted.length > 0 && sized.length === 0) {
			onError?.({
				code: "max_file_size",
				message: "All files exceed the maximum size."
			});
			return;
		}
		const currentCount = files.length;
		const capacity = typeof maxFiles === "number" ? Math.max(0, maxFiles - currentCount) : void 0;
		const capped = typeof capacity === "number" ? sized.slice(0, capacity) : sized;
		if (typeof capacity === "number" && sized.length > capacity) onError?.({
			code: "max_files",
			message: "Too many files. Some were not added."
		});
		if (capped.length > 0) controller?.attachments.add(capped);
	}, [
		matchesAccept,
		maxFileSize,
		maxFiles,
		onError,
		files.length,
		controller
	]);
	const clearAttachments = (0, import_react.useCallback)(() => usingProvider ? controller?.attachments.clear() : setItems((prev) => {
		for (const file of prev) if (file.url) URL.revokeObjectURL(file.url);
		return [];
	}), [usingProvider, controller]);
	const clearReferencedSources = (0, import_react.useCallback)(() => setReferencedSources([]), []);
	const add = usingProvider ? addWithProviderValidation : addLocal;
	const remove = usingProvider ? controller.attachments.remove : removeLocal;
	const openFileDialog = usingProvider ? controller.attachments.openFileDialog : openFileDialogLocal;
	const clear = (0, import_react.useCallback)(() => {
		clearAttachments();
		clearReferencedSources();
	}, [clearAttachments, clearReferencedSources]);
	(0, import_react.useEffect)(() => {
		if (!usingProvider) return;
		controller.__registerFileInput(inputRef, () => inputRef.current?.click());
	}, [usingProvider, controller]);
	(0, import_react.useEffect)(() => {
		if (syncHiddenInput && inputRef.current && files.length === 0) inputRef.current.value = "";
	}, [files, syncHiddenInput]);
	(0, import_react.useEffect)(() => {
		const form = formRef.current;
		if (!form) return;
		if (globalDrop) return;
		const onDragOver = (e) => {
			if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
		};
		const onDrop = (e) => {
			if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
			if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) add(e.dataTransfer.files);
		};
		form.addEventListener("dragover", onDragOver);
		form.addEventListener("drop", onDrop);
		return () => {
			form.removeEventListener("dragover", onDragOver);
			form.removeEventListener("drop", onDrop);
		};
	}, [add, globalDrop]);
	(0, import_react.useEffect)(() => {
		if (!globalDrop) return;
		const onDragOver = (e) => {
			if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
		};
		const onDrop = (e) => {
			if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
			if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) add(e.dataTransfer.files);
		};
		document.addEventListener("dragover", onDragOver);
		document.addEventListener("drop", onDrop);
		return () => {
			document.removeEventListener("dragover", onDragOver);
			document.removeEventListener("drop", onDrop);
		};
	}, [add, globalDrop]);
	(0, import_react.useEffect)(() => () => {
		if (!usingProvider) {
			for (const f of filesRef.current) if (f.url) URL.revokeObjectURL(f.url);
		}
	}, [usingProvider]);
	const handleChange = (0, import_react.useCallback)((event) => {
		if (event.currentTarget.files) add(event.currentTarget.files);
		event.currentTarget.value = "";
	}, [add]);
	const attachmentsCtx = (0, import_react.useMemo)(() => ({
		add,
		clear: clearAttachments,
		fileInputRef: inputRef,
		files: files.map((item) => ({
			...item,
			id: item.id
		})),
		openFileDialog,
		remove
	}), [
		files,
		add,
		remove,
		clearAttachments,
		openFileDialog
	]);
	const refsCtx = (0, import_react.useMemo)(() => ({
		add: (incoming) => {
			const array = Array.isArray(incoming) ? incoming : [incoming];
			setReferencedSources((prev) => [...prev, ...array.map((s) => ({
				...s,
				id: nanoid()
			}))]);
		},
		clear: clearReferencedSources,
		remove: (id) => {
			setReferencedSources((prev) => prev.filter((s) => s.id !== id));
		},
		sources: referencedSources
	}), [referencedSources, clearReferencedSources]);
	const handleSubmit = (0, import_react.useCallback)(async (event) => {
		event.preventDefault();
		const form = event.currentTarget;
		const text = usingProvider ? controller.textInput.value : (() => {
			return new FormData(form).get("message") || "";
		})();
		if (!usingProvider) form.reset();
		try {
			const result = onSubmit({
				files: await Promise.all(files.map(async ({ id: _id, ...item }) => {
					if (item.url?.startsWith("blob:")) {
						const dataUrl = await convertBlobUrlToDataUrl(item.url);
						return {
							...item,
							url: dataUrl ?? item.url
						};
					}
					return item;
				})),
				text
			}, event);
			if (result instanceof Promise) try {
				await result;
				clear();
				if (usingProvider) controller.textInput.clear();
			} catch {}
			else {
				clear();
				if (usingProvider) controller.textInput.clear();
			}
		} catch {}
	}, [
		usingProvider,
		controller,
		files,
		onSubmit,
		clear
	]);
	const inner = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		accept,
		"aria-label": "Upload files",
		className: "hidden",
		multiple,
		onChange: handleChange,
		ref: inputRef,
		title: "Upload files",
		type: "file"
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("form", {
		className: cn("w-full", className),
		onSubmit: handleSubmit,
		ref: formRef,
		...props,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InputGroup, {
			className: "overflow-hidden",
			children
		})
	})] });
	const withReferencedSources = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocalReferencedSourcesContext.Provider, {
		value: refsCtx,
		children: inner
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocalAttachmentsContext.Provider, {
		value: attachmentsCtx,
		children: withReferencedSources
	});
};
var PromptInputTextarea = ({ onChange, onKeyDown, className, placeholder = "What would you like to know?", ...props }) => {
	const controller = useOptionalPromptInputController();
	const attachments = usePromptInputAttachments();
	const [isComposing, setIsComposing] = (0, import_react.useState)(false);
	const handleKeyDown = (0, import_react.useCallback)((e) => {
		onKeyDown?.(e);
		if (e.defaultPrevented) return;
		if (e.key === "Enter") {
			if (isComposing || e.nativeEvent.isComposing) return;
			if (e.shiftKey) return;
			e.preventDefault();
			const { form } = e.currentTarget;
			if ((form?.querySelector("button[type=\"submit\"]"))?.disabled) return;
			form?.requestSubmit();
		}
		if (e.key === "Backspace" && e.currentTarget.value === "" && attachments.files.length > 0) {
			e.preventDefault();
			const lastAttachment = attachments.files.at(-1);
			if (lastAttachment) attachments.remove(lastAttachment.id);
		}
	}, [
		onKeyDown,
		isComposing,
		attachments
	]);
	const handlePaste = (0, import_react.useCallback)((event) => {
		const items = event.clipboardData?.items;
		if (!items) return;
		const files = [];
		for (const item of items) if (item.kind === "file") {
			const file = item.getAsFile();
			if (file) files.push(file);
		}
		if (files.length > 0) {
			event.preventDefault();
			attachments.add(files);
		}
	}, [attachments]);
	const handleCompositionEnd = (0, import_react.useCallback)(() => setIsComposing(false), []);
	const handleCompositionStart = (0, import_react.useCallback)(() => setIsComposing(true), []);
	const controlledProps = controller ? {
		onChange: (e) => {
			controller.textInput.setInput(e.currentTarget.value);
			onChange?.(e);
		},
		value: controller.textInput.value
	} : { onChange };
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InputGroupTextarea, {
		className: cn("field-sizing-content max-h-48 min-h-16", className),
		name: "message",
		onCompositionEnd: handleCompositionEnd,
		onCompositionStart: handleCompositionStart,
		onKeyDown: handleKeyDown,
		onPaste: handlePaste,
		placeholder,
		...props,
		...controlledProps
	});
};
var PromptInputFooter = ({ className, ...props }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InputGroupAddon, {
	align: "block-end",
	className: cn("justify-between gap-1", className),
	...props
});
var PromptInputSubmit = ({ className, variant = "default", size = "icon-sm", status, onStop, onClick, children, ...props }) => {
	const isGenerating = status === "submitted" || status === "streaming";
	let Icon = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CornerDownLeft, { className: "size-4" });
	if (status === "submitted") Icon = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Spinner, {});
	else if (status === "streaming") Icon = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "size-4" });
	else if (status === "error") Icon = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-4" });
	const handleClick = (0, import_react.useCallback)((e) => {
		if (isGenerating && onStop) {
			e.preventDefault();
			onStop();
			return;
		}
		onClick?.(e);
	}, [
		isGenerating,
		onStop,
		onClick
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InputGroupButton, {
		"aria-label": isGenerating ? "Stop" : "Submit",
		className: cn(className),
		onClick: handleClick,
		size,
		type: isGenerating && onStop ? "button" : "submit",
		variant,
		...props,
		children: children ?? Icon
	});
};
var motionComponentCache = /* @__PURE__ */ new Map();
var getMotionComponent = (element) => {
	let component = motionComponentCache.get(element);
	if (!component) {
		component = motion.create(element);
		motionComponentCache.set(element, component);
	}
	return component;
};
var ShimmerComponent = ({ children, as: Component = "p", className, duration = 2, spread = 2 }) => {
	const reducedMotion = useReducedMotion();
	const MotionComponent = getMotionComponent(Component);
	const style = {
		"--spread": `${(0, import_react.useMemo)(() => (children?.length ?? 0) * spread, [children, spread])}px`,
		backgroundImage: "var(--chat-shimmer)"
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MotionComponent, {
		animate: { backgroundPosition: reducedMotion ? "50% center" : "0% center" },
		className: cn("relative inline-block bg-[length:250%_100%,auto] bg-clip-text text-transparent", "[background-repeat:no-repeat,padding-box]", className),
		initial: { backgroundPosition: reducedMotion ? "50% center" : "100% center" },
		style,
		transition: {
			duration,
			ease: "linear",
			repeat: reducedMotion ? 0 : Number.POSITIVE_INFINITY
		},
		children
	});
};
var Shimmer = (0, import_react.memo)(ShimmerComponent);
var tabs = [{
	id: "fact",
	label: "Факты",
	icon: House,
	note: "Семья, питомцы, вещи и окружение ребёнка — чтобы сказки не спорили с его жизнью. Морфей запоминает их в беседе, или добавьте сами в чате.",
	empty: "Пока нет фактов."
}, {
	id: "interest",
	label: "Интересы",
	icon: Heart,
	note: "Любимые темы и занятия — из них вырастают сюжеты сказок. Морфей узнаёт их в беседе, или добавьте сами в чате.",
	empty: "Пока нет интересов."
}];
function KnowledgeSheet({ world }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const keyboardArea = useKeyboardArea();
	const [tab, setTab] = (0, import_react.useState)("fact");
	const [editing, setEditing] = (0, import_react.useState)(null);
	const [text, setText] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)("");
	const query = useQueryClient();
	const save = useServerFn(saveKnowledge);
	const reduced = useReducedMotion();
	const tags = (0, import_react.useMemo)(() => memoryTags(world, tab), [world, tab]);
	const section = tabs.find((t) => t.id === tab) ?? tabs[0];
	const spring = reduced ? { duration: 0 } : {
		type: "spring",
		stiffness: 360,
		damping: 38,
		mass: .9
	};
	const origin = (0, import_react.useRef)(null);
	const changed = editing !== null && Boolean(text.trim()) && text.trim() !== editing.text;
	function edit(tag, from) {
		origin.current = from;
		setEditing(tag);
		setText(tag.text);
		setError("");
	}
	function closeEditor() {
		if (busy) return;
		setEditing(null);
		setError("");
		origin.current?.focus();
	}
	async function persist(change = {}) {
		if (!editing || !text.trim() || busy) return;
		setBusy(true);
		setError("");
		try {
			await save({ data: {
				key: editing.key,
				category: change.category ?? editing.category,
				text: text.trim(),
				deleted: change.deleted ?? false
			} });
			await Promise.all([query.invalidateQueries({ queryKey: ["parent-chat"] }), query.invalidateQueries({ queryKey: ["universe"] })]);
			setEditing(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Не удалось сохранить.");
		} finally {
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Dialog, {
		open,
		onOpenChange: (value) => {
			if (busy) return;
			setOpen(value);
			setEditing(null);
			setError("");
		},
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogTrigger, {
			asChild: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
				variant: "sphere",
				size: "default",
				className: "parent-header-button profile-trigger",
				"aria-label": "Факты и интересы",
				title: "Факты и интересы",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserRound, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: world.child.name.trim() || "Ребёнок" })]
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, { children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogPortal, {
			forceMount: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogContent, {
				forceMount: true,
				asChild: true,
				"aria-describedby": void 0,
				onEscapeKeyDown: (event) => {
					if (!editing) return;
					event.preventDefault();
					closeEditor();
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
					ref: keyboardArea,
					className: "memory-screen",
					initial: {
						opacity: 0,
						y: reduced ? 0 : 28
					},
					animate: {
						opacity: 1,
						y: 0
					},
					exit: {
						opacity: 0,
						y: reduced ? 0 : 28
					},
					transition: spring,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
							className: "parent-header",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "aria-hidden": "true" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogTitle, {
									className: "sr-only",
									children: "Факты и интересы"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "memory-toggle",
									role: "tablist",
									"aria-label": "Факты и интересы",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.span, {
										"aria-hidden": "true",
										className: "memory-toggle-thumb",
										initial: false,
										animate: { x: tab === "fact" ? 0 : 46 },
										transition: spring
									}), tabs.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
										variant: "sphere",
										size: "icon",
										role: "tab",
										"aria-selected": tab === t.id,
										"aria-controls": `memory-${t.id}`,
										"aria-label": t.label,
										title: t.label,
										className: "memory-toggle-option",
										onClick: () => {
											if (tab !== t.id) navigator.vibrate?.(10);
											setTab(t.id);
										},
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(t.icon, {})
									}, t.id))]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "parent-header-right",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogClose, {
										asChild: true,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											variant: "sphere",
											size: "icon",
											className: "parent-header-button",
											"aria-label": "Закрыть",
											title: "Закрыть",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {})
										})
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "memory-scroll edge-fade no-scrollbar",
							role: "tabpanel",
							id: `memory-${tab}`,
							"aria-label": tab === "fact" ? "Факты" : "Интересы",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
								mode: "wait",
								initial: false,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
									className: "memory-section",
									initial: {
										opacity: 0,
										y: reduced ? 0 : 12
									},
									animate: {
										opacity: 1,
										y: 0
									},
									exit: {
										opacity: 0,
										y: reduced ? 0 : -8
									},
									transition: { duration: reduced ? 0 : .2 },
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "journal-section-title",
											children: section.label
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "journal-section-note",
											children: section.note
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "memory-cloud",
											children: tags.map((tag, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
												layout: !reduced,
												initial: {
													opacity: 0,
													scale: reduced ? 1 : .92,
													y: reduced ? 0 : 8
												},
												animate: {
													opacity: 1,
													scale: 1,
													y: 0
												},
												transition: {
													...spring,
													delay: reduced ? 0 : Math.min(i * .025, .3)
												},
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
													variant: "sphere",
													className: `memory-tag memory-tag-${tab}`,
													title: tag.text,
													onClick: (event) => edit(tag, event.currentTarget),
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TagLabel, { text: tag.text })
												})
											}, tag.key))
										}),
										tags.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "memory-empty",
											children: section.empty
										})
									]
								}, tab)
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, { children: editing && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
							className: "memory-edit",
							initial: { opacity: 0 },
							animate: { opacity: 1 },
							exit: { opacity: 0 },
							transition: {
								duration: reduced ? 0 : .22,
								ease: "easeOut"
							},
							onClick: (event) => {
								if (event.target === event.currentTarget) closeEditor();
							},
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								className: "memory-edit-form",
								onSubmit: (event) => {
									event.preventDefault();
									if (changed) persist();
									else closeEditor();
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "memory-edit-field",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											"aria-label": tab === "fact" ? "Текст факта" : "Текст интереса",
											value: text,
											maxLength: 300,
											rows: 1,
											autoFocus: true,
											onFocus: (event) => {
												const end = event.currentTarget.value.length;
												event.currentTarget.setSelectionRange(end, end);
											},
											onChange: (event) => setText(event.target.value),
											onKeyDown: (event) => {
												if (event.key !== "Enter" || event.shiftKey) return;
												event.preventDefault();
												event.currentTarget.form?.requestSubmit();
											}
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "submit",
											variant: "sphere",
											size: "icon",
											disabled: busy || !text.trim(),
											className: "parent-submit",
											"aria-label": "Сохранить",
											title: "Сохранить",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {})
										})]
									}),
									error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										role: "alert",
										className: "form-error",
										children: error
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "memory-edit-actions",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "button",
											variant: "sphere",
											size: "icon",
											disabled: busy,
											className: "memory-edit-delete",
											"aria-label": "Удалить",
											title: "Удалить",
											onClick: () => void persist({ deleted: true }),
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "button",
											variant: "sphere",
											disabled: busy || !text.trim(),
											className: "memory-edit-move",
											onClick: () => void persist({ category: tab === "fact" ? "interest" : "fact" }),
											children: tab === "fact" ? "В интересы" : "В факты"
										})]
									})
								]
							})
						}) })
					]
				})
			})
		}) })]
	});
}
function AccountSettingsSheet({ world, onCleared }) {
	const { user } = useAccount();
	const [open, setOpen] = (0, import_react.useState)(false);
	const keyboardArea = useKeyboardArea();
	const [scope, setScope] = (0, import_react.useState)(null);
	const [editing, setEditing] = (0, import_react.useState)(null);
	const [rule, setRule] = (0, import_react.useState)(null);
	const rules = parentRules(world);
	const [text, setText] = (0, import_react.useState)("");
	const [confirmation, setConfirmation] = (0, import_react.useState)("");
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)("");
	const query = useQueryClient();
	const navigate = useNavigate();
	const clear = useServerFn(clearAccountData);
	const save = useServerFn(saveKnowledge);
	const reduced = useReducedMotion();
	const spring = reduced ? { duration: 0 } : {
		type: "spring",
		stiffness: 360,
		damping: 38,
		mass: .9
	};
	function closeLayer() {
		if (busy) return;
		setScope(null);
		setEditing(null);
		setRule(null);
		setError("");
		setConfirmation("");
	}
	function edit(field) {
		setEditing(field);
		setText(field === "name" ? world.child.name : String(world.child.age));
		setError("");
	}
	async function refresh() {
		await Promise.all([
			query.invalidateQueries({ queryKey: ["parent-chat"] }),
			query.invalidateQueries({ queryKey: ["universe"] }),
			query.invalidateQueries({ queryKey: ["sphere-story"] })
		]);
	}
	async function persist() {
		if (!editing || busy) return;
		let change;
		try {
			change = identityChange(editing, text);
		} catch {
			setError(editing === "name" ? "Введите имя — от 1 до 30 символов." : "Возраст — от 2 до 12 полных лет.");
			return;
		}
		setBusy(true);
		setError("");
		try {
			await save({ data: change });
			await refresh();
			setEditing(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Не удалось сохранить профиль.");
		} finally {
			setBusy(false);
		}
	}
	async function persistRule(deleted = false) {
		if (!rule || busy || !text.trim()) return;
		setBusy(true);
		setError("");
		try {
			await save({ data: {
				key: rule.key,
				category: "rule",
				text: text.trim(),
				deleted
			} });
			await refresh();
			setRule(null);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Не удалось сохранить правило.");
		} finally {
			setBusy(false);
		}
	}
	async function signOut$1() {
		setBusy(true);
		setError("");
		try {
			await signOut();
			await query.cancelQueries();
			query.clear();
			await navigate({
				to: "/auth",
				replace: true
			});
		} catch {
			setError("Не удалось выйти. Попробуйте ещё раз.");
		} finally {
			setBusy(false);
		}
	}
	async function remove() {
		if (!scope || confirmation !== "Удалить" || busy) return;
		setBusy(true);
		setError("");
		try {
			await clear({ data: {
				scope,
				confirmation: "Удалить"
			} });
			if (scope === "account") {
				await signOut$1();
				return;
			}
			onCleared?.();
			await refresh();
			setScope(null);
			setConfirmation("");
		} catch (e) {
			setError(e instanceof Error ? e.message : "Не удалось завершить удаление.");
		} finally {
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Dialog, {
		open,
		onOpenChange: (value) => {
			if (!busy) {
				setOpen(value);
				closeLayer();
			}
		},
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogTrigger, {
			asChild: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				variant: "sphere",
				size: "icon",
				className: "parent-header-button",
				"aria-label": "Настройки аккаунта",
				title: "Настройки аккаунта",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, {})
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, { children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogPortal, {
			forceMount: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogContent, {
				forceMount: true,
				asChild: true,
				"aria-describedby": void 0,
				onEscapeKeyDown: (event) => {
					if (busy || editing || scope || rule) {
						event.preventDefault();
						closeLayer();
					}
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
					ref: keyboardArea,
					className: "memory-screen settings-screen",
					initial: {
						opacity: 0,
						y: reduced ? 0 : 28
					},
					animate: {
						opacity: 1,
						y: 0
					},
					exit: {
						opacity: 0,
						y: reduced ? 0 : 28
					},
					transition: spring,
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
							className: "parent-header",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "aria-hidden": "true" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogTitle, {
									className: "sr-only",
									children: "Настройки"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "aria-hidden": "true" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "parent-header-right",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogClose, {
										asChild: true,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											variant: "sphere",
											size: "icon",
											className: "parent-header-button",
											disabled: busy,
											"aria-label": "Закрыть настройки",
											title: "Закрыть настройки",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {})
										})
									})
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "settings-scroll edge-fade no-scrollbar",
							inert: editing !== null || scope !== null || rule !== null,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "settings-section",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "journal-section-title",
											children: "Ребёнок"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "journal-section-note",
											children: "Имя и возраст помогают Морфею обращаться к ребёнку и выбирать понятные ему сказки."
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "settings-pills",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
												variant: "sphere",
												className: "memory-tag settings-pill",
												disabled: busy,
												onClick: () => edit("name"),
												"aria-label": "Изменить имя ребёнка",
												title: "Изменить имя",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserRound, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: world.child.name })]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
												variant: "sphere",
												className: "memory-tag settings-pill",
												disabled: busy,
												onClick: () => edit("age"),
												"aria-label": "Изменить возраст ребёнка",
												title: "Изменить возраст",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cake, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: ageLabel(world.child.age) })]
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "settings-section",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "journal-section-title",
											children: "Правила родителя"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "journal-section-note",
											children: "Постоянные указания Морфею: он соблюдает их в каждом разговоре и в каждой сказке. Новое правило добавьте в чате кнопкой «Добавить правило»."
										}),
										rules.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "settings-rows",
											children: rules.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
												variant: "sphere",
												className: "settings-row",
												disabled: busy,
												"aria-label": `Изменить правило: ${item.text}`,
												title: "Изменить правило",
												onClick: () => {
													setRule(item);
													setText(item.text);
													setError("");
												},
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScrollText, {}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.text }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, {})
												]
											}, item.key))
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "journal-section-note",
											children: "Пока нет правил."
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "settings-section",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "journal-section-title",
											children: "Аккаунт"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "journal-section-note",
											children: "Ваши разговоры, сказки и память доступны после входа в этот аккаунт."
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "account-email",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mail, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: user?.email })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
											variant: "sphere",
											className: "settings-row",
											disabled: busy,
											onClick: () => void signOut$1(),
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, {}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Выйти из аккаунта" }),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, {})
											]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "settings-section",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "journal-section-title",
											children: "Данные"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "journal-section-note",
											children: "Удаление нельзя отменить. Перед очисткой попросим подтверждение."
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "settings-rows",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
												variant: "sphere",
												className: "settings-row",
												disabled: busy,
												onClick: () => setScope("history"),
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Очистить переписку" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, {})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
												variant: "sphere",
												className: "settings-row settings-danger",
												disabled: busy,
												onClick: () => setScope("account"),
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Удалить аккаунт" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronRight, {})
												]
											})]
										})
									]
								}),
								error && !editing && !scope && !rule && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									role: "alert",
									className: "form-error",
									children: error
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(AnimatePresence, { children: [rule && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
							className: "memory-edit settings-edit",
							initial: { opacity: 0 },
							animate: { opacity: 1 },
							exit: { opacity: 0 },
							transition: { duration: reduced ? 0 : .22 },
							onClick: (event) => {
								if (event.target === event.currentTarget) closeLayer();
							},
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								className: "memory-edit-form",
								noValidate: true,
								onSubmit: (event) => {
									event.preventDefault();
									if (text.trim() !== rule.text) persistRule();
									else closeLayer();
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "journal-section-title",
										children: "Правило родителя"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "journal-section-note",
										children: "Морфей соблюдает его в каждом разговоре и в каждой сказке."
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "memory-edit-field",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											"aria-label": "Текст правила",
											value: text,
											maxLength: 300,
											rows: 2,
											autoFocus: true,
											disabled: busy,
											onFocus: (event) => {
												const end = event.currentTarget.value.length;
												event.currentTarget.setSelectionRange(end, end);
											},
											onChange: (event) => {
												setText(event.target.value);
												setError("");
											},
											onKeyDown: (event) => {
												if (event.key !== "Enter" || event.shiftKey) return;
												event.preventDefault();
												event.currentTarget.form?.requestSubmit();
											}
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "submit",
											variant: "sphere",
											size: "icon",
											className: "parent-submit",
											"aria-label": "Сохранить",
											title: "Сохранить",
											disabled: busy || !text.trim(),
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {})
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "memory-edit-actions settings-edit-actions",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "button",
											variant: "sphere",
											size: "icon",
											disabled: busy,
											className: "memory-edit-delete",
											"aria-label": "Удалить правило",
											title: "Удалить правило",
											onClick: () => void persistRule(true),
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {})
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "button",
											variant: "sphere",
											disabled: busy,
											onClick: closeLayer,
											children: "Отмена"
										})]
									}),
									error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										role: "alert",
										className: "form-error",
										children: error
									})
								]
							})
						}), (editing || scope) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
							className: "memory-edit settings-edit",
							initial: { opacity: 0 },
							animate: { opacity: 1 },
							exit: { opacity: 0 },
							transition: { duration: reduced ? 0 : .22 },
							onClick: (event) => {
								if (event.target === event.currentTarget) closeLayer();
							},
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
								className: "memory-edit-form",
								noValidate: true,
								onSubmit: (event) => {
									event.preventDefault();
									if (editing) persist();
									else remove();
								},
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "journal-section-title",
										children: editing ? editing === "name" ? "Имя ребёнка" : "Возраст ребёнка" : scope === "account" ? "Удалить аккаунт?" : "Очистить переписку?"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "journal-section-note",
										children: editing ? editing === "name" ? "Так Морфей будет обращаться к ребёнку." : "От 2 до 12 полных лет." : scope === "account" ? "Все разговоры, сказки, записи и память будут удалены без возможности восстановления." : "Разговоры с Морфеем, переписка родителя и все сказки с озвучкой будут удалены. Факты и интересы останутся."
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "memory-edit-field",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
											autoFocus: true,
											className: "settings-input",
											"aria-label": editing ? editing === "name" ? "Имя ребёнка" : "Возраст ребёнка" : "Подтверждение удаления",
											type: editing === "age" ? "number" : "text",
											min: editing === "age" ? 2 : void 0,
											max: editing === "age" ? 12 : void 0,
											step: editing === "age" ? 1 : void 0,
											maxLength: editing === "name" ? 30 : void 0,
											value: editing ? text : confirmation,
											placeholder: editing ? void 0 : "Введите «Удалить»",
											autoComplete: "off",
											disabled: busy,
											onChange: (event) => {
												if (editing) setText(event.target.value);
												else setConfirmation(event.target.value);
												setError("");
											}
										}), editing && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											type: "submit",
											variant: "sphere",
											size: "icon",
											className: "parent-submit",
											"aria-label": "Сохранить",
											title: "Сохранить",
											disabled: busy || !text.trim(),
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {})
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "memory-edit-actions settings-edit-actions",
										children: [
											editing === "age" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
												type: "button",
												variant: "sphere",
												size: "icon",
												title: "Уменьшить возраст",
												"aria-label": "Уменьшить возраст",
												disabled: busy || Number(text) <= 2,
												onClick: () => setText(String(Math.max(2, Number(text) - 1))),
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minus, {})
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
												type: "button",
												variant: "sphere",
												size: "icon",
												title: "Увеличить возраст",
												"aria-label": "Увеличить возраст",
												disabled: busy || Number(text) >= 12,
												onClick: () => setText(String(Math.min(12, Number(text) + 1))),
												children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {})
											})] }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
												type: "button",
												variant: "sphere",
												disabled: busy,
												onClick: closeLayer,
												children: "Отмена"
											}),
											!editing && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
												type: "submit",
												variant: "sphere",
												className: "settings-danger",
												disabled: busy || confirmation !== "Удалить",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {}), busy ? "Удаляю…" : "Удалить"]
											})
										]
									}),
									error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										role: "alert",
										className: "form-error",
										children: error
									})
								]
							})
						})] })
					]
				})
			})
		}) })]
	});
}
var Popover = Root2;
var PopoverTrigger = Trigger;
var PopoverContent = import_react.forwardRef(({ className, align = "center", sideOffset = 4, ...props }, ref) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Portal, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Content2, {
	ref,
	align,
	sideOffset,
	className: cn("z-50 w-72 rounded-md border bg-popover p-4 text-popover-foreground shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 origin-(--radix-popover-content-transform-origin)", className),
	...props
}) }));
PopoverContent.displayName = Content2.displayName;
function MemoryText({ text, terms }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: highlightMemory(text, terms).map((part, index) => part.category ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Popover, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PopoverTrigger, {
		asChild: true,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			type: "button",
			variant: "ghost",
			className: `memory-highlight memory-highlight-${part.category}`,
			"aria-label": `${part.category === "fact" ? "Факт" : "Интерес"}: ${part.text}`,
			title: part.category === "fact" ? "Факт" : "Интерес",
			children: part.text
		})
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PopoverContent, {
		className: `memory-detail memory-detail-${part.category}`,
		side: "top",
		sideOffset: 10,
		collisionPadding: 20,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "memory-detail-label",
			children: [part.category === "fact" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserRound, { size: 14 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, { size: 14 }), part.category === "fact" ? "Факт" : "Интерес"]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: part.text })]
	})] }, index) : part.kind ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("mark", {
		className: `memory-highlight memory-highlight-${part.kind}`,
		children: part.text
	}, index) : part.text) });
}
function highlightChildren(children, terms) {
	return import_react.Children.map(children, (child) => {
		if (typeof child === "string") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MemoryText, {
			text: child,
			terms
		});
		if ((0, import_react.isValidElement)(child) && child.props.children) return (0, import_react.cloneElement)(child, {}, highlightChildren(child.props.children, terms));
		return child;
	});
}
function StoryMessage({ text, terms }) {
	const [expanded, setExpanded] = (0, import_react.useState)(false);
	const reduced = useReducedMotion();
	const contentId = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "story-text-message",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
			initial: false,
			id: contentId,
			animate: { height: expanded ? "auto" : 156 },
			transition: {
				duration: reduced ? 0 : .45,
				ease: [
					.16,
					1,
					.3,
					1
				]
			},
			className: `story-prose ${expanded ? "" : "story-prose-collapsed"}`,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "whitespace-pre-wrap",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MemoryText, {
					text,
					terms
				})
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
			variant: "ghost",
			className: "story-expand",
			"aria-expanded": expanded,
			"aria-controls": contentId,
			onClick: () => setExpanded(!expanded),
			children: [expanded ? "Свернуть" : "Раскрыть", expanded ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { size: 15 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { size: 15 })]
		})]
	});
}
function JournalSphere() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "parent-mini-sphere",
		"aria-hidden": "true",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, {})
	});
}
function JournalDate({ onDate }) {
	const { scrollRef, contentRef } = useStickToBottomContext();
	(0, import_react.useEffect)(() => {
		const scroller = scrollRef.current;
		if (!scroller) return;
		let frame = 0;
		const update = () => {
			frame = 0;
			const sections = Array.from(scroller.querySelectorAll("[data-journal-date]"));
			const header = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
			const line = scroller.getBoundingClientRect().top + header + 16;
			const date = (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4 ? sections.at(-1) : sections.find((section) => section.getBoundingClientRect().bottom > line))?.dataset["journalDate"];
			if (date) onDate(date);
		};
		const schedule = () => {
			frame ||= requestAnimationFrame(update);
		};
		update();
		scroller.addEventListener("scroll", schedule, { passive: true });
		const observer = new ResizeObserver(schedule);
		observer.observe(scroller);
		if (contentRef.current) observer.observe(contentRef.current);
		return () => {
			cancelAnimationFrame(frame);
			scroller.removeEventListener("scroll", schedule);
			observer.disconnect();
		};
	}, [
		scrollRef,
		contentRef,
		onDate
	]);
	return null;
}
function EarlierEntries({ first, more, onMore }) {
	const { scrollRef } = useStickToBottomContext();
	const before = (0, import_react.useRef)(null);
	(0, import_react.useLayoutEffect)(() => {
		const scroller = scrollRef.current;
		if (!scroller || before.current === null) return;
		scroller.scrollTop += scroller.scrollHeight - before.current;
		before.current = null;
	}, [first, scrollRef]);
	(0, import_react.useEffect)(() => {
		const scroller = scrollRef.current;
		if (!scroller || !more) return;
		const check = () => {
			if (before.current !== null || scroller.scrollTop > 700) return;
			before.current = scroller.scrollHeight;
			onMore();
		};
		scroller.addEventListener("scroll", check, { passive: true });
		return () => scroller.removeEventListener("scroll", check);
	}, [
		first,
		more,
		onMore,
		scrollRef
	]);
	return null;
}
function LatestInView({ jump }) {
	const { scrollRef, scrollToBottom, isAtBottom } = useStickToBottomContext();
	const atEnd = (0, import_react.useRef)(isAtBottom);
	atEnd.current = isAtBottom;
	(0, import_react.useEffect)(() => {
		jump.current = () => void scrollToBottom("instant");
		const scroller = scrollRef.current;
		if (!scroller) return;
		let height = scroller.clientHeight;
		const observer = new ResizeObserver(() => {
			if (scroller.clientHeight === height) return;
			height = scroller.clientHeight;
			if (atEnd.current) scrollToBottom("instant");
		});
		observer.observe(scroller);
		return () => {
			jump.current = null;
			observer.disconnect();
		};
	}, [
		jump,
		scrollRef,
		scrollToBottom
	]);
	return null;
}
function ParentChat({ owner, history }) {
	const cancel = useServerFn(cancelParentResponse);
	const reload = useServerFn(loadParentChat);
	const world = history.world;
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const router = useRouter();
	const [leaving, setLeaving] = (0, import_react.useState)(false);
	const [opened] = (0, import_react.useState)(() => Date.now());
	const terms = (0, import_react.useMemo)(() => memoryTerms(world), [world]);
	const markdownComponents = (0, import_react.useMemo)(() => ({
		p: ({ children }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: highlightChildren(children, terms) }),
		li: ({ children }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: highlightChildren(children, terms) })
	}), [terms]);
	const textarea = (0, import_react.useRef)(null);
	const requestId = (0, import_react.useRef)(null);
	const [activeRequest, setActiveRequest] = (0, import_react.useState)(history.activeRequest);
	const [draft, setDraft] = (0, import_react.useState)("");
	const [command, setCommand] = (0, import_react.useState)(null);
	const [showCommands, setShowCommands] = (0, import_react.useState)(false);
	const chip = (0, import_react.useRef)(null);
	const [indent, setIndent] = (0, import_react.useState)(0);
	(0, import_react.useLayoutEffect)(() => {
		const element = chip.current;
		if (!command || !element) {
			setIndent(0);
			return;
		}
		const measure = () => setIndent(Math.ceil(element.getBoundingClientRect().width) + 8);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [command]);
	const screen = useKeyboardArea();
	const reduced = useReducedMotion();
	(0, import_react.useEffect)(() => {
		const theme = document.querySelector("meta[name=\"theme-color\"]");
		const screen = document.querySelector(".parent-screen");
		const context = document.createElement("canvas").getContext("2d");
		if (!theme || !screen || !context) return;
		const previous = theme.content;
		context.fillStyle = getComputedStyle(screen).backgroundColor;
		context.fillRect(0, 0, 1, 1);
		const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
		if (r === void 0 || g === void 0 || b === void 0) return;
		theme.content = `#${[
			r,
			g,
			b
		].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
		return () => {
			theme.content = previous;
		};
	}, []);
	const [toolError, setToolError] = (0, import_react.useState)(null);
	const [stopping, setStopping] = (0, import_react.useState)(false);
	const transport = (0, import_react.useMemo)(() => new DefaultChatTransport({
		api: "/api/parent-chat",
		headers: async () => {
			const token = await accountToken();
			if (!token) throw new Error("Войдите в аккаунт, чтобы продолжить переписку.");
			return { Authorization: `Bearer ${token}` };
		},
		prepareSendMessagesRequest: ({ messages, body }) => {
			const last = messages.filter((message) => message.role === "user").at(-1);
			const id = body?.["requestId"];
			if (!last || typeof id !== "string") throw new Error("Сообщение не отправлено.");
			return { body: {
				requestId: id,
				messageId: last.id,
				text: messageText(last)
			} };
		},
		fetch: async (input, init) => {
			const response = await fetch(input, init);
			if (!response.ok) {
				let explanation = "Не удалось отправить сообщение. Попробуйте позже.";
				try {
					const body = await response.json();
					if (body && typeof body === "object" && "error" in body && typeof body.error === "string") explanation = body.error;
				} catch {}
				throw new Error(explanation);
			}
			return response;
		}
	}), []);
	const { messages, setMessages, sendMessage, status, error, stop, clearError } = useChat({
		id: `parent-${owner}`,
		messages: history.messages,
		messageMetadataSchema: parentMetadataSchema,
		transport,
		onFinish: () => {
			requestId.current = null;
			setActiveRequest(null);
			queryClient.invalidateQueries({ queryKey: ["parent-chat", owner] });
		},
		onError: () => {
			setActiveRequest(null);
		}
	});
	const busy = status === "submitted" || status === "streaming";
	const jumpToLatest = (0, import_react.useRef)(null);
	const saved = (0, import_react.useRef)(/* @__PURE__ */ new Set());
	(0, import_react.useEffect)(() => {
		if (busy) return;
		const present = new Set(history.messages.map((message) => message.id));
		setMessages((current) => {
			const merged = new Map(current.filter((message) => present.has(message.id) || !saved.current.has(message.id)).map((message) => [message.id, message]));
			for (const message of history.messages) merged.set(message.id, message);
			for (const id of present) saved.current.add(id);
			return [...merged.values()].sort((a, b) => Date.parse(a.metadata?.createdAt ?? "") - Date.parse(b.metadata?.createdAt ?? ""));
		});
		setActiveRequest(history.activeRequest);
	}, [
		history.messages,
		history.activeRequest,
		busy,
		setMessages
	]);
	(0, import_react.useEffect)(() => () => {
		stop();
	}, [stop]);
	function submit(text, previous) {
		if (!text.trim() || busy || activeRequest || stopping) return;
		clearError();
		setToolError(null);
		setDraft("");
		setCommand(null);
		const id = crypto.randomUUID();
		requestId.current = id;
		sendMessage({
			text: text.trim(),
			metadata: previous?.metadata ?? { createdAt: (/* @__PURE__ */ new Date()).toISOString() },
			...previous ? { messageId: previous.id } : {}
		}, { body: { requestId: id } });
		jumpToLatest.current?.();
		textarea.current?.focus({ preventScroll: true });
	}
	async function stopResponse() {
		setStopping(true);
		setToolError(null);
		const id = requestId.current ?? activeRequest;
		await stop();
		try {
			if (id) await cancel({ data: { requestId: id } });
			const latest = await reload();
			setActiveRequest(latest.activeRequest);
			requestId.current = null;
		} catch (problem) {
			setToolError(problem instanceof Error ? problem.message : "Не удалось остановить ответ.");
		} finally {
			setStopping(false);
			textarea.current?.focus({ preventScroll: true });
		}
	}
	const timeline = (0, import_react.useMemo)(() => buildJournal(messages, history.voiceNotes, history.storyRequests, world), [
		messages,
		history.voiceNotes,
		history.storyRequests,
		world
	]);
	const [anchor, setAnchor] = (0, import_react.useState)(null);
	const page = journalWindow(timeline, anchor);
	const first = page.visible[0]?.id;
	const earlier = timeline[page.earlier]?.id ?? null;
	(0, import_react.useEffect)(() => {
		if (anchor === null && first) setAnchor(first);
	}, [anchor, first]);
	const showEarlier = (0, import_react.useCallback)(() => setAnchor(earlier), [earlier]);
	const days = journalDays(page.visible);
	const [visibleDate, setVisibleDate] = (0, import_react.useState)(null);
	const headerDate = visibleDate ?? days.at(-1)?.date;
	(0, import_react.useEffect)(() => {
		router.preloadRoute({ to: "/dashboard" });
	}, [router]);
	function close() {
		try {
			if (!reduced) navigator.vibrate?.(12);
		} catch {}
		if (reduced) navigate({ to: "/dashboard" });
		else setLeaving(true);
	}
	const lastUser = messages.filter((message) => message.role === "user").at(-1);
	const showThinking = status === "submitted" || status === "streaming" && !messageText(messages.at(-1) ?? { parts: [] }).trim();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		ref: screen,
		className: `parent-screen${leaving ? " is-leaving" : ""}`,
		onAnimationEnd: (event) => {
			if (leaving && event.target === event.currentTarget) navigate({ to: "/dashboard" });
		},
		onClickCapture: (event) => {
			if (reduced || !(event.target instanceof Element)) return;
			if (!event.target.closest("button, a")) return;
			try {
				navigator.vibrate?.(10);
			} catch {}
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "parent-header",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "sr-only",
						children: "История общения с Морфеем"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KnowledgeSheet, { world }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
						className: "parent-header-date",
						dateTime: headerDate,
						children: headerDate ? dayLabel(headerDate) : "Сегодня"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "parent-header-right",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountSettingsSheet, {
							world,
							onCleared: () => {
								setMessages([]);
								setAnchor(null);
							}
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							variant: "sphere",
							size: "icon",
							className: "parent-header-button",
							"aria-label": "Вернуться к Морфею",
							title: "Вернуться к Морфею",
							onClick: close,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {})
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Conversation, {
				className: "parent-conversation edge-fade",
				"aria-label": "Переписка с Морфеем",
				initial: "instant",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EarlierEntries, {
						first,
						more: page.start > 0,
						onMore: showEarlier
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(JournalDate, { onDate: setVisibleDate }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LatestInView, { jump: jumpToLatest }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ConversationContent, {
						className: "parent-transcript",
						children: [
							timeline.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ConversationEmptyState, {
								className: "parent-empty",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(JournalSphere, {}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { children: "Я рядом." }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "О чём поговорим?" })
								]
							}),
							days.map((day) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
								className: "journal-day",
								"data-journal-date": day.date,
								children: day.entries.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Message, {
									from: item.author === "sphere" ? "assistant" : "user",
									className: `parent-message journal-${item.author} ${item.kind === "event" ? "journal-event" : ""} ${Date.parse(item.date) > opened ? "journal-fresh" : ""}`,
									"data-entry-kind": item.kind,
									"data-entry-id": item.id,
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(MessageContent, {
										className: "parent-message-content",
										children: [item.author !== "sphere" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "parent-message-author",
											children: item.author === "child" ? world.child.name.trim() || "Ребёнок" : "Родитель"
										}), item.kind === "story" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StoryMessage, {
											text: item.text,
											terms
										}) : item.message?.role === "assistant" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageResponse, {
											components: markdownComponents,
											isAnimating: status === "streaming" && item.id === messages.at(-1)?.id,
											children: item.text
										}, JSON.stringify(terms)) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "whitespace-pre-wrap",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MemoryText, {
												text: item.text.trim(),
												terms
											})
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageActions, {
										className: "parent-message-actions",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
											dateTime: item.date,
											children: new Intl.DateTimeFormat("ru-RU", {
												hour: "2-digit",
												minute: "2-digit"
											}).format(new Date(item.date))
										})
									})]
								}, item.id))
							}, day.key)),
							(showThinking || activeRequest) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Message, {
								from: "assistant",
								className: "parent-message journal-sphere",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MessageContent, {
									className: "parent-message-content",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shimmer, {
										className: "parent-thinking",
										children: "Думаю…"
									})
								})
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConversationScrollButton, {
						"aria-label": "К последнему сообщению",
						title: "К последнему сообщению",
						className: "parent-scroll-button"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
				className: "parent-composer-area",
				children: [
					(error || toolError) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "parent-chat-error",
						role: "alert",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: toolError ?? error?.message }), error && lastUser && !busy && !activeRequest && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							variant: "sphere",
							size: "icon",
							"aria-label": "Повторить ответ",
							title: "Повторить ответ",
							onClick: () => submit(messageText(lastUser), lastUser),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, {})
						})]
					}),
					activeRequest && !busy && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "parent-recovery",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Ответ ещё формируется" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							variant: "sphere",
							size: "icon",
							disabled: stopping,
							"aria-label": "Остановить предыдущий ответ",
							title: "Остановить предыдущий ответ",
							onClick: () => void stopResponse(),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, {})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
						initial: false,
						children: showCommands && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
							className: "parent-command-list no-scrollbar",
							initial: {
								opacity: 0,
								height: 0
							},
							animate: {
								opacity: 1,
								height: "auto"
							},
							exit: {
								opacity: 0,
								height: 0
							},
							transition: { duration: reduced ? 0 : .3 },
							"aria-label": "Команды Морфею",
							children: COMMANDS.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								variant: "tag",
								disabled: busy || Boolean(activeRequest),
								onClick: () => {
									setCommand(c);
									setShowCommands(false);
									textarea.current?.focus();
								},
								className: "parent-command",
								children: c.label
							}, c.label))
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptInput, {
						className: "parent-composer",
						maxFiles: 0,
						onSubmit: ({ text }) => submit(command ? `${command.label}: ${text}` : text),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "composer-row",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
									variant: "ghost",
									type: "button",
									size: "icon",
									className: "composer-plus",
									"aria-label": "Показать команды",
									title: "Команды Морфею",
									"aria-expanded": showCommands,
									onClick: () => setShowCommands(!showCommands),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 22 })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "composer-field",
									style: { "--command-indent": `${indent}px` },
									children: [command && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										ref: chip,
										className: "composer-command",
										"data-category": command.category,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: command.label }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
											variant: "ghost",
											type: "button",
											size: "icon",
											"aria-label": "Убрать подсказку",
											title: "Убрать подсказку",
											onClick: () => {
												setCommand(null);
												textarea.current?.focus();
											},
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { size: 13 })
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptInputTextarea, {
										ref: textarea,
										value: draft,
										onChange: (event) => setDraft(event.target.value),
										onScroll: (event) => {
											if (chip.current) chip.current.style.transform = `translateY(${-event.currentTarget.scrollTop}px)`;
										},
										onKeyDown: (event) => {
											const field = event.currentTarget;
											if (command && event.key === "Backspace" && field.selectionStart === 0 && field.selectionEnd === 0) setCommand(null);
										},
										placeholder: command ? command.category === "fact" ? "Что важно запомнить?" : command.category === "interest" ? "Чем увлекается ребёнок?" : "Что Морфею соблюдать всегда?" : "Сообщение Морфею…",
										"aria-label": "Сообщение Морфею",
										maxLength: command ? command.category === "rule" ? 300 : 5800 : 6e3
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
									initial: false,
									children: (Boolean(draft.trim()) || busy) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.div, {
										className: "parent-submit-reveal",
										initial: {
											width: 0,
											opacity: 0,
											scale: .8
										},
										animate: {
											width: 43,
											opacity: 1,
											scale: 1
										},
										exit: {
											width: 0,
											opacity: 0,
											scale: .8
										},
										transition: {
											duration: reduced ? 0 : .18,
											ease: "easeOut"
										},
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptInputFooter, {
											className: "parent-composer-footer",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptInputSubmit, {
												className: "parent-submit",
												status,
												disabled: stopping || Boolean(activeRequest) || !busy && !draft.trim(),
												onStop: () => void stopResponse(),
												"aria-label": busy ? "Остановить ответ" : "Отправить сообщение",
												title: busy ? "Остановить ответ" : "Отправить сообщение",
												children: busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUp, {})
											})
										})
									})
								})
							]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "parent-composer-note",
						children: "Важные события, новости ребенка и ваши пожелания уточняйте в чате"
					})
				]
			})
		]
	});
}
function ParentPage() {
	const { userId } = Route.useRouteContext();
	const { data } = useSuspenseQuery(parentChatQuery(userId));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ParentChat, {
		owner: userId,
		history: data
	}, userId);
}
//#endregion
export { ParentPage as component };
