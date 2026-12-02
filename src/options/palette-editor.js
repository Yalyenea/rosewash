(function (global) {
  "use strict";

  const colors = {
    base: "Background", surface: "Surface", overlay: "Overlay",
    text: "Text", muted: "Secondary text", link: "Link"
  };
  const accents = ["Red", "Orange", "Gold", "Green", "Cyan", "Blue", "Purple", "Pink"];

  function readHex(value) {
    const hex = value.trim().replace(/^#/, "").toLowerCase();
    if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
    if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((digit) => digit + digit).join("")}`;
    return "";
  }

  function createPaletteEditor({ onSave, onDelete }) {
    const core = global.RosewashCore;
    const byId = (id) => document.querySelector(`#${id}`);
    const dialog = byId("palette-editor");
    const form = byId("palette-editor-form");
    const title = byId("palette-editor-title");
    const fields = byId("palette-editor-fields");
    const inputs = byId("palette-editor-inputs");
    const sourceField = byId("palette-source-field");
    const source = byId("palette-source");
    const name = byId("palette-name");
    const preview = byId("palette-preview");
    const accentDetails = byId("palette-accents");
    const message = byId("palette-delete-message");
    const feedback = byId("palette-editor-status");
    const remove = byId("palette-delete");
    const cancel = byId("palette-cancel");
    const submit = byId("palette-submit");
    let variant, editId, paletteId, selectedId, sources, originalName;
    let deleting = false;

    const chips = accents.map(() => {
      const chip = document.createElement("span");
      byId("palette-preview-accents").appendChild(chip);
      return chip;
    });

    function addField(container, id, label, paint) {
      const field = document.createElement("div");
      field.className = "palette-color-field";
      const caption = document.createElement("label");
      caption.textContent = label;
      caption.htmlFor = id;
      const controls = document.createElement("div");
      controls.className = "palette-color-value";
      const picker = document.createElement("input");
      picker.type = "color";
      picker.setAttribute("aria-label", `Choose ${label.toLowerCase()} color`);
      const hex = document.createElement("input");
      hex.id = id;
      hex.type = "text";
      hex.spellcheck = false;
      hex.autocomplete = "off";
      function set(value) {
        picker.value = hex.value = value;
        hex.setCustomValidity("");
        paint(value);
      }
      picker.addEventListener("input", () => set(picker.value));
      hex.addEventListener("input", () => {
        const value = readHex(hex.value);
        hex.setCustomValidity(value ? "" : "Enter a hex color, such as #286983.");
        if (value) {
          picker.value = value;
          paint(value);
        }
      });
      hex.addEventListener("blur", () => {
        const value = readHex(hex.value);
        if (value) hex.value = value;
      });
      controls.appendChild(picker);
      controls.appendChild(hex);
      field.appendChild(caption);
      field.appendChild(controls);
      container.appendChild(field);
      return { set, picker, hex };
    }

    const colorFields = Object.fromEntries(Object.entries(colors).map(([key, label]) => [
      key, addField(byId("palette-color-fields"), `palette-color-${key}`, label, (value) => {
        preview.style.setProperty(`--preview-${key}`, value);
        if (key === "link") chips[5].style.backgroundColor = value;
      })
    ]));
    // The engine uses the link color for blue accents; both share the same control.
    const accentFields = accents.map((label, index) => index === 5 ? colorFields.link
      : addField(byId("palette-accent-fields"), `palette-accent-${index}`, label, (value) => {
        chips[index].style.backgroundColor = value;
      }));

    function loadSource(preset) {
      const seeds = preset.accents || core.PRESETS["rose-pine"].accents;
      for (const [key, field] of Object.entries(colorFields)) field.set(preset.colors[key]);
      accentFields.forEach((field, index) => {
        if (index !== 5) field.set(seeds[index]);
      });
      // A new starting palette can replace its suggested name, but keep a name the user typed.
      const suggested = editId ? preset.label : `Copy of ${preset.label}`.slice(0, name.maxLength);
      if (!name.value || name.value === originalName) name.value = suggested;
      originalName = suggested;
    }

    function showDeleteConfirmation(confirm) {
      deleting = confirm;
      title.textContent = confirm ? "Delete palette?" : `${editId ? "Edit" : "New"} ${variant} palette`;
      inputs.hidden = confirm;
      message.hidden = !confirm;
      remove.hidden = !editId || confirm;
      cancel.textContent = confirm ? "Keep palette" : "Cancel";
      submit.textContent = confirm ? "Delete palette" : editId ? "Save changes" : "Save and select";
      feedback.textContent = "";
      if (confirm) {
        const selectedMessage = editId === selectedId ? " Rose Pine will become the selected palette." : "";
        message.textContent = `Delete “${sources.get(editId).label}” from your custom palettes?${selectedMessage}`;
        cancel.focus();
      }
    }

    function open(options) {
      ({ variant, selectedId, editId } = options);
      paletteId = editId || `custom-${crypto.randomUUID()}`;
      const builtIn = core.listPresets(variant).map((preset) => [
        preset.id, { label: preset.label, colors: preset[variant], accents: preset.accents }
      ]);
      const custom = core.listCustomPalettes(options.customPalettes, variant);
      sources = new Map([...builtIn, ...custom]);
      source.replaceChildren();
      sourceField.hidden = Boolean(editId);
      if (!editId) {
        for (const [label, palettes] of [["Built-in", builtIn], ["Custom", custom]]) {
          if (!palettes.length) continue;
          const group = document.createElement("optgroup");
          group.label = label;
          for (const [id, palette] of palettes) {
            const option = document.createElement("option");
            option.value = id;
            option.textContent = palette.label;
            group.appendChild(option);
          }
          source.appendChild(group);
        }
        source.value = selectedId;
      }
      name.value = "";
      name.setCustomValidity("");
      accentDetails.open = false;
      loadSource(sources.get(editId || selectedId));
      showDeleteConfirmation(false);
      dialog.showModal();
      name.focus();
      name.select();
    }

    function close() {
      dialog.close();
      // Saving can replace the card that launched the dialog, and deleting removes it.
      const editButton = editId && document.querySelector(`.palette-edit[data-edit-id="${editId}"]`);
      (editButton || byId(`new-${variant}-palette`)).focus();
    }

    function cancelAction() {
      if (deleting) {
        showDeleteConfirmation(false);
        remove.focus();
      } else {
        close();
      }
    }

    remove.addEventListener("click", () => showDeleteConfirmation(true));
    cancel.addEventListener("click", cancelAction);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (!fields.disabled) cancelAction();
    });
    source.addEventListener("change", () => loadSource(sources.get(source.value)));
    name.addEventListener("input", () => name.setCustomValidity(""));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (fields.disabled) return;
      if (!deleting) {
        name.setCustomValidity(name.value.trim() ? "" : "Enter a palette name.");
        // Native validation can only focus an invalid accent field after expansion.
        if (accentFields.some(({ hex }, index) => index !== 5 && !hex.validity.valid)) accentDetails.open = true;
        if (!form.reportValidity()) return;
      }
      fields.disabled = true;
      feedback.textContent = deleting ? "Deleting…" : "Saving…";
      try {
        if (deleting) {
          await onDelete(paletteId);
        } else {
          const paletteColors = Object.fromEntries(Object.entries(colorFields).map(([key, field]) => [key, field.picker.value]));
          await onSave(paletteId, {
            label: name.value.trim(), variant, colors: paletteColors, accents: accentFields.map((field) => field.picker.value)
          });
        }
        close();
      } catch (error) {
        feedback.textContent = `Couldn’t ${deleting ? "delete" : "save"} the palette. ${error.message || "Try again."}`;
      } finally {
        fields.disabled = false;
        if (dialog.open) submit.focus();
      }
    });
    return { open };
  }

  global.createPaletteEditor = createPaletteEditor;
})(globalThis);
