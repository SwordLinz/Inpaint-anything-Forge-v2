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
  align-items: flex-start !important;
  justify-content: flex-start !important;
  position: relative;
}
#ia_sam_image .wrap,
#ia_sel_mask .wrap {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}
/* Hide Gradio brush preview circle (<span>) that drifts on Forge/Gradio 4 */
#ia_sam_image .tools-wrap span,
#ia_sam_image .image-container > span,
#ia_sel_mask .tools-wrap span,
#ia_sel_mask .image-container > span {
  display: none !important;
}
/* Keep a stable system cursor instead of body cursor none */
#ia_sam_image .tools-wrap,
#ia_sam_image .wrap,
#ia_sam_image canvas,
#ia_sel_mask .tools-wrap,
#ia_sel_mask .wrap,
#ia_sel_mask canvas {
  cursor: crosshair !important;
}
`;
        const tryInject = () => {
            const host = document.querySelector("gradio-app");
            if (host && !host.shadowRoot) return false;
            if (host?.shadowRoot) {
                if (host.shadowRoot.getElementById(id)) return true;
                const s = document.createElement("style");
                s.id = id;
                s.textContent = css;
                host.shadowRoot.appendChild(s);
                return true;
            }
            if (document.getElementById(id)) return true;
            const s = document.createElement("style");
            s.id = id;
            s.textContent = css;
            (document.head || document.body).appendChild(s);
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

        targetElement.style.transformOrigin = "0 0";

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

        function resetZoom() {
            const inFs = document.fullscreenElement === targetElement
                || document.webkitFullscreenElement === targetElement;
            if (inFs) {
                if (document.exitFullscreen) void document.exitFullscreen();
                else if (document.webkitExitFullscreen) void document.webkitExitFullscreen();
            }
            targetElement.style.transform = "";
            targetElement.style.width = null;
            targetElement.style.height = null;
        }

        // Reset layout when a new file is opened (file input is inside the block)
        const fileInput = gradioApp().querySelector(`${elemId} input[type="file"]`);
        if (fileInput) {
            fileInput.addEventListener("click", resetZoom);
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
            if (k === HOTKEY_RESET) action = resetZoom;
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
    }

    applyZoomAndPan(elementIDs.ia_sam_image);
    applyZoomAndPan(elementIDs.ia_sel_mask);
    // applyZoomAndPan(elementIDs.ia_out_image);
    // applyZoomAndPan(elementIDs.ia_cleaner_out_image);
    // applyZoomAndPan(elementIDs.ia_webui_out_image);
    // applyZoomAndPan(elementIDs.ia_cn_out_image);
});
