/* Inpaint‑Anything helpers patched for Gradio 4.40+                       */
/* Only selectors / MutationObserver tweaks changed – see   ⚠  markers.   */

// ‑‑‑ Utility helpers ---------------------------------------------------------
const root = () => document.querySelector("gradio-app")?.shadowRoot || document;

const waitForEl = (parent, selector, mustExist = true) =>
  new Promise(res => {
    const ok = () => !!parent.querySelector(selector) === mustExist;
    if (ok()) return res();
    const obs = new MutationObserver(() => ok() && (obs.disconnect(), res()));
    obs.observe(parent, { childList: true, subtree: true, attributes: true }); // ⚠ attr
  });

const delay = ms => new Promise(r => setTimeout(r, ms));

// ‑‑‑ Button helpers (language‑agnostic) -------------------------------------
const queryBtn = (el, rx) =>
  [...el.querySelectorAll('button[aria-label]')].find(b => rx.test(b.ariaLabel)); // ⚠ regex

const inpaintAnything_waitForElement = async (parent, selector, exist) => {
    return waitForEl(parent, selector, exist);
};

const inpaintAnything_waitForStyle = async (parent, selector, style) => {
    return new Promise((resolve) => {
        const observer = new MutationObserver(() => {
            if (!parent.querySelector(selector) || !parent.querySelector(selector).style[style]) {
                return;
            }
            observer.disconnect();
            resolve(undefined);
        });

        observer.observe(parent, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["style"],
        });

        if (!!parent.querySelector(selector) && !!parent.querySelector(selector).style[style]) {
            resolve(undefined);
        }
    });
};

const inpaintAnything_timeout = (ms) => {
    return new Promise(function (resolve, reject) {
        setTimeout(() => reject("Timeout"), ms);
    });
};

async function inpaintAnything_sendToInpaint() {
    const waitForElementToBeInDocument = (parent, selector) =>
        Promise.race([inpaintAnything_waitForElement(parent, selector, true), inpaintAnything_timeout(10000)]);

    const waitForElementToBeRemoved = (parent, selector) =>
        Promise.race([inpaintAnything_waitForElement(parent, selector, false), inpaintAnything_timeout(10000)]);

    const updateGradioImage = async (element, url, name) => {
        const blob = await (await fetch(url)).blob();
        const file = new File([blob], name, { type: "image/png" });
        const dt = new DataTransfer();
        dt.items.add(file);

        function getClearButton() {
            let clearButton = null;
            let clearLabel = null;

            let allButtons = element.querySelectorAll("button");
            if (allButtons.length > 0) {
                for (let button of allButtons) {
                    let label = button.getAttribute("aria-label");
                    if (label && !label.includes("Edit") && !label.includes("Éditer")) {
                        clearButton = button;
                        clearLabel = label;
                        break;
                    }
                }
            }
            return [clearButton, clearLabel];
        }

        const [clearButton, clearLabel] = getClearButton();

        if (clearButton) {
            clearButton?.click();
            await waitForElementToBeRemoved(element, `button[aria-label='${clearLabel}']`);
        }

        const input = element.querySelector("input[type='file']");
        input.value = "";
        input.files = dt.files;
        input.dispatchEvent(
            new Event("change", {
                bubbles: true,
                composed: true,
            })
        );
        await waitForElementToBeInDocument(element, "button");
    };

    const inputImg = document.querySelector("#ia_input_image img");
    const maskImg = document.querySelector("#mask_out_image img");

    if (!inputImg || !maskImg) {
        return;
    }

    const inputImgDataUrl = inputImg.src;
    const maskImgDataUrl = maskImg.src;

    window.scrollTo(0, 0);
    switch_to_img2img_tab(4);

    await waitForElementToBeInDocument(document.querySelector("#img2img_inpaint_upload_tab"), "#img_inpaint_base");

    await updateGradioImage(document.querySelector("#img_inpaint_base"), inputImgDataUrl, "input.png");
    await updateGradioImage(document.querySelector("#img_inpaint_mask"), maskImgDataUrl, "mask.png");
}

async function inpaintAnything_clearSamMask() {
    const waitForElementToBeInDocument = (parent, selector) =>
        Promise.race([inpaintAnything_waitForElement(parent, selector, true), inpaintAnything_timeout(1000)]);

    const elemId = "#ia_sam_image";

    const targetElement = root().querySelector(elemId);  // ⚠ use root()
    if (!targetElement) {
        return;
    }
    
    // Reset styles
    targetElement.style.transform = null;
    targetElement.style.zIndex = null;
    targetElement.style.overflow = "auto";

    // ⚠ Find clear button using regex instead of exact text
    const clearBtn = queryBtn(targetElement, /clear/i);
    if (clearBtn) {
        clearBtn.click();
    }
    
    // ⚠ Find remove button using regex instead of exact text
    const removeBtn = queryBtn(targetElement, /remove/i);
    if (!removeBtn) {
        return;
    }
    
    if (typeof inpaintAnything_clearSamMask.clickRemoveImage === "undefined") {
        inpaintAnything_clearSamMask.clickRemoveImage = () => {
            targetElement.style.transform = null;
            targetElement.style.zIndex = null;
        };
    } else {
        removeBtn.removeEventListener("click", inpaintAnything_clearSamMask.clickRemoveImage);
    }
    removeBtn.addEventListener("click", inpaintAnything_clearSamMask.clickRemoveImage);
}

async function inpaintAnything_clearSelMask() {
    const waitForElementToBeInDocument = (parent, selector) =>
        Promise.race([inpaintAnything_waitForElement(parent, selector, true), inpaintAnything_timeout(1000)]);

    const elemId = "#ia_sel_mask";

    const targetElement = root().querySelector(elemId);  // ⚠ use root()
    if (!targetElement) {
        return;
    }

    // Reset styles
    targetElement.style.transform = null;
    targetElement.style.zIndex = null;
    targetElement.style.overflow = "auto";

    // ⚠ Find clear button using regex instead of exact text
    const clearBtn = queryBtn(targetElement, /clear/i);
    if (clearBtn) {
        clearBtn.click();
    }
    
    // ⚠ Find remove button using regex instead of exact text
    const removeBtn = queryBtn(targetElement, /remove/i);
    if (!removeBtn) {
        return;
    }

    if (typeof inpaintAnything_clearSelMask.clickRemoveImage === "undefined") {
        inpaintAnything_clearSelMask.clickRemoveImage = () => {
            targetElement.style.transform = null;
            targetElement.style.zIndex = null;
        };
    } else {
        removeBtn.removeEventListener("click", inpaintAnything_clearSelMask.clickRemoveImage);
    }
    removeBtn.addEventListener("click", inpaintAnything_clearSelMask.clickRemoveImage);
}

async function inpaintAnything_initSamSelMask() {
    inpaintAnything_clearSamMask();
    inpaintAnything_clearSelMask();
}

async function inpaintAnything_getPrompt(tabName, promptId, negPromptId) {
    const tabTxt2img = document.querySelector(`#tab_${tabName}`);
    if (!tabTxt2img) {
        return;
    }

    const txt2imgPrompt = tabTxt2img.querySelector(`#${tabName}_prompt textarea`);
    const txt2imgNegPrompt = tabTxt2img.querySelector(`#${tabName}_neg_prompt textarea`);
    if (!txt2imgPrompt || !txt2imgNegPrompt) {
        return;
    }

    const iaSdPrompt = document.querySelector(`#${promptId} textarea`);
    const iaSdNPrompt = document.querySelector(`#${negPromptId} textarea`);
    if (!iaSdPrompt || !iaSdNPrompt) {
        return;
    }

    iaSdPrompt.value = txt2imgPrompt.value;
    iaSdNPrompt.value = txt2imgNegPrompt.value;

    iaSdPrompt.dispatchEvent(new Event("input", { bubbles: true }));
    iaSdNPrompt.dispatchEvent(new Event("input", { bubbles: true }));
}

async function inpaintAnything_getTxt2imgPrompt() {
    inpaintAnything_getPrompt("txt2img", "ia_sd_prompt", "ia_sd_n_prompt");
}

async function inpaintAnything_getImg2imgPrompt() {
    inpaintAnything_getPrompt("img2img", "ia_sd_prompt", "ia_sd_n_prompt");
}

async function inpaintAnything_webuiGetTxt2imgPrompt() {
    inpaintAnything_getPrompt("txt2img", "ia_webui_sd_prompt", "ia_webui_sd_n_prompt");
}

async function inpaintAnything_webuiGetImg2imgPrompt() {
    inpaintAnything_getPrompt("img2img", "ia_webui_sd_prompt", "ia_webui_sd_n_prompt");
}

async function inpaintAnything_cnGetTxt2imgPrompt() {
    inpaintAnything_getPrompt("txt2img", "ia_cn_sd_prompt", "ia_cn_sd_n_prompt");
}

async function inpaintAnything_cnGetImg2imgPrompt() {
    inpaintAnything_getPrompt("img2img", "ia_cn_sd_prompt", "ia_cn_sd_n_prompt");
}

onUiLoaded(async () => {
    const elementIDs = {
        ia_sam_image: "#ia_sam_image",
        ia_sel_mask: "#ia_sel_mask",
        ia_out_image: "#ia_out_image",
        ia_cleaner_out_image: "#ia_cleaner_out_image",
        ia_webui_out_image: "#ia_webui_out_image",
        ia_cn_out_image: "#ia_cn_out_image"
    };

    function setStyleHeight(elemId, height) {
        const elem = gradioApp().querySelector(elemId);
        if (elem) {
            if (!elem.style.height) {
                elem.style.height = height;
                const observer = new MutationObserver(() => {
                    const divPreview = elem.querySelector(".preview");
                    if (divPreview) {
                        divPreview.classList.remove("fixed-height");
                    }
                });
                observer.observe(elem, {
                    childList: true,
                    attributes: true,
                    attributeFilter: ["class"],
                });
            }
        }
    }

    setStyleHeight(elementIDs.ia_out_image, "520px");
    setStyleHeight(elementIDs.ia_cleaner_out_image, "520px");
    setStyleHeight(elementIDs.ia_webui_out_image, "520px");
    setStyleHeight(elementIDs.ia_cn_out_image, "520px");

    const HOTKEY_RESET = "r";
    const HOTKEY_FULLSCREEN = "s";

    /**
     * Gradio 4 ImageEditor (pixi) draws with event.screen; the brush *preview* <span> is
     * position:absolute using child/parent getBoundingClientRect deltas. The editor's
     * .image-container uses flex centering, while the <span> is not a descendant of the
     * canvas .wrap, so the preview is offset (often vertically) unless the flex layout is
     * top/left aligned. See gradio _frontend_code/imageeditor/shared (Brush.svelte +
     * ImageEditor.svelte). UI lives under gradio-app shadow root, so the fix must be
     * injected there (document.head styles do not apply inside shadow).
     */
    (function installImageEditorLayoutFix() {
        const id = "ia-inpaint-imageeditor-layout-fix";
        const css = `
#ia_sam_image .image-container,
#ia_sel_mask .image-container {
  align-items: stretch !important;
  display: flex !important;
  flex-direction: column !important;
  justify-content: flex-start !important;
  max-height: 100%;
  position: relative;
  overflow: hidden !important;
  width: 100%;
  max-width: 100%;
}
#ia_sam_image .image-container > .wrap,
#ia_sel_mask .image-container > .wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  height: auto;
  min-height: 0;
  box-sizing: border-box;
  flex: 1 1 auto !important;
  overflow: auto !important;
  transform-origin: 0 0;
}
#ia_sam_image .stage-wrap,
#ia_sel_mask .stage-wrap {
  box-sizing: border-box;
  flex: 0 0 auto;
  margin: 0 !important;
  max-height: none !important;
  max-width: none !important;
  transform-origin: 0 0;
}
#ia_sam_image canvas,
#ia_sel_mask canvas {
  max-height: none !important;
  max-width: none !important;
}
/* Let Gradio's brush-size preview cursor render above the canvas. */
#ia_sam_image .image-container > span,
#ia_sam_image .tools-wrap > span,
#ia_sel_mask .image-container > span,
#ia_sel_mask .tools-wrap > span {
  border-radius: 50% !important;
  box-shadow: none !important;
  display: block !important;
  filter: none !important;
  outline: 1px solid rgba(15, 23, 42, 0.45);
  pointer-events: none;
  z-index: 45;
}
#ia_sam_image,
#ia_sel_mask {
  position: relative;
}
#ia_sam_image .image-container,
#ia_sel_mask .image-container {
  overflow: hidden !important;
}
#ia_sam_image .tools-wrap,
#ia_sel_mask .tools-wrap {
  align-self: center;
  flex: 0 0 auto;
  margin: 0 !important;
  max-width: calc(100% - 24px);
  position: static;
  transform: none;
}
#ia_sam_image .image-container > .wrap,
#ia_sam_image canvas,
#ia_sel_mask .image-container > .wrap,
#ia_sel_mask canvas {
  cursor: crosshair !important;
}
#ia_sam_image .tools-wrap,
#ia_sel_mask .tools-wrap {
  align-items: center !important;
  box-sizing: border-box;
  display: flex !important;
  flex-wrap: wrap !important;
  gap: 6px 8px !important;
  justify-content: center !important;
  line-height: 1 !important;
  max-height: 96px;
  max-width: min(720px, calc(100% - 24px));
  min-height: 0 !important;
  overflow-x: auto;
  overflow-y: auto;
  padding: 8px 10px !important;
}
#ia_sam_image .tools-wrap > *,
#ia_sel_mask .tools-wrap > * {
  flex: 0 0 auto;
  margin: 0 !important;
}
#ia_sam_image .tools-wrap button,
#ia_sam_image .tools-wrap [role="button"],
#ia_sel_mask .tools-wrap button,
#ia_sel_mask .tools-wrap [role="button"] {
  align-items: center !important;
  border-radius: 999px !important;
  box-sizing: border-box;
  display: inline-flex !important;
  font-size: 13px !important;
  height: 30px !important;
  justify-content: center !important;
  min-height: 30px !important;
  min-width: 30px !important;
  padding: 0 !important;
  width: 30px !important;
}
#ia_sam_image .tools-wrap input[type="color"],
#ia_sel_mask .tools-wrap input[type="color"] {
  border-radius: 999px !important;
  height: 30px !important;
  min-height: 30px !important;
  min-width: 30px !important;
  overflow: hidden;
  padding: 0 !important;
  width: 30px !important;
}
#ia_sam_image .tools-wrap input[type="range"],
#ia_sel_mask .tools-wrap input[type="range"] {
  flex: 1 1 220px;
  height: 18px !important;
  margin: 0 !important;
  max-width: 360px;
  min-width: 160px;
}
#ia_sam_image .tools-wrap svg,
#ia_sel_mask .tools-wrap svg {
  height: 18px !important;
  width: 18px !important;
}
#ia_sam_image .tools-wrap .wrap,
#ia_sel_mask .tools-wrap .wrap {
  gap: 4px !important;
  max-width: 260px !important;
  min-height: 0 !important;
  padding-bottom: 6px !important;
  width: min(260px, calc(100vw - 48px)) !important;
}
#ia_sam_image .tools-wrap .swatch,
#ia_sel_mask .tools-wrap .swatch {
  gap: 6px !important;
  margin: 0 !important;
  padding-left: 0 !important;
}
#ia_sam_image .tools-wrap .color,
#ia_sam_image .tools-wrap .empty,
#ia_sam_image .tools-wrap .colorpicker,
#ia_sel_mask .tools-wrap .color,
#ia_sel_mask .tools-wrap .empty,
#ia_sel_mask .tools-wrap .colorpicker {
  height: 26px !important;
  width: 26px !important;
}
#ia_sam_image .tools-wrap .sep,
#ia_sel_mask .tools-wrap .sep {
  margin: 0 6px !important;
}
.ia-canvas-zoom-toolbar {
  align-items: center;
  background: rgba(10, 15, 25, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.42);
  border-radius: 6px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
  color: #f8fafc;
  display: flex;
  gap: 4px;
  left: 12px;
  padding: 5px;
  position: absolute;
  top: 12px;
  z-index: 40;
}
.ia-canvas-zoom-toolbar button {
  align-items: center;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: inherit;
  cursor: pointer;
  display: inline-flex;
  font: 600 12px/1.1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  height: 26px;
  justify-content: center;
  min-width: 30px;
  padding: 0 8px;
}
.ia-canvas-zoom-toolbar button:hover {
  background: rgba(148, 163, 184, 0.18);
  border-color: rgba(148, 163, 184, 0.45);
}
.ia-canvas-zoom-value {
  color: #cbd5e1;
  font: 600 12px/1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  min-width: 42px;
  text-align: center;
}
`;
        const tryInject = () => {
            const host = document.querySelector("gradio-app");
            const styleRoot = host?.shadowRoot || document.head || document.body;
            if (!styleRoot) return false;

            if (styleRoot.querySelector(`#${id}`)) return true;
            const s = document.createElement("style");
            s.id = id;
            s.textContent = css;
            styleRoot.appendChild(s);
            return true;
        };
        if (tryInject()) return;
        let n = 0;
        const t = setInterval(() => {
            if (tryInject() || ++n > 40) clearInterval(t);
        }, 100);
    })();

    /**
     * S/R hotkeys: avoid CSS transform fake-fullscreen; use native Fullscreen API.
     */
    if (!window.__iaInpaintFullscreenSync) {
        window.__iaInpaintFullscreenSync = true;
        const onFs = () => {
            for (const id of ["#ia_sam_image", "#ia_sel_mask"]) {
                const el = gradioApp().querySelector(id);
                if (!el) continue;
                const current = document.fullscreenElement || document.webkitFullscreenElement;
                if (current === el) {
                    el.style.zIndex = "998";
                } else {
                    el.style.zIndex = null;
                }
            }
        };
        document.addEventListener("fullscreenchange", onFs);
        document.addEventListener("webkitfullscreenchange", onFs);
    }

    function applyZoomAndPan(elemId) {
        const targetElement = gradioApp().querySelector(elemId);

        if (!targetElement) {
            console.log("Element not found");
            return;
        }

        const MIN_ZOOM = 0.25;
        const MAX_ZOOM = 6;
        const ZOOM_STEP = 1.2;
        const state = {
            zoom: 1,
            baseWidth: 0,
            baseHeight: 0,
            userZoomed: false,
            fitTimer: null,
        };

        targetElement.style.transformOrigin = "0 0";

        function clampZoom(value) {
            if (!Number.isFinite(value) || value <= 0) return 1;
            return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
        }

        function getParts() {
            return {
                wrap: targetElement.querySelector(".image-container > .wrap"),
                stageWrap: targetElement.querySelector(".stage-wrap"),
            };
        }

        function getCanvases(wrap) {
            return wrap ? [...wrap.querySelectorAll("canvas")] : [];
        }

        function refreshBaseSize() {
            const {wrap, stageWrap} = getParts();
            const canvases = getCanvases(stageWrap || wrap);
            const canvas = canvases.find(c => c.width && c.height);

            if (canvas) {
                state.baseWidth = canvas.width;
                state.baseHeight = canvas.height;
            } else if (wrap) {
                const rect = wrap.getBoundingClientRect();
                state.baseWidth = state.baseWidth || Math.max(1, Math.round(rect.width / state.zoom));
                state.baseHeight = state.baseHeight || Math.max(1, Math.round(rect.height / state.zoom));
            }

            return state.baseWidth > 0 && state.baseHeight > 0;
        }

        function getInputImageBounds() {
            const inputImg = gradioApp().querySelector("#ia_input_image img");
            if (!inputImg || !inputImg.naturalWidth || !inputImg.naturalHeight) return null;

            const pad = 20;
            const maxWidth = Math.max(1, state.baseWidth - pad * 2);
            const maxHeight = Math.max(1, state.baseHeight - pad * 2);
            const scale = Math.min(maxWidth / inputImg.naturalWidth, maxHeight / inputImg.naturalHeight);
            const width = Math.max(1, Math.round(inputImg.naturalWidth * scale));
            const height = Math.max(1, Math.round(inputImg.naturalHeight * scale));

            return {
                x: Math.max(0, Math.round((state.baseWidth - width) / 2)),
                y: Math.max(0, Math.round((state.baseHeight - height) / 2)),
                width,
                height,
            };
        }

        function getContentBounds() {
            const {wrap} = getParts();
            const canvases = getCanvases(wrap);
            const fallback = {x: 0, y: 0, width: state.baseWidth, height: state.baseHeight};
            const inputBounds = getInputImageBounds();
            if (inputBounds) return inputBounds;

            let bounds = null;

            for (const canvas of canvases) {
                if (!canvas.width || !canvas.height) continue;

                try {
                    const ctx = canvas.getContext("2d", {willReadFrequently: true});
                    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                    let minX = canvas.width;
                    let minY = canvas.height;
                    let maxX = -1;
                    let maxY = -1;

                    for (let y = 0; y < canvas.height; y++) {
                        for (let x = 0; x < canvas.width; x++) {
                            const i = (y * canvas.width + x) * 4;
                            const alpha = data[i + 3];
                            const lum = data[i] + data[i + 1] + data[i + 2];
                            if (alpha > 8 && lum > 12) {
                                minX = Math.min(minX, x);
                                minY = Math.min(minY, y);
                                maxX = Math.max(maxX, x);
                                maxY = Math.max(maxY, y);
                            }
                        }
                    }

                    if (maxX >= minX && maxY >= minY) {
                        const nextBounds = {
                            x: minX,
                            y: minY,
                            width: maxX - minX + 1,
                            height: maxY - minY + 1,
                        };
                        if (!bounds || nextBounds.width * nextBounds.height > bounds.width * bounds.height) {
                            bounds = nextBounds;
                        }
                    }
                } catch (_err) {
                    return fallback;
                }
            }

            return bounds || fallback;
        }

        function setZoom(nextZoom, options = {}) {
            const {wrap, stageWrap} = getParts();
            if (!wrap || !refreshBaseSize()) return;

            const oldZoom = state.zoom || 1;
            const keepPoint = options.keepPoint;
            const viewport = wrap;
            const viewportRect = viewport.getBoundingClientRect();
            let pointX = null;
            let pointY = null;

            if (
                keepPoint &&
                Number.isFinite(keepPoint.x) &&
                Number.isFinite(keepPoint.y)
            ) {
                pointX = (viewport.scrollLeft + keepPoint.x - viewportRect.left) / oldZoom;
                pointY = (viewport.scrollTop + keepPoint.y - viewportRect.top) / oldZoom;
            }

            const keepCenter = options.keepCenter !== false && pointX === null;
            const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / oldZoom;
            const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / oldZoom;

            state.zoom = clampZoom(nextZoom);
            const width = Math.max(1, Math.round(state.baseWidth * state.zoom));
            const height = Math.max(1, Math.round(state.baseHeight * state.zoom));

            wrap.style.width = "100%";
            wrap.style.height = "auto";
            wrap.style.minHeight = "0";
            wrap.style.maxWidth = "none";
            wrap.style.maxHeight = "none";
            wrap.style.flex = "1 1 auto";

            if (stageWrap) {
                stageWrap.style.width = `${width}px`;
                stageWrap.style.height = `${height}px`;
                stageWrap.style.maxWidth = "none";
                stageWrap.style.maxHeight = "none";
                stageWrap.style.flex = "0 0 auto";
            }

            for (const canvas of getCanvases(stageWrap || wrap)) {
                canvas.style.width = `${width}px`;
                canvas.style.height = `${height}px`;
                canvas.style.maxWidth = "none";
                canvas.style.maxHeight = "none";
            }

            if (pointX !== null) {
                viewport.scrollLeft = Math.max(0, pointX * state.zoom - (keepPoint.x - viewportRect.left));
                viewport.scrollTop = Math.max(0, pointY * state.zoom - (keepPoint.y - viewportRect.top));
            } else if (keepCenter) {
                viewport.scrollLeft = Math.max(0, centerX * state.zoom - viewport.clientWidth / 2);
                viewport.scrollTop = Math.max(0, centerY * state.zoom - viewport.clientHeight / 2);
            }

            const value = targetElement.querySelector(".ia-canvas-zoom-value");
            if (value) value.textContent = `${Math.round(state.zoom * 100)}%`;
        }

        function fitLongestSide() {
            const {wrap} = getParts();
            if (!wrap || !refreshBaseSize()) return;

            const bounds = getContentBounds();
            const availableWidth = Math.max(1, wrap.clientWidth - 16);
            const availableHeight = Math.max(1, wrap.clientHeight - 16);
            const zoom = clampZoom(Math.min(
                availableWidth / Math.max(1, bounds.width),
                availableHeight / Math.max(1, bounds.height),
            ));

            setZoom(zoom, {keepCenter: false});
            wrap.scrollLeft = Math.max(0, (bounds.x + bounds.width / 2) * state.zoom - wrap.clientWidth / 2);
            wrap.scrollTop = Math.max(0, (bounds.y + bounds.height / 2) * state.zoom - wrap.clientHeight / 2);
        }

        function scheduleFit(force = false) {
            if (!force && state.userZoomed) return;
            if (state.fitTimer) clearTimeout(state.fitTimer);
            state.fitTimer = setTimeout(() => {
                state.fitTimer = null;
                requestAnimationFrame(fitLongestSide);
            }, 80);
        }

        function zoomBy(multiplier, options = {}) {
            state.userZoomed = true;
            setZoom(state.zoom * multiplier, options);
        }

        function resetZoom() {
            state.userZoomed = false;
            scheduleFit(true);
        }

        function ensureToolbar() {
            if (targetElement.querySelector(".ia-canvas-zoom-toolbar")) return;

            const toolbar = document.createElement("div");
            toolbar.className = "ia-canvas-zoom-toolbar";
            toolbar.innerHTML = `
                <button type="button" data-ia-zoom="out" title="Zoom out">-</button>
                <span class="ia-canvas-zoom-value">100%</span>
                <button type="button" data-ia-zoom="in" title="Zoom in">+</button>
                <button type="button" data-ia-zoom="fit" title="Fit longest side">Fit</button>
                <button type="button" data-ia-zoom="actual" title="Actual size">100</button>
            `;

            toolbar.addEventListener("click", event => {
                const button = event.target.closest("button[data-ia-zoom]");
                if (!button) return;
                event.preventDefault();
                event.stopPropagation();

                const action = button.dataset.iaZoom;
                if (action === "out") zoomBy(1 / ZOOM_STEP);
                else if (action === "in") zoomBy(ZOOM_STEP);
                else if (action === "fit") resetZoom();
                else if (action === "actual") {
                    state.userZoomed = true;
                    setZoom(1);
                }
            });

            targetElement.appendChild(toolbar);
        }

        function fitToScreen() {
            const inFs = document.fullscreenElement === targetElement
                || document.webkitFullscreenElement === targetElement;
            if (inFs) {
                if (document.exitFullscreen) void document.exitFullscreen();
                else if (document.webkitExitFullscreen) void document.webkitExitFullscreen();
                return;
            }
            if (document.fullscreenElement || document.webkitFullscreenElement) {
                return;
            }
            if (targetElement.requestFullscreen) {
                void targetElement.requestFullscreen({ navigationUI: "hide" });
            } else if (targetElement.webkitRequestFullscreen) {
                void targetElement.webkitRequestFullscreen();
            }
        }

        function resetFullscreenAndZoom() {
            const inFs = document.fullscreenElement === targetElement
                || document.webkitFullscreenElement === targetElement;
            if (inFs) {
                if (document.exitFullscreen) void document.exitFullscreen();
                else if (document.webkitExitFullscreen) void document.webkitExitFullscreen();
            }
            targetElement.style.transform = "";
            targetElement.style.width = null;
            targetElement.style.height = null;
            resetZoom();
        }

        // Reset layout when a new file is opened (file input is inside the block)
        const fileInput = gradioApp().querySelector(`${elemId} input[type="file"]`);
        if (fileInput) {
            fileInput.addEventListener("click", resetFullscreenAndZoom);
        }

        function handleKeyDown(event) {
            if (
                (event.ctrlKey && event.code === "KeyV") ||
                (event.ctrlKey && event.code === "KeyC") ||
                event.code === "F5"
            ) {
                return;
            }

            if (event.target.nodeName === "TEXTAREA" || event.target.nodeName === "INPUT") {
                return;
            }

            const k = event.key.toLowerCase();
            let action = null;
            if (k === HOTKEY_RESET) action = resetFullscreenAndZoom;
            else if (k === HOTKEY_FULLSCREEN) action = fitToScreen;

            if (action) {
                event.preventDefault();
                action(event);
            }
        }

        let isKeyDownHandlerAttached = false;

        function onPointerEnter() {
            if (!isKeyDownHandlerAttached) {
                document.addEventListener("keydown", handleKeyDown, false);
                isKeyDownHandlerAttached = true;
            }
        }

        function onPointerLeave() {
            if (isKeyDownHandlerAttached) {
                document.removeEventListener("keydown", handleKeyDown, false);
                isKeyDownHandlerAttached = false;
            }
        }

        targetElement.addEventListener("pointerenter", onPointerEnter, { passive: true });
        targetElement.addEventListener("pointerleave", onPointerLeave, { passive: true });

        targetElement.addEventListener("wheel", event => {
            const {wrap} = getParts();
            if (!wrap || !wrap.contains(event.target)) return;

            const delta = event.deltaY || event.deltaX;
            if (!delta) return;

            event.preventDefault();
            event.stopPropagation();
            zoomBy(delta < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, {
                keepPoint: {
                    x: event.clientX,
                    y: event.clientY,
                },
            });
        }, { passive: false });

        const observer = new MutationObserver(() => {
            refreshBaseSize();
            scheduleFit();
        });
        observer.observe(targetElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["width", "height"],
        });

        ensureToolbar();
        scheduleFit(true);

        if (!window.__iaInpaintFitEditors) window.__iaInpaintFitEditors = [];
        window.__iaInpaintFitEditors.push(() => scheduleFit(true));
    }

    applyZoomAndPan(elementIDs.ia_sam_image);
    applyZoomAndPan(elementIDs.ia_sel_mask);
    // applyZoomAndPan(elementIDs.ia_out_image);
    // applyZoomAndPan(elementIDs.ia_cleaner_out_image);
    // applyZoomAndPan(elementIDs.ia_webui_out_image);
    // applyZoomAndPan(elementIDs.ia_cn_out_image);

    window.inpaintAnything_fitEditors = function() {
        if (!window.__iaInpaintFitEditors) return;
        for (const fit of window.__iaInpaintFitEditors) fit();
    };
});
