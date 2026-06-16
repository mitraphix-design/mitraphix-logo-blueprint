/*
 * Mitraphix Logo Blueprint
 * Version: 2.0 (Studio Overhaul)
 * Objective: Generate professional technical construction sheets, grids, and specs.
 */

#target illustrator

(function() {
    // --- Global Config ---
    var CONFIG = {
        LAYER_NAME: "CONSTRUCTION_LAYER",
        NODE_SIZE: 2.5,
        X_UNIT: null,
        COLORS: {}
    };

    function getOrCreateGlobalColor(doc, name, baseColor) {
        var spot;
        try {
            spot = doc.spots.getByName(name);
        } catch(e) {
            spot = doc.spots.add();
            spot.name = name;
            spot.colorType = ColorModel.SPOT;
            spot.color = baseColor;
            
            try {
                var group;
                try {
                    group = doc.swatchGroups.getByName("Mitraphix Grid Colors");
                } catch(ge) {
                    group = doc.swatchGroups.add();
                    group.name = "Mitraphix Grid Colors";
                }
                group.addSpot(spot);
            } catch(ge) {}
        }
        
        var spotColor = new SpotColor();
        spotColor.spot = spot;
        spotColor.tint = 100;
        return spotColor;
    }

    // Initialize colors based on active document color space
    function initColors(targetDoc) {
        if (app.documents.length === 0) return;
        var doc = targetDoc || app.activeDocument;
        var isCMYK = (doc.documentColorSpace === DocumentColorSpace.CMYK);

        var cColor, oColor;
        if (isCMYK) {
            cColor = new CMYKColor();
            cColor.cyan = 100; cColor.magenta = 20; cColor.yellow = 0; cColor.black = 0;

            oColor = new CMYKColor();
            oColor.cyan = 0; oColor.magenta = 60; oColor.yellow = 100; oColor.black = 0;
        } else {
            cColor = new RGBColor();
            cColor.red = 0; cColor.green = 150; cColor.blue = 214;

            oColor = new RGBColor();
            oColor.red = 245; oColor.green = 120; oColor.blue = 20;
        }

        CONFIG.COLORS.CYAN = getOrCreateGlobalColor(doc, "Mitraphix Grid Cyan", cColor);
        CONFIG.COLORS.MAGENTA = getOrCreateGlobalColor(doc, "Mitraphix Grid Orange", oColor);
        
        if (isCMYK) {
            var label = new CMYKColor();
            label.cyan = 0; label.magenta = 0; label.yellow = 0; label.black = 70;
            CONFIG.COLORS.LABEL = label;
        } else {
            var label = new RGBColor();
            label.red = 80; label.green = 80; label.blue = 80;
            CONFIG.COLORS.LABEL = label;
        }
    }
    initColors();

    // --- Preferences Management ---
    function getPrefs() {
        var def = {
            docDest: "New Document", extendArtboard: true, artboardSize: "1920x1080 (16:9)", artboardW: "1920", artboardH: "1080",
            grid: true, gridStroke: "0.25", gridStyle: "Solid",
            drawNodes: true, drawHandles: true, handleStroke: "0.25", handleNode: "Circle", nodeSize: "2.5",
            colors: true, 
            proportions: true, propStroke: "0.25", propStyle: "Dashed",
            type: true, fontName: "Custom Font", fontNotes: "Modified for optical balance", drawBackground: true
        };
        try {
            var str = app.preferences.getStringPreference("Mitraphix_LogoBlueprintPrefs");
            if (str) {
                var parts = str.split("|");
                for (var i = 0; i < parts.length; i++) {
                    var kv = parts[i].split("=");
                    if (kv.length == 2) {
                        var val = decodeURIComponent(kv[1]);
                        if (val === "true") def[kv[0]] = true;
                        else if (val === "false") def[kv[0]] = false;
                        else def[kv[0]] = val;
                    }
                }
            }
        } catch(e) {}
        return def;
    }

    function savePrefs(p) {
        var parts = [];
        for (var k in p) {
            if (p.hasOwnProperty(k)) {
                parts.push(k + "=" + encodeURIComponent(p[k]));
            }
        }
        var str = parts.join("|");
        app.preferences.setStringPreference("Mitraphix_LogoBlueprintPrefs", str);
    }

    // --- Main Entry ---
    function main() {
        if (app.documents.length === 0) {
            alert("Open a document with a logo selection.");
            return;
        }

        var doc = app.activeDocument;
        // Capture selection BEFORE dialog opens so it is never lost to undo/cleanup
        var selection = doc.selection;
        if (!selection || selection.length === 0) {
            alert("Please select the logo vector objects.");
            return;
        }

        // showMainDialog returns options when OK is pressed, or null on Cancel
        // Preview cleanup happens inside showMainDialog via direct layer.remove() — no undo involved.
        var options = showMainDialog(doc, selection);
        if (!options) return;

        savePrefs(options);

        // After dialog closes, re-acquire selection. The preview layer was removed directly (no undo),
        // so all item references in 'selection' are still valid.
        var activeSelection = doc.selection;
        if (!activeSelection || activeSelection.length === 0) {
            // Fallback: use the original selection captured before the dialog
            activeSelection = selection;
        }
        if (!activeSelection || activeSelection.length === 0) {
            alert("Selection was lost. Please re-select the logo and run again.");
            return;
        }

        var isNewDoc = (options.docDest === "New Document");

        if (isNewDoc) {
            if (!doc.path || doc.path.toString() === "") {
                alert("The current document must be saved to disk before using 'New Document' mode.");
                return;
            }

            // Build the construction filename
            var baseName = doc.name.replace(/\.[^\.]+$/, "");
            var cSuffix = "_Construction";
            if (baseName.slice(-cSuffix.length) === cSuffix) {
                baseName = baseName.slice(0, -cSuffix.length);
            }
            var newName = baseName + "_Construction.ai";

            // Build construction file path using absoluteURI for cross-platform reliability
            var constructionFile = new File(doc.path.absoluteURI + "/" + newName);
            // Build original file reference
            var originalFile = new File(doc.path.absoluteURI + "/" + doc.name);

            // === SELF-DETECTION: Are we already inside the construction document? ===
            // Compare by filename (most reliable, avoids all path-format issues)
            if (doc.name === newName) {
                // Running from within the construction file itself — run in current document mode
                try {
                    executeAutomator(doc, activeSelection, options);
                } catch(ex_curr) {
                    alert("Error running LogoBlueprint: " + ex_curr.message);
                }
                app.redraw();
                return;
            }

            // === CLOSE any open copies of the construction document ===
            // Use File.name comparison (reliable across all path formats)
            var docsToClose = [];
            for (var d = 0; d < app.documents.length; d++) {
                try {
                    if (app.documents[d].name === newName) {
                        docsToClose.push(app.documents[d]);
                    }
                } catch(ex_iter) {}
            }
            for (var c = 0; c < docsToClose.length; c++) {
                try {
                    docsToClose[c].close(SaveOptions.DONOTSAVECHANGES);
                } catch(ex_close) {}
            }
            if (docsToClose.length > 0) {
                $.sleep(500); // Give OS time to release file handles
            }

            // === DELETE existing construction file before copying ===
            // File.copy returns false if target exists on some AI/OS combinations
            if (constructionFile.exists) {
                try { constructionFile.remove(); } catch(ex_rem) {}
                $.sleep(200); // Let the file system sync
            }

            // === RENAME selected items with temp names (to survive the file copy) ===
            var originalNames = [];
            for (var i = 0; i < activeSelection.length; i++) {
                originalNames.push(activeSelection[i].name);
                activeSelection[i].name = "__TEMP_SELECT_" + i;
            }

            // Save source doc so temp names are baked into the file on disk
            try {
                doc.save();
            } catch(e) {
                for (var i = 0; i < activeSelection.length; i++) {
                    activeSelection[i].name = originalNames[i];
                }
                alert("Failed to save the source document.\n" + e.message);
                return;
            }

            try {
                var copySuccess = originalFile.copy(constructionFile);
                if (!copySuccess) {
                    throw new Error("File copy failed. Close '" + newName + "' if it is open elsewhere, then try again.");
                }

                // Restore original names in source doc immediately
                for (var i = 0; i < activeSelection.length; i++) {
                    activeSelection[i].name = originalNames[i];
                }
                doc.saved = true; // Suppress Illustrator's "modified" prompt when switching

                // === SAFE OPEN: Never call app.open() on an already-open file ===
                var copyDoc = null;
                for (var od = 0; od < app.documents.length; od++) {
                    try {
                        if (app.documents[od].name === newName) {
                            copyDoc = app.documents[od];
                            break;
                        }
                    } catch(ex_od) {}
                }
                if (!copyDoc) {
                    copyDoc = app.open(constructionFile);
                } else {
                    app.activeDocument = copyDoc;
                }

                // Recover selection in copyDoc by finding temp-named items
                var copySelection = [];
                for (var i = 0; i < originalNames.length; i++) {
                    try {
                        var foundItem = copyDoc.pageItems.getByName("__TEMP_SELECT_" + i);
                        foundItem.selected = true;
                        foundItem.name = originalNames[i];
                        copySelection.push(foundItem);
                    } catch(e_find) {}
                }

                if (copySelection.length === 0) {
                    // Temp-named items not found in copy — this means the save/copy did not
                    // capture the renamed items. Restore source doc and abort cleanly.
                    for (var i = 0; i < activeSelection.length; i++) {
                        try { activeSelection[i].name = originalNames[i]; } catch(e_r) {}
                    }
                    try { doc.saved = true; } catch(e_s) {}
                    alert("Could not locate the selected items in the construction file.\nPlease make sure all selected objects are saved (not in an unsaved state) and try again.");
                    return;
                }

                executeAutomator(copyDoc, copySelection, options);
                copyDoc.save();

            } catch(e) {
                // Restore names in source doc on failure
                for (var i = 0; i < activeSelection.length; i++) {
                    try { activeSelection[i].name = originalNames[i]; } catch(e_r) {}
                }
                try { doc.saved = true; } catch(e_s) {}
                alert("New Document failed: " + e.message);
            }

        } else {
            try {
                executeAutomator(doc, activeSelection, options);
            } catch(e) {
                alert("Error running LogoBlueprint: " + e.message);
            }
        }

        app.redraw();
    }

    // --- UI Module ---
    function showMainDialog(doc, selection) {
        var prefs = getPrefs();
        var win = new Window("dialog", "Mitraphix LogoBlueprint 2.0");
        win.orientation = "column";
        win.alignChildren = ["fill", "top"];
        win.spacing = 10;
        win.margins = 16;
        win.preferredSize.width = 380;

        function onControlChange() {
            if (cbPreview.value) {
                runPreview();
            }
        }

        var previewActive = false;
        var previewLayerName = null;
        function cleanupPreview() {
            if (previewActive) {
                // Remove the preview layer directly — NEVER use app.undo().
                // app.undo() invalidates COM object references held in the selection array,
                // causing Illustrator to crash when code later accesses activeSelection[i].name.
                // Direct layer removal (matching the Old Script) is safe and does not touch
                // Illustrator's history stack or any existing object references.
                prepareActiveLayer(doc);
                if (previewLayerName) {
                    try {
                        var l = doc.layers.getByName(previewLayerName);
                        l.locked = false;
                        l.remove();
                    } catch(e) {}
                }
                previewLayerName = null;
                previewActive = false;
            }
        }

        function runPreview() {
            try {
                cleanupPreview();
                var opt = getDialogOptions();
                previewLayerName = executeAutomator(doc, selection, opt, true);
                previewActive = true;
            } catch(e) {
                cleanupPreview();
                alert("Preview Error: " + e.message + " (Line: " + e.line + ")");
            }
            app.redraw();
        }

        function addStrokeRadios(panel, labelStr, curVal, onChange) {
            var g = panel.add("group");
            g.add("statictext", undefined, labelStr);
            var r1 = g.add("radiobutton", undefined, "0.25");
            var r2 = g.add("radiobutton", undefined, "0.5");
            var r3 = g.add("radiobutton", undefined, "0.75");
            var r4 = g.add("radiobutton", undefined, "1.0");
            r1.value = (curVal == "0.25"); r2.value = (curVal == "0.5");
            r3.value = (curVal == "0.75"); r4.value = (curVal == "1.0");
            if (!r1.value && !r2.value && !r3.value && !r4.value) r1.value = true;
            r1.onClick = r2.onClick = r3.onClick = r4.onClick = onChange;
            return { r1:r1, r2:r2, r3:r3, r4:r4, getVal: function() {
                if (r2.value) return "0.5"; if (r3.value) return "0.75"; if (r4.value) return "1.0"; return "0.25";
            }};
        }

        function addStyleRadios(panel, labelStr, curVal, onChange) {
            var g = panel.add("group");
            g.add("statictext", undefined, labelStr);
            var r1 = g.add("radiobutton", undefined, "Solid");
            var r2 = g.add("radiobutton", undefined, "Dashed");
            r1.value = (curVal == "Solid"); r2.value = (curVal == "Dashed");
            if (!r1.value && !r2.value) r1.value = true;
            r1.onClick = r2.onClick = onChange;
            return { getVal: function() { return r1.value ? "Solid" : "Dashed"; } };
        }

        // Module: Document Destination
        var pDoc = win.add("panel", undefined, "1. Document Destination");
        pDoc.alignment = "fill";
        pDoc.alignChildren = "left";
        
        var gDocDest = pDoc.add("group");
        var rDocCur = gDocDest.add("radiobutton", undefined, "Current Document");
        var rDocNew = gDocDest.add("radiobutton", undefined, "New Document");
        rDocCur.value = (prefs.docDest === "Current Document");
        rDocNew.value = !rDocCur.value;
        
        var cbExtend = pDoc.add("checkbox", undefined, "Extend Artboard");
        cbExtend.value = prefs.extendArtboard;
        
        var gAbSize = pDoc.add("group");
        gAbSize.add("statictext", undefined, "Size:");
        var ddAbSize = gAbSize.add("dropdownlist", undefined, ["1920x1080 (16:9)", "1600x1200 (4:3)", "1080x1080 (Square)", "A4 Landscape", "Custom"]);
        ddAbSize.selection = 0;
        for (var i=0; i<ddAbSize.items.length; i++) {
            if (ddAbSize.items[i].text === prefs.artboardSize) {
                ddAbSize.selection = i; break;
            }
        }
        
        var gCustomAb = pDoc.add("group");
        gCustomAb.add("statictext", undefined, "W:");
        var etAbW = gCustomAb.add("edittext", undefined, prefs.artboardW); etAbW.characters = 5;
        gCustomAb.add("statictext", undefined, "H:");
        var etAbH = gCustomAb.add("edittext", undefined, prefs.artboardH); etAbH.characters = 5;
        
        function updateAbUI() {
            var isCustom = (ddAbSize.selection && ddAbSize.selection.text === "Custom");
            etAbW.enabled = isCustom;
            etAbH.enabled = isCustom;
            gAbSize.enabled = cbExtend.value;
            gCustomAb.enabled = cbExtend.value && isCustom;
        }
        cbExtend.onClick = function() { updateAbUI(); onControlChange(); };
        ddAbSize.onChange = function() { updateAbUI(); onControlChange(); };
        etAbW.onChange = onControlChange;
        etAbH.onChange = onControlChange;
        updateAbUI();

        rDocCur.onClick = onControlChange;
        rDocNew.onClick = onControlChange;

        // Module: Grid
        var pGrid = win.add("panel", undefined, "2. Geometric Construction");
        pGrid.alignment = "fill";
        pGrid.alignChildren = "left";
        var cbGrid = pGrid.add("checkbox", undefined, "Enable Module"); cbGrid.value = prefs.grid;
        cbGrid.onClick = onControlChange;
        var gridStroke = addStrokeRadios(pGrid, "Stroke:", prefs.gridStroke, onControlChange);
        var gridStyle = addStyleRadios(pGrid, "Style:", prefs.gridStyle, onControlChange);

        // Module: Handles
        var pHand = win.add("panel", undefined, "3. Bezier Handles");
        pHand.alignment = "fill";
        pHand.alignChildren = "left";
        var gHandEn = pHand.add("group");
        var cbNodes = gHandEn.add("checkbox", undefined, "Draw Nodes"); cbNodes.value = prefs.drawNodes;
        var cbHandles = gHandEn.add("checkbox", undefined, "Draw Handles"); cbHandles.value = prefs.drawHandles;
        cbNodes.onClick = onControlChange;
        cbHandles.onClick = onControlChange;
        var handStroke = addStrokeRadios(pHand, "Stroke:", prefs.handleStroke, onControlChange);
        var gHandShape = pHand.add("group");
        gHandShape.spacing = 15;
        gHandShape.add("statictext", undefined, "Node Shape:");
        var rHandC = gHandShape.add("radiobutton", undefined, "Circle");
        var rHandS = gHandShape.add("radiobutton", undefined, "Square");
        rHandC.value = (prefs.handleNode === "Circle"); rHandS.value = !rHandC.value;
        if (!rHandC.value && !rHandS.value) rHandC.value = true;
        rHandC.onClick = onControlChange;
        rHandS.onClick = onControlChange;
        
        gHandShape.add("statictext", undefined, "Size:");
        var etNodeSize = gHandShape.add("edittext", undefined, prefs.nodeSize);
        etNodeSize.characters = 4;
        
        // Input Validation: Restrict to numeric values and decimals. Block alphabets and special characters.
        etNodeSize.onChanging = function() {
            var val = etNodeSize.text;
            var cleaned = val.replace(/[^0-9\.]/g, "");
            var dotIdx = cleaned.indexOf(".");
            if (dotIdx !== -1) {
                cleaned = cleaned.substring(0, dotIdx + 1) + cleaned.substring(dotIdx + 1).replace(/\./g, "");
            }
            if (val !== cleaned) {
                etNodeSize.text = cleaned;
            }
        };

        etNodeSize.onChange = function() {
            var val = parseFloat(etNodeSize.text);
            if (isNaN(val) || val <= 0) {
                etNodeSize.text = "2.5";
            } else {
                etNodeSize.text = parseFloat(val.toFixed(2)).toString();
            }
            onControlChange();
        };

        etNodeSize.addEventListener("keydown", function(event) {
            var isUp = (event.keyName === "Up");
            var isDown = (event.keyName === "Down");
            
            if (isUp || isDown) {
                event.preventDefault();
                
                var val = parseFloat(etNodeSize.text);
                if (isNaN(val)) val = 2.5;
                
                var interval = 1.0;
                if (event.shiftKey) {
                    interval = 0.25;
                } else if (event.altKey) {
                    interval = 0.5;
                }
                
                var tol = 1e-4;
                var remainder = val % interval;
                var newV;
                if (Math.abs(remainder) < tol || Math.abs(remainder - interval) < tol) {
                    newV = isUp ? val + interval : val - interval;
                } else {
                    if (isUp) {
                        newV = Math.ceil(val / interval) * interval;
                    } else {
                        newV = Math.floor(val / interval) * interval;
                    }
                }
                
                if (newV < 0.1) newV = 0.1;
                etNodeSize.text = parseFloat(newV.toFixed(2)).toString();
                onControlChange();
            }
        });

        // Module: Proportions
        var pProp = win.add("panel", undefined, "4. Proportion Grid System");
        pProp.alignment = "fill";
        pProp.alignChildren = "left";
        var cbProp = pProp.add("checkbox", undefined, "Enable Module"); cbProp.value = prefs.proportions;
        cbProp.onClick = onControlChange;
        var propStroke = addStrokeRadios(pProp, "Stroke:", prefs.propStroke, onControlChange);
        var propStyle = addStyleRadios(pProp, "Style:", prefs.propStyle, onControlChange);

        // Other Modules
        var pOther = win.add("panel", undefined, "5. Presentation Specs");
        pOther.alignment = "fill";
        pOther.alignChildren = "left";
        var cbBg = pOther.add("checkbox", undefined, "Draw Background"); cbBg.value = prefs.drawBackground;
        var cbColor = pOther.add("checkbox", undefined, "Color DNA Extractor"); cbColor.value = prefs.colors;
        var cbType = pOther.add("checkbox", undefined, "Typography Metadata"); cbType.value = prefs.type;
        cbBg.onClick = onControlChange;
        cbColor.onClick = onControlChange;

        // Typography Fields Panel
        var gTypeInfo = pOther.add("group");
        gTypeInfo.orientation = "column";
        gTypeInfo.alignChildren = "left";
        gTypeInfo.spacing = 5;
        gTypeInfo.margins = [10, 0, 0, 0];

        var gFontName = gTypeInfo.add("group");
        gFontName.add("statictext", undefined, "Font:");
        var etFontName = gFontName.add("edittext", undefined, prefs.fontName);
        etFontName.characters = 20;
        etFontName.onChange = onControlChange;

        var gFontNotes = gTypeInfo.add("group");
        gFontNotes.add("statictext", undefined, "Notes:");
        var etFontNotes = gFontNotes.add("edittext", undefined, prefs.fontNotes);
        etFontNotes.characters = 20;
        etFontNotes.onChange = onControlChange;

        function updateTypeUI() {
            gTypeInfo.enabled = cbType.value;
        }
        cbType.onClick = function() { updateTypeUI(); onControlChange(); };
        updateTypeUI();

        // Buttons
        var gBtn = win.add("group");
        gBtn.alignment = "right";
        
        var cbPreview = gBtn.add("checkbox", undefined, "Preview");
        cbPreview.value = true;
        cbPreview.enabled = true;
        cbPreview.onClick = function() {
            if (cbPreview.value) {
                runPreview();
            } else {
                cleanupPreview();
                app.redraw();
            }
        };

        var btnCancel = gBtn.add("button", undefined, "Cancel", {name: "cancel"});
        var btnOk = gBtn.add("button", undefined, "Generate Sheet", {name: "ok"});

        var dialogOptions = null;
        btnOk.onClick = function() {
            dialogOptions = getDialogOptions();
            win.close(1);
        };

        function getDialogOptions() {
            return {
                docDest: rDocCur.value ? "Current Document" : "New Document",
                extendArtboard: cbExtend.value,
                artboardSize: ddAbSize.selection ? ddAbSize.selection.text : prefs.artboardSize,
                artboardW: etAbW.text,
                artboardH: etAbH.text,
                grid: cbGrid.value, gridStroke: gridStroke.getVal(), gridStyle: gridStyle.getVal(),
                drawNodes: cbNodes.value, drawHandles: cbHandles.value, handleStroke: handStroke.getVal(), handleNode: rHandC.value ? "Circle" : "Square", nodeSize: etNodeSize.text,
                proportions: cbProp.value, propStroke: propStroke.getVal(), propStyle: propStyle.getVal(),
                colors: cbColor.value,
                type: cbType.value,
                fontName: etFontName.text,
                fontNotes: etFontNotes.text,
                drawBackground: cbBg.value
            };
        }

        win.onShow = function() {
            if (cbPreview.value) {
                runPreview();
            }
        };

        var result = win.show();
        // Clean up preview layer before returning options.
        cleanupPreview();
        app.redraw();

        if (result === 1 && dialogOptions) {
            return dialogOptions;
        }
        return null;
    }

    // --- Execution Pipeline ---
    function executeAutomator(doc, selection, options, isPreview) {
        // Ensure active layer is visible, unlocked, and safe before creating any layers
        prepareActiveLayer(doc);

        initColors(doc); // Ensure CONFIG.COLORS matches the target document's space
        var bounds = getSelectionBounds(selection);
        
        // 1. Classify selection to find internal gap
        var classification = classifySelection(selection);
        var detectedGap = null;
        if (classification.icon.length > 0 && classification.text.length > 0) {
            var iconBounds = getSelectionBounds(classification.icon);
            var textBounds = getSelectionBounds(classification.text);
            var isHorizontal = (iconBounds.right < textBounds.left || textBounds.right < iconBounds.left);
            
            if (isHorizontal) {
                var gapL = Math.min(iconBounds.right, textBounds.right);
                var gapR = Math.max(iconBounds.left, textBounds.left);
                detectedGap = gapR - gapL;
            } else {
                var gapB = Math.min(iconBounds.top, textBounds.top);
                var gapT = Math.max(iconBounds.bottom, textBounds.bottom);
                detectedGap = gapT - gapB;
            }
        }

        // Apply dynamic safe-zone unit: use gap if valid, otherwise fallback to height/5
        if (detectedGap !== null && detectedGap > 2) {
            CONFIG.X_UNIT = detectedGap;
        } else {
            CONFIG.X_UNIT = bounds.height > 0 ? bounds.height / 5 : 100;
        }

        CONFIG.NODE_SIZE = parseFloat(options.nodeSize);
        if (isNaN(CONFIG.NODE_SIZE) || CONFIG.NODE_SIZE <= 0) CONFIG.NODE_SIZE = 2.5;

        // Dynamically find suffix based on existing layers to preserve previous generations
        var suffix = "";
        try {
            var testL = doc.layers.getByName(CONFIG.LAYER_NAME);
            var idx = 1;
            while (true) {
                try {
                    doc.layers.getByName(CONFIG.LAYER_NAME + "_" + idx);
                    idx++;
                } catch(ex) {
                    suffix = "_" + idx;
                    break;
                }
            }
        } catch(e) {
            suffix = "";
        }

        var ab = doc.artboards[doc.artboards.getActiveArtboardIndex()];
        var abRect = ab.artboardRect;
        var cx = abRect[0] + (abRect[2] - abRect[0])/2;
        var cy = abRect[1] + (abRect[3] - abRect[1])/2;

        if (options.extendArtboard && !isPreview) {
            var tgtW = 1920, tgtH = 1080;
            if (options.artboardSize === "1920x1080 (16:9)") { tgtW = 1920; tgtH = 1080; }
            else if (options.artboardSize === "1600x1200 (4:3)") { tgtW = 1600; tgtH = 1200; }
            else if (options.artboardSize === "1080x1080 (Square)") { tgtW = 1080; tgtH = 1080; }
            else if (options.artboardSize === "A4 Landscape") { tgtW = 842; tgtH = 595; } // 297x210 mm in points
            else if (options.artboardSize === "Custom") {
                tgtW = parseFloat(options.artboardW); if (isNaN(tgtW) || tgtW <= 0) tgtW = 1920;
                tgtH = parseFloat(options.artboardH); if (isNaN(tgtH) || tgtH <= 0) tgtH = 1080;
            }

            ab.artboardRect = [cx - tgtW/2, cy + tgtH/2, cx + tgtW/2, cy - tgtH/2];
            abRect = ab.artboardRect;
            
            var logoCX = bounds.left + bounds.width/2;
            var logoCY = bounds.top - bounds.height/2;
            var dx = cx - logoCX;
            var dy = cy - logoCY;
            
            var translateItems = [];
            for (var i = 0; i < selection.length; i++) {
                var item = selection[i];
                var isNested = false;
                var p = item.parent;
                while (p && p.typename !== "Document" && p.typename !== "Layer") {
                    for (var j = 0; j < selection.length; j++) {
                        if (selection[j] === p) { isNested = true; break; }
                    }
                    if (isNested) break;
                    p = p.parent;
                }
                if (!isNested) translateItems.push(item);
            }
            for (var i = 0; i < translateItems.length; i++) {
                translateItems[i].translate(dx, dy);
            }
            bounds = getSelectionBounds(selection);
        } else {
            // Keep current bounds and artboard, update cx/cy to match new abRect
            abRect = ab.artboardRect;
            cx = abRect[0] + (abRect[2] - abRect[0])/2;
            cy = abRect[1] + (abRect[3] - abRect[1])/2;
        }
        
        var totalW = abRect[2] - abRect[0];
        var totalH = abRect[1] - abRect[3];

        // Add Off-White Background and Title
        if (options.drawBackground && !isPreview) {
            var bgLayer = getOrCreateLayer(doc, "PRESENTATION_BG" + suffix, selection);
            bgLayer.locked = false;
            
            var bg = bgLayer.pathItems.rectangle(abRect[1], abRect[0], totalW, totalH);
            var bgColor = (doc.documentColorSpace === DocumentColorSpace.CMYK) ? new CMYKColor() : new RGBColor();
            if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                bgColor.cyan = 2; bgColor.magenta = 2; bgColor.yellow = 2; bgColor.black = 0;
            } else {
                bgColor.red = 245; bgColor.green = 245; bgColor.blue = 245;
            }
            bg.fillColor = bgColor; bg.stroked = false;
            
            // Add Top Left Title
            var docTitle = bgLayer.textFrames.add();
            docTitle.contents = "LOGO CONSTRUCTION";
            docTitle.position = [abRect[0] + 50, abRect[1] - 50];
            docTitle.textRange.size = 42;
            docTitle.textRange.characterAttributes.fillColor = CONFIG.COLORS.LABEL;
            try { docTitle.textRange.characterAttributes.textFont = app.textFonts.getByName("Arial-BoldMT"); } catch(e){}

            try { bgLayer.move(doc, ElementPlacement.PLACEATEND); } catch(e){}
            bgLayer.locked = true;
        }

        var targetLayer = getOrCreateLayer(doc, CONFIG.LAYER_NAME + suffix, selection);
        targetLayer.printable = true;

        if (options.grid) drawGeometricConstruction(selection, targetLayer, bounds, options);
        if (options.drawNodes || options.drawHandles) drawHandlesModule(selection, targetLayer, options);
        if (options.proportions) drawProportionsGrid(selection, targetLayer, CONFIG.X_UNIT, options);
        
        var colorLayer = null;
        if (options.colors && !isPreview) {
            colorLayer = extractAndDrawColors(selection, doc, bounds, abRect, options, suffix);
        }
        
        var typeLayer = null;
        if (options.type && !isPreview) {
            typeLayer = handleTypographyMetadata(selection, doc, bounds, abRect, options, suffix);
        }

        // Order the layers explicitly: Top to bottom: CONSTRUCTION_LAYER -> COLOR_DNA -> TYPOGRAPHY_METADATA
        if (!isPreview) {
            try {
                targetLayer.move(doc, ElementPlacement.PLACEATBEGINNING);
            } catch(e){}
            
            if (colorLayer) {
                try { colorLayer.move(targetLayer, ElementPlacement.PLACEAFTER); } catch(e){}
            }
            
            if (typeLayer) {
                var refLayer = colorLayer || targetLayer;
                try { typeLayer.move(refLayer, ElementPlacement.PLACEAFTER); } catch(e){}
            }
        }

        return targetLayer.name;
    }

    // --- Module: Geometric Construction ---
    function getLeafItems(items, leaves) {
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (item.hidden || item.guides) continue;
            if (item.typename === "GroupItem") {
                getLeafItems(item.pageItems, leaves);
            } else if (item.typename === "CompoundPathItem") {
                if (item.pathItems.length > 0) {
                    var firstPath = item.pathItems[0];
                    if (firstPath.clipping) continue;
                    if (!firstPath.filled && !firstPath.stroked) continue;
                }
                leaves.push(item);
            } else if (item.typename === "PathItem") {
                if (item.clipping) continue;
                if (!item.filled && !item.stroked) continue; // Skip unpainted boundary/spacer boxes!
                leaves.push(item);
            } else if (item.typename === "TextFrame") {
                leaves.push(item);
            }
        }
    }

    function mergeIntervals(intervals, tolerance) {
        if (intervals.length === 0) return [];
        if (tolerance === undefined) tolerance = 3;
        // Sort by min
        intervals.sort(function(a, b) { return a.min - b.min; });
        
        var merged = [ { min: intervals[0].min, max: intervals[0].max } ];
        for (var i = 1; i < intervals.length; i++) {
            var last = merged[merged.length - 1];
            var curr = intervals[i];
            if (curr.min <= last.max + tolerance) {
                last.max = Math.max(last.max, curr.max);
            } else {
                merged.push({ min: curr.min, max: curr.max });
            }
        }
        return merged;
    }

    function findLargestGap(merged) {
        if (merged.length < 2) return null;
        
        var maxGapWidth = -1;
        var splitCoord = null;
        
        for (var i = 0; i < merged.length - 1; i++) {
            var gapWidth = merged[i+1].min - merged[i].max;
            if (gapWidth > maxGapWidth) {
                maxGapWidth = gapWidth;
                splitCoord = (merged[i].max + merged[i+1].min) / 2;
            }
        }
        
        return { width: maxGapWidth, coord: splitCoord };
    }

    function classifySelection(selection) {
        var iconItems = [];
        var textItems = [];

        // 1. Get all leaf items recursively (skipping unpainted spacer paths)
        var leaves = [];
        getLeafItems(selection, leaves);

        if (leaves.length <= 1) {
            return { icon: leaves, text: [] };
        }

        // 2. Try X-axis gap detection (left-right layout) - merge letters with 12pt tolerance
        var xIntervals = [];
        for (var i = 0; i < leaves.length; i++) {
            var b = getSelectionBounds([leaves[i]]);
            xIntervals.push({ min: b.left, max: b.right });
        }
        var mergedX = mergeIntervals(xIntervals, 12);
        var xGap = findLargestGap(mergedX);

        // 3. Try Y-axis gap detection (top-bottom layout) - merge letters/lines with 12pt tolerance
        var yIntervals = [];
        for (var i = 0; i < leaves.length; i++) {
            var b = getSelectionBounds([leaves[i]]);
            yIntervals.push({ min: b.bottom, max: b.top });
        }
        var mergedY = mergeIntervals(yIntervals, 12);
        var yGap = findLargestGap(mergedY);

        // 4. Decide layout direction by comparing gap widths
        var useX = false;
        var useY = false;

        if (xGap && xGap.width > 4 && yGap && yGap.width > 4) {
            if (xGap.width >= yGap.width) {
                useX = true;
            } else {
                useY = true;
            }
        } else if (xGap && xGap.width > 4) {
            useX = true;
        } else if (yGap && yGap.width > 4) {
            useY = true;
        }

        if (useX) {
            var splitX = xGap.coord;
            for (var i = 0; i < leaves.length; i++) {
                var b = getSelectionBounds([leaves[i]]);
                var cx = (b.left + b.right) / 2;
                if (cx < splitX) {
                    iconItems.push(leaves[i]);
                } else {
                    textItems.push(leaves[i]);
                }
            }
            return { icon: iconItems, text: textItems };
        }

        if (useY) {
            var splitY = yGap.coord;
            for (var i = 0; i < leaves.length; i++) {
                var b = getSelectionBounds([leaves[i]]);
                var cy = (b.bottom + b.top) / 2;
                if (cy > splitY) { // top part is icon
                    iconItems.push(leaves[i]);
                } else { // bottom part is text
                    textItems.push(leaves[i]);
                }
            }
            return { icon: iconItems, text: textItems };
        }

        // 5. Fallback: If no clean visual gap is found, try aspect ratio if we have exactly 2 top-level items in selection
        if (selection.length === 2) {
            var b0 = getSelectionBounds([selection[0]]);
            var b1 = getSelectionBounds([selection[1]]);
            
            var ar0 = b0.width / b0.height;
            var ar1 = b1.width / b1.height;
            
            var score0 = ar0;
            var score1 = ar1;
            
            if (b0.left > b1.left) score0 += 2;
            if (b1.left > b0.left) score1 += 2;
            if (b0.top < b1.top) score0 += 1;
            if (b1.top < b0.top) score1 += 1;

            var iconLeaves = [];
            var textLeaves = [];
            if (score0 > score1) {
                getLeafItems([selection[1]], iconLeaves);
                getLeafItems([selection[0]], textLeaves);
            } else {
                getLeafItems([selection[0]], iconLeaves);
                getLeafItems([selection[1]], textLeaves);
            }
            return { icon: iconLeaves, text: textLeaves };
        }

        // 6. Absolute fallback: Treat all leaves as icon
        return { icon: leaves, text: [] };
    }

    function drawGeometricConstruction(selection, layer, bounds, options) {
        var mainGroup = layer.groupItems.add();
        mainGroup.name = "GEOMETRIC_CONSTRUCTION";

        var classification = classifySelection(selection);
        
        if (classification.icon.length > 0 && classification.text.length > 0) {
            // Draw Icon Construction - Use clean 12pt floor to prevent detail clutter
            var iconGroup = mainGroup.groupItems.add();
            iconGroup.name = "ICON_CONSTRUCTION";
            var iconBounds = getSelectionBounds(classification.icon);
            drawGroupGeometric(classification.icon, iconGroup, iconBounds, options, 12);

            // Draw Text Construction - Use fine 4pt floor to capture all letter stems
            var textGroup = mainGroup.groupItems.add();
            textGroup.name = "TEXT_CONSTRUCTION";
            var textBounds = getSelectionBounds(classification.text);
            drawGroupGeometric(classification.text, textGroup, textBounds, options, 4);
        } else {
            // Draw single construction - Use default 8pt floor
            drawGroupGeometric(selection, mainGroup, bounds, options, 8);
        }
    }

    function drawGroupGeometric(items, parentGroup, bounds, options, minLineLenFloor) {
        var groups = {
            curves: parentGroup.groupItems.add(),
            lines: parentGroup.groupItems.add()
        };
        groups.curves.name = "CURVE_CIRCLES";
        groups.lines.name = "STRAIGHT_LINES";

        var sw = parseFloat(options.gridStroke);
        if (isNaN(sw) || sw <= 0) sw = 0.25;
        var isDashed = options.gridStyle === "Dashed";
        var candidateCircles = [];

        var maxR = Math.max(bounds.width, bounds.height) * 1.5;
        var minR = Math.max(0.5, Math.min(bounds.width, bounds.height) * 0.005);
        var minLineLen = Math.max(minLineLenFloor, Math.min(bounds.width, bounds.height) * 0.02);

        function processItems(itemsList) {
            var globalCurveSegs = [];
            var globalStraightSegs = [];

            function traverse(itemList) {
                for (var i = 0; i < itemList.length; i++) {
                    var item = itemList[i];
                    if (item.hidden || item.guides) continue; // Skip hidden and guide items
                    if (item.typename === "PathItem") {
                        if (item.clipping) continue; // Skip clipping masks
                        var pts = item.pathPoints;
                        
                        for (var j = 0; j < pts.length; j++) {
                            var pt = pts[j];
                            if (!item.closed && j === pts.length - 1) break;
                            var nextPt = pts[(j + 1) % pts.length];
                            
                            var isStraight = (Math.abs(pt.anchor[0]-pt.rightDirection[0])<0.1 && 
                                              Math.abs(pt.anchor[1]-pt.rightDirection[1])<0.1 && 
                                              Math.abs(nextPt.anchor[0]-nextPt.leftDirection[0])<0.1 && 
                                              Math.abs(nextPt.anchor[1]-nextPt.leftDirection[1])<0.1);
                            
                            if (isStraight) {
                                var dx = nextPt.anchor[0] - pt.anchor[0];
                                var dy = nextPt.anchor[1] - pt.anchor[1];
                                var len = Math.sqrt(dx*dx + dy*dy);
                                globalStraightSegs.push({
                                    p1: pt.anchor,
                                    p2: nextPt.anchor,
                                    len: len,
                                    item: item,
                                    j: j,
                                    ptsLength: pts.length
                                });
                            } else {
                                var dx = nextPt.anchor[0] - pt.anchor[0];
                                var dy = nextPt.anchor[1] - pt.anchor[1];
                                globalCurveSegs.push({
                                    P0: pt.anchor,
                                    P1: pt.rightDirection,
                                    P2: nextPt.leftDirection,
                                    P3: nextPt.anchor,
                                    len: Math.sqrt(dx*dx + dy*dy)
                                });
                            }
                        }
                    } else if (item.typename === "GroupItem") {
                        traverse(item.pageItems);
                    } else if (item.typename === "CompoundPathItem") {
                        traverse(item.pathItems);
                    }
                }
            }
            traverse(itemsList);

            // Collinear Merging Engine
            var collinearGroups = [];
            for (var s = 0; s < globalStraightSegs.length; s++) {
                var seg = globalStraightSegs[s];
                if (seg.len > minLineLen) {
                    var dx = seg.p2[0] - seg.p1[0];
                    var dy = seg.p2[1] - seg.p1[1];
                    var len = Math.sqrt(dx*dx + dy*dy);
                    var ux = dx / len;
                    var uy = dy / len;
                    var nx = -uy;
                    var ny = ux;
                    
                    if (nx < 0 || (Math.abs(nx) < 0.001 && ny < 0)) {
                        nx = -nx;
                        ny = -ny;
                    }
                    
                    var C = -(nx * seg.p1[0] + ny * seg.p1[1]);
                    var proj1 = seg.p1[0] * ux + seg.p1[1] * uy;
                    var proj2 = seg.p2[0] * ux + seg.p2[1] * uy;
                    var pMin = Math.min(proj1, proj2);
                    var pMax = Math.max(proj1, proj2);
                    
                    var merged = false;
                    for (var g = 0; g < collinearGroups.length; g++) {
                        var cg = collinearGroups[g];
                        var dot = nx * cg.nx + ny * cg.ny;
                        if (Math.abs(dot) > 0.999 && Math.abs(C - cg.C) < 1.5) {
                            cg.pMin = Math.min(cg.pMin, pMin);
                            cg.pMax = Math.max(cg.pMax, pMax);
                            cg.segs.push(seg);
                            merged = true;
                            break;
                        }
                    }
                    
                    if (!merged) {
                        collinearGroups.push({
                            nx: nx, ny: ny, C: C,
                            ux: ux, uy: uy,
                            pMin: pMin, pMax: pMax,
                            segs: [seg]
                        });
                    }
                }
            }

            // Subgroups for horizontal, vertical, and diagonal lines
            var subGroups = {
                vertical: groups.lines.groupItems.add(),
                horizontal: groups.lines.groupItems.add(),
                diagonal: groups.lines.groupItems.add()
            };
            subGroups.vertical.name = "VERTICAL_LINES";
            subGroups.horizontal.name = "HORIZONTAL_LINES";
            subGroups.diagonal.name = "DIAGONAL_LINES";

            // Draw Merged Collinear Guidelines
            for (var g = 0; g < collinearGroups.length; g++) {
                var cg = collinearGroups[g];
                var refP = cg.segs[0].p1;
                
                var extVal = (CONFIG.X_UNIT && CONFIG.X_UNIT > 0) ? CONFIG.X_UNIT * 0.5 : 25;
                var extStart = extVal;
                var extEnd = extVal;

                var tValues = [];
                var L = bounds.left, R = bounds.right, T = bounds.top, B = bounds.bottom;

                if (Math.abs(cg.ux) > 0.0001) {
                    var tL = (L - refP[0]) / cg.ux;
                    var yL = refP[1] + tL * cg.uy;
                    if (yL <= T + 0.1 && yL >= B - 0.1) tValues.push(tL);

                    var tR = (R - refP[0]) / cg.ux;
                    var yR = refP[1] + tR * cg.uy;
                    if (yR <= T + 0.1 && yR >= B - 0.1) tValues.push(tR);
                }
                if (Math.abs(cg.uy) > 0.0001) {
                    var tT = (T - refP[1]) / cg.uy;
                    var xT = refP[0] + tT * cg.ux;
                    if (xT >= L - 0.1 && xT <= R + 0.1) tValues.push(tT);

                    var tB = (B - refP[1]) / cg.uy;
                    var xB = refP[0] + tB * cg.ux;
                    if (xB >= L - 0.1 && xB <= R + 0.1) tValues.push(tB);
                }

                var uniqueT = [];
                for (var i = 0; i < tValues.length; i++) {
                    var val = tValues[i];
                    var isDup = false;
                    for (var j = 0; j < uniqueT.length; j++) {
                        if (Math.abs(uniqueT[j] - val) < 0.001) { isDup = true; break; }
                    }
                    if (!isDup) uniqueT.push(val);
                }

                var m1, m2;
                if (uniqueT.length >= 2) {
                    uniqueT.sort(function(a, b) { return a - b; });
                    var tMin = uniqueT[0];
                    var tMax = uniqueT[uniqueT.length - 1];
                    m1 = [refP[0] + tMin * cg.ux, refP[1] + tMin * cg.uy];
                    m2 = [refP[0] + tMax * cg.ux, refP[1] + tMax * cg.uy];
                } else {
                    var refProj = refP[0] * cg.ux + refP[1] * cg.uy;
                    m1 = [refP[0] + (cg.pMin - refProj) * cg.ux, refP[1] + (cg.pMin - refProj) * cg.uy];
                    m2 = [refP[0] + (cg.pMax - refProj) * cg.ux, refP[1] + (cg.pMax - refProj) * cg.uy];
                }

                var extP1 = [m1[0] - cg.ux * extStart, m1[1] - cg.uy * extStart];
                var extP2 = [m2[0] + cg.ux * extEnd, m2[1] + cg.uy * extEnd];
                
                var line;
                if (Math.abs(cg.ux) < 0.01) {
                    line = subGroups.vertical.pathItems.add();
                } else if (Math.abs(cg.uy) < 0.01) {
                    line = subGroups.horizontal.pathItems.add();
                } else {
                    line = subGroups.diagonal.pathItems.add();
                }
                
                line.setEntirePath([extP1, extP2]);
                line.stroked = true;
                line.strokeWidth = sw;
                line.strokeColor = CONFIG.COLORS.CYAN;
                line.filled = false;
                if (isDashed) line.strokeDashes = [3, 3];
            }

            // Remove empty sub-groups
            if (subGroups.vertical.pageItems.length === 0) subGroups.vertical.remove();
            if (subGroups.horizontal.pageItems.length === 0) subGroups.horizontal.remove();
            if (subGroups.diagonal.pageItems.length === 0) subGroups.diagonal.remove();

            // --- THE "LARGE SEGMENT PRIORITY" ENGINE ---
            globalCurveSegs.sort(function(a, b) {
                return b.len - a.len;
            });

            for (var i = 0; i < globalCurveSegs.length; i++) {
                var seg = globalCurveSegs[i];
                var belongsToExisting = false;
                for (var c = 0; c < candidateCircles.length; c++) {
                    var circle = candidateCircles[c];
                    var tol = Math.max(1.5, circle.R * 0.05);
                    var minD = Math.max(0, circle.R - tol);
                    var maxD = circle.R + tol;
                    var minDSq = minD * minD;
                    var maxDSq = maxD * maxD;
                    
                    var dx0 = seg.P0[0] - circle.Cx;
                    var dy0 = seg.P0[1] - circle.Cy;
                    var distSq0 = dx0*dx0 + dy0*dy0;
                    if (distSq0 >= minDSq && distSq0 <= maxDSq) {
                        var dx3 = seg.P3[0] - circle.Cx;
                        var dy3 = seg.P3[1] - circle.Cy;
                        var distSq3 = dx3*dx3 + dy3*dy3;
                        if (distSq3 >= minDSq && distSq3 <= maxDSq) {
                            var midX = 0.125 * seg.P0[0] + 0.375 * seg.P1[0] + 0.375 * seg.P2[0] + 0.125 * seg.P3[0];
                            var midY = 0.125 * seg.P0[1] + 0.375 * seg.P1[1] + 0.375 * seg.P2[1] + 0.125 * seg.P3[1];
                            var dxM = midX - circle.Cx;
                            var dyM = midY - circle.Cy;
                            var distSqM = dxM*dxM + dyM*dyM;
                            if (distSqM >= minDSq && distSqM <= maxDSq) {
                                belongsToExisting = true;
                                break;
                            }
                        }
                    }
                }
                if (!belongsToExisting) {
                    extractCurveCircle(seg.P0, seg.P1, seg.P2, seg.P3, minR, maxR, candidateCircles);
                }
            }
        }
        processItems(items);

        // Draw aggregated circles
        for (var k = 0; k < candidateCircles.length; k++) {
            var c = candidateCircles[k];
            var circle = groups.curves.pathItems.ellipse(c.Cy + c.R, c.Cx - c.R, c.R * 2, c.R * 2);
            circle.stroked = true;
            circle.strokeWidth = sw;
            circle.strokeColor = CONFIG.COLORS.CYAN;
            circle.filled = false;
            if (isDashed) circle.strokeDashes = [3, 3];
        }

        // Clean up empty main curve/line groups if they contain no elements
        if (groups.curves.pageItems.length === 0) groups.curves.remove();
        if (groups.lines.pageItems.length === 0) groups.lines.remove();
    }

    function lineIntersection(p1, p2, p3, p4) {
        var x1 = p1[0], y1 = p1[1];
        var x2 = p2[0], y2 = p2[1];
        var x3 = p3[0], y3 = p3[1];
        var x4 = p4[0], y4 = p4[1];

        var denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(denom) < 0.001) return null;

        var t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
        var u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;

        var px = x1 + t * (x2 - x1);
        var py = y1 + t * (y2 - y1);
        
        return { pt: [px, py], t: t, u: u };
    }

    function extractCurveCircle(P0, P1, P2, P3, minR, maxR, candidateCircles) {
        var midX = 0.125 * P0[0] + 0.375 * P1[0] + 0.375 * P2[0] + 0.125 * P3[0];
        var midY = 0.125 * P0[1] + 0.375 * P1[1] + 0.375 * P2[1] + 0.125 * P3[1];

        var x1 = P0[0], y1 = P0[1];
        var x2 = midX, y2 = midY;
        var x3 = P3[0], y3 = P3[1];

        var mx1 = (x1 + x2) / 2, my1 = (y1 + y2) / 2;
        var mx2 = (x2 + x3) / 2, my2 = (y2 + y3) / 2;

        var dx1 = x2 - x1, dy1 = y2 - y1;
        var dx2 = x3 - x2, dy2 = y3 - y2;

        if ((Math.abs(dx1) < 0.1 && Math.abs(dy1) < 0.1) || (Math.abs(dx2) < 0.1 && Math.abs(dy2) < 0.1)) return;

        var nx1 = -dy1, ny1 = dx1;
        var nx2 = -dy2, ny2 = dx2;

        var I = lineIntersection(
            [mx1, my1], [mx1 + nx1, my1 + ny1],
            [mx2, my2], [mx2 + nx2, my2 + ny2]
        );

        if (!I) return;

        var Cx = I.pt[0];
        var Cy = I.pt[1];
        var R = Math.sqrt((x1 - Cx)*(x1 - Cx) + (y1 - Cy)*(y1 - Cy));

        if (R > maxR || R < minR) return;

        // 1. Arc-Length / Chord Filter: Prevent giant circles on very short/flat segments
        var chordDx = P3[0] - P0[0];
        var chordDy = P3[1] - P0[1];
        var chordLen = Math.sqrt(chordDx*chordDx + chordDy*chordDy);
        if (R > chordLen * 2.0) return; // Skip if the circle radius is more than twice the segment chord length

        // 2. Circularity Validation: Check radial deviation at t = 0.25 and t = 0.75
        var t25X = 0.421875 * P0[0] + 0.421875 * P1[0] + 0.140625 * P2[0] + 0.015625 * P3[0];
        var t25Y = 0.421875 * P0[1] + 0.421875 * P1[1] + 0.140625 * P2[1] + 0.015625 * P3[1];
        
        var t75X = 0.015625 * P0[0] + 0.140625 * P1[0] + 0.421875 * P2[0] + 0.421875 * P3[0];
        var t75Y = 0.015625 * P0[1] + 0.140625 * P1[1] + 0.421875 * P2[1] + 0.421875 * P3[1];

        var d25 = Math.sqrt((t25X - Cx)*(t25X - Cx) + (t25Y - Cy)*(t25Y - Cy));
        var d75 = Math.sqrt((t75X - Cx)*(t75X - Cx) + (t75Y - Cy)*(t75Y - Cy));

        var maxDev = Math.max(0.5, R * 0.015); // 1.5% of radius or 0.5 points
        if (Math.abs(d25 - R) > maxDev || Math.abs(d75 - R) > maxDev) return;

        addCandidateCircle(Cx, Cy, R, candidateCircles);
    }

    function addCandidateCircle(Cx, Cy, R, candidateCircles) {
        var isDuplicate = false;
        var rDiffMax = Math.max(2, R * 0.03);
        for (var i = 0; i < candidateCircles.length; i++) {
            var dc = candidateCircles[i];
            var rDiff = Math.abs(dc.R - R);
            if (rDiff < rDiffMax) {
                var dx = dc.Cx - Cx;
                var dy = dc.Cy - Cy;
                var distSq = dx*dx + dy*dy;
                var maxDist = Math.max(3, R * 0.04);
                if (distSq < maxDist * maxDist) {
                    dc.sumCx += Cx;
                    dc.sumCy += Cy;
                    dc.sumR  += R;
                    dc.count++;
                    dc.Cx = dc.sumCx / dc.count;
                    dc.Cy = dc.sumCy / dc.count;
                    dc.R  = dc.sumR  / dc.count;
                    isDuplicate = true;
                    break;
                }
            }
        }
        if (!isDuplicate) {
            candidateCircles.push({Cx: Cx, Cy: Cy, R: R, count: 1, sumCx: Cx, sumCy: Cy, sumR: R});
        }
    }

    // (Duplicate getSequenceAnchorCircle removed — canonical version is above at line 528)

    // --- Module: Handles & Points ---
    function drawHandlesModule(selection, layer, options) {
        var mainGroup = layer.groupItems.add();
        mainGroup.name = "BEZIER_SYSTEM";

        var sw = parseFloat(options.handleStroke);
        if (isNaN(sw) || sw <= 0) sw = 0.25;

        var classification = classifySelection(selection);
        
        if (classification.icon.length > 0 && classification.text.length > 0) {
            // Draw Icon Bezier System
            var iconGroup = mainGroup.groupItems.add();
            iconGroup.name = "ICON_BEZIER_SYSTEM";
            var iconNodeGroup = iconGroup.groupItems.add();
            iconNodeGroup.name = "ANCHOR_NODES";
            var iconHandleGroup = iconGroup.groupItems.add();
            iconHandleGroup.name = "DIRECTION_HANDLES";
            processH(classification.icon, iconNodeGroup, iconHandleGroup);
            
            if (iconNodeGroup.pageItems.length === 0) iconNodeGroup.remove();
            if (iconHandleGroup.pageItems.length === 0) iconHandleGroup.remove();
            if (iconGroup.pageItems.length === 0) iconGroup.remove();

            // Draw Text Bezier System
            var textGroup = mainGroup.groupItems.add();
            textGroup.name = "TEXT_BEZIER_SYSTEM";
            var textNodeGroup = textGroup.groupItems.add();
            textNodeGroup.name = "ANCHOR_NODES";
            var textHandleGroup = textGroup.groupItems.add();
            textHandleGroup.name = "DIRECTION_HANDLES";
            processH(classification.text, textNodeGroup, textHandleGroup);
            
            if (textNodeGroup.pageItems.length === 0) textNodeGroup.remove();
            if (textHandleGroup.pageItems.length === 0) textHandleGroup.remove();
            if (textGroup.pageItems.length === 0) textGroup.remove();
        } else {
            // Draw single Bezier System
            var nodeGroup = mainGroup.groupItems.add();
            nodeGroup.name = "ANCHOR_NODES";
            var handleGroup = mainGroup.groupItems.add();
            handleGroup.name = "DIRECTION_HANDLES";
            processH(selection, nodeGroup, handleGroup);
            
            if (nodeGroup.pageItems.length === 0) nodeGroup.remove();
            if (handleGroup.pageItems.length === 0) handleGroup.remove();
        }

        if (mainGroup.pageItems.length === 0) mainGroup.remove();

        function processH(items, nodeG, handleG) {
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (item.hidden || item.guides) continue; // Skip hidden and guide items
                if (item.typename === "PathItem") {
                    if (item.clipping) continue; // Skip clipping masks
                    for (var j=0; j<item.pathPoints.length; j++) {
                        drawHandlePoint(item.pathPoints[j], nodeG, handleG, sw, options.handleNode, options.drawNodes, options.drawHandles);
                    }
                } else if (item.typename === "GroupItem") {
                    processH(item.pageItems, nodeG, handleG);
                } else if (item.typename === "CompoundPathItem") {
                    processH(item.pathItems, nodeG, handleG);
                }
            }
        }
    }

    function drawHandlePoint(pt, nodeGroup, handleGroup, sw, shape, drawNodes, drawHandles) {
        var P = pt.anchor;
        var ns = CONFIG.NODE_SIZE;
        
        // Anchor Node
        if (drawNodes) {
            var node = shape === "Square" 
                ? nodeGroup.pathItems.rectangle(P[1]+ns/2, P[0]-ns/2, ns, ns)
                : nodeGroup.pathItems.ellipse(P[1]+ns/2, P[0]-ns/2, ns, ns);
            node.filled = true; node.fillColor = CONFIG.COLORS.MAGENTA; node.stroked = false;
        }

        // Handles
        if (drawHandles) {
            function dh(H) {
                if (Math.abs(H[0]-P[0])>0.1 || Math.abs(H[1]-P[1])>0.1) {
                    var line = handleGroup.pathItems.add();
                    line.setEntirePath([P, H]);
                    line.strokeColor = CONFIG.COLORS.MAGENTA;
                    line.strokeWidth = sw;
                    line.filled = false;
                    
                    var hs = ns * 0.7; // Handle points slightly smaller
                    var hNode = shape === "Square"
                        ? handleGroup.pathItems.rectangle(H[1]+hs/2, H[0]-hs/2, hs, hs)
                        : handleGroup.pathItems.ellipse(H[1]+hs/2, H[0]-hs/2, hs, hs);
                    hNode.filled = true; hNode.fillColor = CONFIG.COLORS.MAGENTA; hNode.stroked = false;

                    if (shape === "Square") {
                        var angle = Math.atan2(H[1] - P[1], H[0] - P[0]) * (180 / Math.PI);
                        hNode.rotate(angle);
                    }
                }
            }
            dh(pt.leftDirection);
            dh(pt.rightDirection);
        }
    }

    // --- Module: Proportion Anatomy Grid ---
    function drawProportionsGrid(selection, layer, x, options) {
        var bounds = getSelectionBounds(selection);
        var group = layer.groupItems.add();
        group.name = "CLEAR_SPACE_GUIDELINE";
        var sw = parseFloat(options.propStroke);
        if (isNaN(sw) || sw <= 0) sw = 0.25;
        var isDashed = options.propStyle === "Dashed";

        function addLine(p1, p2) {
            var l = group.pathItems.add();
            l.setEntirePath([p1, p2]);
            l.strokeColor = CONFIG.COLORS.CYAN;
            l.strokeWidth = sw;
            
            if (isDashed) {
                var dx = p2[0] - p1[0];
                var dy = p2[1] - p1[1];
                var len = Math.sqrt(dx*dx + dy*dy);
                var targetDash = 4;
                var n = Math.round((len + targetDash) / (targetDash * 2));
                if (n < 1) n = 1;
                var d = len / (2 * n - 1);
                l.strokeDashes = [d, d];
            } else {
                l.strokeDashes = [];
            }
            l.filled = false;
        }

        function addDimensionLabel(p1, p2, labelText) {
            var l = group.pathItems.add();
            l.setEntirePath([p1, p2]);
            l.strokeColor = CONFIG.COLORS.CYAN;
            l.strokeWidth = sw;
            l.strokeDashes = [];
            l.filled = false;

            var dx = p2[0] - p1[0];
            var dy = p2[1] - p1[1];
            var len = Math.sqrt(dx*dx + dy*dy);
            if (len > 0.001) {
                var ux = dx / len;
                var uy = dy / len;
                var px = -uy;
                var py = ux;
                
                var t1 = group.pathItems.add();
                t1.setEntirePath([
                    [p1[0] - px * 3, p1[1] - py * 3],
                    [p1[0] + px * 3, p1[1] + py * 3]
                ]);
                t1.strokeColor = CONFIG.COLORS.CYAN;
                t1.strokeWidth = sw;
                t1.strokeDashes = [];
                t1.filled = false;

                var t2 = group.pathItems.add();
                t2.setEntirePath([
                    [p2[0] - px * 3, p2[1] - py * 3],
                    [p2[0] + px * 3, p2[1] + py * 3]
                ]);
                t2.strokeColor = CONFIG.COLORS.CYAN;
                t2.strokeWidth = sw;
                t2.strokeDashes = [];
                t2.filled = false;
            }

            var fontSize = Math.max(8, Math.min(12, x * 0.4));
            var tf = group.textFrames.add();
            tf.contents = labelText;
            tf.textRange.size = fontSize;
            try { tf.textRange.characterAttributes.textFont = app.textFonts.getByName("ArialMT"); } catch(e) {
                try { tf.textRange.characterAttributes.textFont = app.textFonts[0]; } catch(e2) {}
            }
            tf.textRange.characterAttributes.fillColor = CONFIG.COLORS.LABEL;
            
            var midX = (p1[0] + p2[0]) / 2;
            var midY = (p1[1] + p2[1]) / 2;
            try {
                if (Math.abs(dy) < 0.1) {
                    tf.textRange.paragraphAttributes.justification = Justification.CENTER;
                } else {
                    tf.textRange.paragraphAttributes.justification = Justification.RIGHT;
                }
            } catch(e) {
                try {
                    if (Math.abs(dy) < 0.1) {
                        tf.paragraphs[0].justification = Justification.CENTER;
                    } else {
                        tf.paragraphs[0].justification = Justification.RIGHT;
                    }
                } catch(e2) {}
            }
            if (Math.abs(dy) < 0.1) {
                tf.position = [midX, midY + fontSize + 3];
            } else {
                tf.position = [midX - 6, midY + fontSize / 2];
            }
        }

        var t = bounds.top, b = bounds.bottom, left = bounds.left, r = bounds.right;
        
        // Inner Box (4 separate lines for perfect corner dashing)
        addLine([left, t], [r, t]); // Top
        addLine([r, t], [r, b]); // Right
        addLine([r, b], [left, b]); // Bottom
        addLine([left, b], [left, t]); // Left

        // Outer Box
        var ot = t + x, ob = b - x, ol = left - x, or = r + x;
        addLine([ol, ot], [or, ot]); // Top
        addLine([or, ot], [or, ob]); // Right
        addLine([or, ob], [ol, ob]); // Bottom
        addLine([ol, ob], [ol, ot]); // Left

        // Corner Crosses (X marks)
        // Top Left
        addLine([left, t], [left, t+x]); addLine([left, t], [left-x, t]);
        addLine([left-x, t+x], [left, t]); addLine([left-x, t], [left, t+x]); 
        
        // Top Right
        addLine([r, t], [r, t+x]); addLine([r, t], [r+x, t]);
        addLine([r, t+x], [r+x, t]); addLine([r, t], [r+x, t+x]); 

        // Bottom Left
        addLine([left, b], [left, b-x]); addLine([left, b], [left-x, b]);
        addLine([left-x, b], [left, b-x]); addLine([left-x, b-x], [left, b]); 

        // Bottom Right
        addLine([r, b], [r, b-x]); addLine([r, b], [r+x, b]);
        addLine([r, b], [r+x, b-x]); addLine([r+x, b], [r, b-x]); 
        // Gap Lines for classified Icon and Text layout
        var classification = classifySelection(selection);
        if (classification.icon.length > 0 && classification.text.length > 0) {
            var iconBounds = getSelectionBounds(classification.icon);
            var textBounds = getSelectionBounds(classification.text);
            
            var isHorizontal = (iconBounds.right < textBounds.left || textBounds.right < iconBounds.left);
            
            if (isHorizontal) {
                var gapL = Math.min(iconBounds.right, textBounds.right);
                var gapR = Math.max(iconBounds.left, textBounds.left);
                if (gapR - gapL > 2) {
                    addLine([gapL, ot], [gapL, ob]);
                    addLine([gapR, ot], [gapR, ob]);
                    
                    // Add diagonal crosses (X marks) in the top and bottom separator margin boxes
                    addLine([gapL, ot], [gapR, t]);
                    addLine([gapL, t], [gapR, ot]);
                    
                    addLine([gapL, b], [gapR, ob]);
                    addLine([gapL, ob], [gapR, b]);
                }
            } else {
                var gapB = Math.min(iconBounds.top, textBounds.top);
                var gapT = Math.max(iconBounds.bottom, textBounds.bottom);
                if (gapT - gapB > 2) {
                    addLine([ol, gapB], [or, gapB]);
                    addLine([ol, gapT], [or, gapT]);
                    
                    // Add diagonal crosses (X marks) in the left and right separator margin boxes
                    addLine([ol, gapT], [left, gapB]);
                    addLine([ol, gapB], [left, gapT]);
                    
                    addLine([r, gapT], [or, gapB]);
                    addLine([r, gapB], [or, gapT]);
                }
            }
        }

        var midY = (t + b) / 2;
        addDimensionLabel([left - x, midY], [left, midY], "X");

        group.locked = true;
    }

    // --- Module: Color DNA ---
    function makeWhiteColor(doc) {
        if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
            var c = new CMYKColor();
            c.cyan = 0; c.magenta = 0; c.yellow = 0; c.black = 0;
            return c;
        } else {
            var c = new RGBColor();
            c.red = 255; c.green = 255; c.blue = 255;
            return c;
        }
    }

    function extractAndDrawColors(selection, doc, bounds, abRect, options, suffix) {
        var layer = null;
        try {
            var colors = [];
            findColors(selection, colors);
            var uniqueColors = removeDuplicateColors(colors);
            
            if (uniqueColors.length === 0) return null;
            
            layer = getOrCreateLayer(doc, "COLOR_DNA" + suffix, selection);
            var group = layer.groupItems.add();
            group.name = "COLOR_PALETTE";

            var totalW = abRect[2] - abRect[0];
            var totalH = abRect[1] - abRect[3];

            // Calculate max width for the color cards
            var maxW = totalW - 100;
            if (options.type) {
                // If typography module is enabled, it takes up the bottom right
                var boxW = 350;
                maxW = totalW - 100 - boxW - 50; // leave 50pt gap between modules
            }

            var cardWidth = 200;
            var cols = Math.floor(maxW / cardWidth);
            if (cols < 1) cols = 1;
            if (cols > uniqueColors.length) cols = uniqueColors.length;
            
            var rows = Math.ceil(uniqueColors.length / cols);
            var rowHeight = 80;
            var bgHeight = rows * rowHeight + 20;
            var bgWidth = cols * cardWidth + 20;
            
            var startX = abRect[0] + 50;
            var startY = abRect[3] + 50 + (rows - 1) * rowHeight + 60; // top-left of the first card row
            if (options.type && totalW < 720) {
                // Stack Color DNA vertically above the typography card (which has top Y = abRect[3] + 170)
                startY = abRect[3] + 270 + (rows - 1) * rowHeight;
            }
            
            var bgBox = group.pathItems.rectangle(startY + 20, startX - 20, bgWidth, bgHeight);
            bgBox.filled = true;
            bgBox.fillColor = makeWhiteColor(doc);
            bgBox.stroked = true; bgBox.strokeWidth = 1; bgBox.strokeColor = CONFIG.COLORS.CYAN;

            for (var i = 0; i < uniqueColors.length; i++) {
                var r = Math.floor(i / cols);
                var c = i % cols;
                var cardX = startX + c * cardWidth;
                var cardY = startY - r * rowHeight;
                drawColorCard(group, doc, uniqueColors[i], cardX, cardY);
            }
        } catch(e) {
            alert("Color DNA module error: " + e.message);
        }
        return layer;
    }

    function findColors(items, colors) {
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (item.hidden || item.guides) continue; // Skip hidden and guide items
            if (item.typename === "PathItem") {
                if (item.clipping) continue; // Skip clipping masks
                if (item.filled) addColorOrGradientStops(item.fillColor, colors);
                if (item.stroked) addColorOrGradientStops(item.strokeColor, colors);
            } else if (item.typename === "GroupItem") {
                findColors(item.pageItems, colors);
            } else if (item.typename === "CompoundPathItem") {
                if (item.pathItems.length > 0) {
                    if (item.pathItems[0].clipping) continue; // Skip clipping masks
                    if (item.pathItems[0].filled) {
                        addColorOrGradientStops(item.pathItems[0].fillColor, colors);
                    }
                    if (item.pathItems[0].stroked) {
                        addColorOrGradientStops(item.pathItems[0].strokeColor, colors);
                    }
                }
            } else if (item.typename === "TextFrame") {
                if (item.textRange && item.textRange.characters && item.textRange.characters.length > 0) {
                    var fc = item.textRange.characters[0].characterAttributes.fillColor;
                    addColorOrGradientStops(fc, colors);
                }
            }
        }
    }

    function addColorOrGradientStops(fc, colors) {
        if (!fc) return;
        if (fc.typename === "GradientColor") {
            try {
                var stops = fc.gradient.gradientStops;
                for (var s = 0; s < stops.length; s++) {
                    colors.push(stops[s].color);
                }
            } catch(e) {}
        } else if (fc.typename !== "NoColor" && fc.typename !== "PatternColor") {
            colors.push(fc);
        }
    }

    function removeDuplicateColors(colors) {
        var unique = [];
        for (var i = 0; i < colors.length; i++) {
            var isDup = false;
            for (var j = 0; j < unique.length; j++) {
                if (compareColors(colors[i], unique[j])) {
                    isDup = true; break;
                }
            }
            if (!isDup && colors[i].typename !== "NoColor" && colors[i].typename !== "PatternColor") unique.push(colors[i]);
        }
        return unique;
    }

    function compareColors(c1, c2) {
        if (c1.typename === "SpotColor" && c2.typename === "SpotColor") {
            return (c1.spot.name === c2.spot.name && Math.abs(c1.tint - c2.tint) < 0.5);
        }
        if (c1.typename === "SpotColor" || c2.typename === "SpotColor") {
            return false;
        }
        
        var rgb1 = getColorRGB(c1);
        var rgb2 = getColorRGB(c2);
        return (Math.abs(rgb1.r - rgb2.r) <= 2 && Math.abs(rgb1.g - rgb2.g) <= 2 && Math.abs(rgb1.b - rgb2.b) <= 2);
    }

    function getColorRGB(colorObj) {
        var r = 0, g = 0, b = 0;
        
        var extract = function(co) {
            if (co.typename === "CMYKColor") {
                var cy = co.cyan, mg = co.magenta, y = co.yellow, k = co.black;
                r = 255*(1-cy/100)*(1-k/100);
                g = 255*(1-mg/100)*(1-k/100);
                b = 255*(1-y/100)*(1-k/100);
            } else if (co.typename === "RGBColor") {
                r = co.red; g = co.green; b = co.blue;
            } else if (co.typename === "GrayColor") {
                r = g = b = 255 - (co.gray/100)*255;
            } else if (co.typename === "SpotColor") {
                extract(co.spot.color);
                var t = co.tint / 100;
                r = 255 - (255 - r) * t;
                g = 255 - (255 - g) * t;
                b = 255 - (255 - b) * t;
            } else if (co.typename === "LabColor") {
                var yL = (co.l + 16) / 116;
                var xL = co.a / 500 + yL;
                var zL = yL - co.b / 200;
                
                var xVal = (Math.pow(xL, 3) > 0.008856) ? Math.pow(xL, 3) : (xL - 16 / 116) / 7.787;
                var yVal = (Math.pow(yL, 3) > 0.008856) ? Math.pow(yL, 3) : (yL - 16 / 116) / 7.787;
                var zVal = (Math.pow(zL, 3) > 0.008856) ? Math.pow(zL, 3) : (zL - 16 / 116) / 7.787;
                
                var X = xVal * 95.047;
                var Y = yVal * 100.00;
                var Z = zVal * 108.883;
                
                var rW = X *  3.2406 + Y * -1.5372 + Z * -0.4986;
                var gW = X * -0.9689 + Y *  1.8758 + Z *  0.0415;
                var bW = X *  0.0557 + Y * -0.2040 + Z *  1.0570;
                
                var clip = function(val) { return Math.max(0, Math.min(255, val)); };
                var adjust = function(colVal) {
                    var c = colVal / 100;
                    return c > 0.0031308 ? (1.055 * Math.pow(c, 1 / 2.4) - 0.055) : (12.92 * c);
                };
                
                r = clip(adjust(rW) * 255);
                g = clip(adjust(gW) * 255);
                b = clip(adjust(bW) * 255);
            }
        };
        
        extract(colorObj);
        return { r: r, g: g, b: b };
    }

    function getColorData(c) {
        var r = 0, g = 0, b = 0;
        var cy = 0, mg = 0, y = 0, k = 0;
        var spotName = null;
        
        var extract = function(colorObj) {
            if (colorObj.typename === "CMYKColor") {
                cy = colorObj.cyan; mg = colorObj.magenta; y = colorObj.yellow; k = colorObj.black;
                r = 255*(1-cy/100)*(1-k/100);
                g = 255*(1-mg/100)*(1-k/100);
                b = 255*(1-y/100)*(1-k/100);
            } else if (colorObj.typename === "RGBColor") {
                r = colorObj.red; g = colorObj.green; b = colorObj.blue;
                var c1 = 1 - (r/255), m1 = 1 - (g/255), ye1 = 1 - (b/255);
                k = Math.min(c1, Math.min(m1, ye1));
                if (k == 1) { cy = 0; mg = 0; y = 0; k = 100; }
                else { cy = (c1-k)/(1-k)*100; mg = (m1-k)/(1-k)*100; y = (ye1-k)/(1-k)*100; k = k*100; }
            } else if (colorObj.typename === "GrayColor") {
                r = g = b = 255 - (colorObj.gray/100)*255;
                cy = mg = y = 0; k = colorObj.gray;
            } else if (colorObj.typename === "SpotColor") {
                spotName = colorObj.spot.name;
                if (colorObj.tint !== 100) {
                    spotName += " (" + Math.round(colorObj.tint) + "%)";
                }
                extract(colorObj.spot.color);
                var t = colorObj.tint / 100;
                cy = cy * t;
                mg = mg * t;
                y = y * t;
                k = k * t;
                r = 255 - (255 - r) * t;
                g = 255 - (255 - g) * t;
                b = 255 - (255 - b) * t;
            } else if (colorObj.typename === "LabColor") {
                var yL = (colorObj.l + 16) / 116;
                var xL = colorObj.a / 500 + yL;
                var zL = yL - colorObj.b / 200;
                
                var xVal = (Math.pow(xL, 3) > 0.008856) ? Math.pow(xL, 3) : (xL - 16 / 116) / 7.787;
                var yVal = (Math.pow(yL, 3) > 0.008856) ? Math.pow(yL, 3) : (yL - 16 / 116) / 7.787;
                var zVal = (Math.pow(zL, 3) > 0.008856) ? Math.pow(zL, 3) : (zL - 16 / 116) / 7.787;
                
                var X = xVal * 95.047;
                var Y = yVal * 100.00;
                var Z = zVal * 108.883;
                
                var rW = X *  3.2406 + Y * -1.5372 + Z * -0.4986;
                var gW = X * -0.9689 + Y *  1.8758 + Z *  0.0415;
                var bW = X *  0.0557 + Y * -0.2040 + Z *  1.0570;
                
                var clip = function(val) { return Math.max(0, Math.min(255, val)); };
                var adjust = function(colVal) {
                    var c = colVal / 100;
                    return c > 0.0031308 ? (1.055 * Math.pow(c, 1 / 2.4) - 0.055) : (12.92 * c);
                };
                
                r = clip(adjust(rW) * 255);
                g = clip(adjust(gW) * 255);
                b = clip(adjust(bW) * 255);
                
                var c1 = 1 - (r/255), m1 = 1 - (g/255), ye1 = 1 - (b/255);
                k = Math.min(c1, Math.min(m1, ye1));
                if (k == 1) { cy = 0; mg = 0; y = 0; k = 100; }
                else { cy = (c1-k)/(1-k)*100; mg = (m1-k)/(1-k)*100; y = (ye1-k)/(1-k)*100; k = k*100; }
            }
        };
        
        extract(c);
        
        var toH = function(val) { var h = Math.floor(Math.max(0, Math.min(255, val))).toString(16); return h.length==1?"0"+h:h; };
        var hex = (toH(r) + toH(g) + toH(b)).toUpperCase();
        
        return {
            cmyk: "CMYK: " + Math.round(cy) + ", " + Math.round(mg) + ", " + Math.round(y) + ", " + Math.round(k),
            rgb: "RGB: " + Math.round(r) + ", " + Math.round(g) + ", " + Math.round(b),
            hex: "HEX: #" + hex,
            pms: spotName ? "PMS: " + spotName : "PMS: [Manual Match]"
        };
    }

    function drawColorCard(parentGroup, doc, color, x, y) {
        try {
            var cardGroup = parentGroup.groupItems.add();
            
            var rect = cardGroup.pathItems.rectangle(y, x, 60, 60);
            rect.fillColor = color;
            rect.stroked = true; rect.strokeWidth = 0.5; rect.strokeColor = CONFIG.COLORS.LABEL;

            var vals = getColorData(color);
            var str = vals.cmyk + "\n" + vals.rgb + "\n" + vals.hex + "\n" + vals.pms;

            var txt = cardGroup.textFrames.add();
            txt.contents = str;
            txt.position = [x + 70, y - 8];
            txt.textRange.size = 10;
            txt.textRange.leading = 14;
            txt.textRange.characterAttributes.fillColor = CONFIG.COLORS.LABEL;
            try { txt.textRange.characterAttributes.textFont = app.textFonts.getByName("ArialMT"); } catch(e) {
                try { txt.textRange.characterAttributes.textFont = app.textFonts[0]; } catch(e2) {}
            }
        } catch(e) {} // Skip any single card that fails
    }

    // --- Module: Typography ---
    function handleTypographyMetadata(selection, doc, bounds, abRect, options, suffix) {
        var layer = null;
        try {
            layer = getOrCreateLayer(doc, "TYPOGRAPHY_METADATA" + suffix, selection);
            var group = layer.groupItems.add(); group.name = "CUSTOMIZATION_TAGS";

            var boxW = 350;
            var boxH = 120;
            var targetX = abRect[2] - 50 - boxW;
            var targetY = abRect[3] + 50 + boxH;

            var bgBox = group.pathItems.rectangle(targetY, targetX, boxW, boxH);
            bgBox.filled = true;
            bgBox.fillColor = makeWhiteColor(doc);
            bgBox.stroked = true; bgBox.strokeWidth = 1; bgBox.strokeColor = CONFIG.COLORS.CYAN;

            var textPath = group.pathItems.rectangle(targetY - 15, targetX + 15, boxW - 30, boxH - 30);
            var info = group.textFrames.areaText(textPath);
            var fontName = options.fontName || "[Not Specified]";
            var fontNotes = options.fontNotes || "[No Custom Notes]";
            info.contents = "TYPEFACE METADATA\n\nFont Family:\n" + fontName + "\n\nCraftsmanship Notes:\n" + fontNotes;
            info.textRange.size = 11;
            info.textRange.leading = 14;
            info.textRange.characterAttributes.fillColor = CONFIG.COLORS.LABEL;
            try { info.textRange.characterAttributes.textFont = app.textFonts.getByName("ArialMT"); } catch(e) {
                try { info.textRange.characterAttributes.textFont = app.textFonts[0]; } catch(e2) {}
            }
        } catch(e) {
            alert("Typography module error: " + e.message);
        }
        return layer;
    }

    // --- Helpers ---
    function getOrCreateLayer(doc, name, selection) {
        var l;
        try { 
            l = doc.layers.getByName(name); 
            l.locked = false;
            l.visible = true;
            
            var safeItems = [];
            if (selection) {
                for (var s = 0; s < selection.length; s++) {
                    var p = selection[s];
                    while (p && p.typename !== 'Document') {
                        if (p.typename === 'Layer' && p.name === name) {
                            safeItems.push(selection[s]);
                            break;
                        }
                        p = p.parent;
                    }
                }
            }
            
            var preserveMap = {};
            for (var k = 0; k < safeItems.length; k++) {
                preserveMap[safeItems[k].uuid || safeItems[k].name] = true;
            }
            
            for (var i = l.pageItems.length - 1; i >= 0; i--) {
                var item = l.pageItems[i];
                if (!preserveMap[item.uuid || item.name]) {
                    item.locked = false; // Unlock the item before removing it to prevent "Target layer cannot be modified"
                    item.remove();
                }
            }
        } catch (e) { 
            l = doc.layers.add(); 
            l.name = name; 
        }
        l.locked = false;
        l.visible = true;
        return l;
    }

    function prepareActiveLayer(doc) {
        try {
            var safeLayer = null;
            for (var k = doc.layers.length - 1; k >= 0; k--) {
                var layer = doc.layers[k];
                var lName = layer.name;
                if (!layer.locked && layer.visible &&
                    lName.indexOf("CONSTRUCTION_LAYER") !== 0 &&
                    lName.indexOf("COLOR_DNA") !== 0 &&
                    lName.indexOf("TYPOGRAPHY_METADATA") !== 0 &&
                    lName.indexOf("PRESENTATION_BG") !== 0) {
                    safeLayer = layer;
                    break;
                }
            }
            if (!safeLayer) {
                for (var k = 0; k < doc.layers.length; k++) {
                    if (!doc.layers[k].locked && doc.layers[k].visible) {
                        safeLayer = doc.layers[k];
                        break;
                    }
                }
            }
            if (!safeLayer && doc.layers.length > 0) {
                doc.layers[0].locked = false;
                doc.layers[0].visible = true;
                safeLayer = doc.layers[0];
            }
            if (safeLayer) {
                doc.activeLayer = safeLayer;
            }
        } catch(e) {}
    }

    function getSelectionBounds(sel) {
        var l = Infinity, t = -Infinity, r = -Infinity, b = Infinity;
        var validItem = false;
        for (var i = 0; i < sel.length; i++) {
            var item = sel[i];
            if (item.hidden || item.guides) continue; // Skip hidden and guide paths
            var vb = item.visibleBounds;
            if (vb[0] < l) l = vb[0];
            if (vb[1] > t) t = vb[1];
            if (vb[2] > r) r = vb[2];
            if (vb[3] < b) b = vb[3];
            validItem = true;
        }
        if (!validItem) return { left: 0, top: 0, right: 100, bottom: -100, width: 100, height: 100 };
        return { left: l, top: t, right: r, bottom: b, width: r - l, height: t - b };
    }

    main();
})();
