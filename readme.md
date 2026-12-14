# Mitraphix Logo Blueprint - Professional Edition (v2.0 Pro) 🚀

[![Download v2.0.0](https://img.shields.io/badge/Download-v2.0.0--Stable-blue?style=for-the-badge&logo=gitlab)](https://gitlab.com/mitraphix/mitraphix-logo-blueprint/-/releases)

A professional-grade Adobe Illustrator ExtendScript designed to instantly generate comprehensive, studio-grade construction sheets, geometric grids, and metadata specifications for vector logos.

> 🚀 **[Click Here to Download the Latest Script from GitLab Releases](https://gitlab.com/mitraphix/mitraphix-logo-blueprint/-/releases)**

## 🎬 Video Demonstration

[![Mitraphix Logo Blueprint Video Demonstration](https://img.youtube.com/vi/Nz-PfDUujXM/hqdefault.jpg)](https://youtu.be/Nz-PfDUujXM)

Click the thumbnail above to watch the demonstration on YouTube.

## 🖥️ Interface Preview

![Mitraphix Logo Blueprint Preview](screenshot.png)

---

## 🚀 Core Features

### 1. 📂 Flexible Document & Artboard Management
*   **Document Destination:** Choose whether to generate the spec sheet in the `Current Document` or a cleanly duplicated `New Document` (leaving your original untouched).
*   **Artboard Extension:** Non-destructively resize and extend the artboard to standard presentation sizes while automatically centering your logo.
*   **Sizing Presets:** Includes common industry presets such as `1920x1080 (16:9)`, `1600x1200 (4:3)`, `1080x1080 (Square)`, `A4 Landscape`, and full `Custom` W/H control.

### 2. 📐 Geometric Construction — Large Segment Priority Engine
*   **Curve Visualization:** Automatically detects the radius of Bezier curves and draws perfect construction circles to visualize the underlying geometry.
*   **Multi-Segment Ellipse Support:** When a circle has been split into multiple segments using the Scissors tool, Pathfinder, or ShapeBuilder, the engine intelligently identifies all pieces, sorts them by arc length (largest first), uses the largest segment's anchor points for a flawless 3-point circle calculation, and then absorbs all smaller cut pieces that belong to the same circle — preventing overlapping or duplicate rings.
*   **Skeletal Lines:** Explicitly draws and extends straight line segments into their own `STRAIGHT_LINES` group, mimicking professional drafting aesthetics.
*   **Intelligent Corner Reconstruction:** Analyzes paths and mathematically intersects straight segments to recreate perfectly sharp corner cross-hairs — even on modern squircular or slightly rounded corners.

### 3. 🎯 Advanced Bezier System
*   **Split Bezier Systems:** For multi-element layouts (icon + text), handles and anchor nodes are separated into distinct subgroups:
    *   `ICON_BEZIER_SYSTEM`: Anchor nodes and direction handles for the icon badge.
    *   `TEXT_BEZIER_SYSTEM`: Anchor nodes and direction handles for the outlined typography.
*   **Independent Controls:** Toggle "Draw Nodes" and "Draw Handles" independently.
*   **Custom Shapes & Sizes:** Choose between **Circle** or **Square** nodes, and define a custom node size directly in the UI.
*   **Dynamic Alignment:** Square nodes are mathematically rotated using trigonometry to align perfectly parallel to the handle trajectory line.
*   **Automated Empty Subgroup Pruning:** The script dynamically cleans up empty subgroups (e.g. if the user disabled nodes or handles in the dialog settings), keeping the Layers panel clean.

### 4. 📏 Proportion Anatomy & Symmetrical Grid System
*   **Dynamic Safe-Zone Unit ($X = G$):** When a logo contains both an icon and text, the script auto-calculates the visual gap ($G$). The safe-zone unit ($X$) is dynamically updated to equal the gap ($G$). This matches the outer safe-zone margins with the internal spacing, converting all margins, corner blocks, and separator channel blocks into identical $G \times G$ squares.
*   **Default Scale Fallback:** For standalone icons, the safe-zone unit gracefully defaults to $\text{Height} / 5$, producing uniform $X \times X$ corner blocks.
*   **Robust Layout Separation Engine:** Layout classification operates with a $12\text{pt}$ merge tolerance and a dual-axis gap comparison. 
    *   *Letter-Spacing Tolerance ($12\text{pt}$):* Groups adjacent letter shapes into unified word blocks, preventing letter spacing/tracking from being detected as layout gaps.
    *   *Dual-Axis Gap Comparison:* Evaluates both X-axis and Y-axis gaps, compares their widths, and splits along the axis with the **larger** overall gap width. This makes layout classification completely layout-agnostic and robust to extreme character-tracking.
*   **Mathematical Dashed Corners:** Uses a custom algorithm to perfectly align dashes to the corners and path ends of the rectilinear grid, bypassing Adobe's API limitations.

### 5. 🎨 Color DNA Extractor
*   **Auto-Extraction:** Scans the selected logo for all unique fill colors and generates a clean visual palette aligned to the bottom-left of the presentation board.
*   **Format Conversion:** Accurately calculates and prints CMYK, RGB, and HEX values for every color.
*   **Advanced Profile Support:** Gracefully handles and converts Spot Colors (Pantone) and Grayscale profiles without crashing.
*   **Color-Space Safe:** Fully compatible with both CMYK and RGB documents. All internal color objects are initialized dynamically based on the target document's color space to prevent silent color model conflicts.

### 6. 🔠 Presentation Specs & Typography Metadata
*   **Background Toggle:** Dedicated UI option to turn the off-white background and "LOGO CONSTRUCTION" title layer on or off completely.
*   **Customizable Tags:** Prompts the user to enter the Typeface Name and Craftsmanship/Modification notes before generating the board.
*   **Bounded Text:** Uses `AreaText` constraints to ensure long text never spills out of its designated text box, aligned neatly to the bottom-right of the board.

---

## 🛠️ Installation & Usage

### 🚀 Option 1: Via Mitraphix Script Launcher (Recommended)
The fastest, one-click way to launch and manage all your scripts without restarting Illustrator:
1. Open your **[Mitraphix Script Launcher](https://gitlab.com/mitraphix/mitraphix-script-launcher)**.
2. Add `MX_LogoBlueprint.jsx` to your active launcher list.
3. Click to run the script instantly!

### 📦 Option 2: Manual Installation
1. Save the main script code as `MX_LogoBlueprint.jsx`.
2. Place the file inside your Illustrator Scripts folder:
   * **Windows:** `C:\Program Files\Adobe\Adobe Illustrator [Version]\Presets\[Language]\Scripts`
   * **macOS:** `/Applications/Adobe Illustrator [Version]/Presets/[Language]/Scripts`
3. Restart Adobe Illustrator.
4. Access the script via **File > Scripts > MX_LogoBlueprint**.

---

## 💻 Cross-Platform Optimization

This script is natively optimized for a seamless, identical experience across both **Windows** and **macOS**:

*   **Unified ScriptUI Auto-Layout Engine:** Built with built-in height and width headroom to prevent font clipping, text overlap, or label truncation across different OS scaling environments. Column groups and dialog panels feature customized spacing to fit values fully without truncation, while keeping the main dialog width compact and free of negative space.
*   **Unified Preference Cache:** Natively targets the Illustrator preferences database via `getStringPreference` and `setStringPreference` to persist user settings seamlessly across platforms.
*   **Platform-Agile Core:** Relies strictly on native Adobe Illustrator API calls, ensuring robust performance without relying on platform-dependent folders or external shells.

---

## 🏗️ Architecture Notes

*   **Engine:** Adobe ExtendScript (ES3)
*   **Platform:** Mac & Windows Compatible
*   **Window Type:** Dialog (Modal)
*   **State Management:** Preview layers are safely removed upon cancellation (`Window.onClose`), ensuring active documents are never left cluttered with preview remnants.

---

## 🆕 What's New in Recent Updates

*   **Bulletproof Document Duplication:** The "New Document" workflow now uses robust cross-platform path normalization, guaranteeing reliable file copying and preventing duplicate file handle conflicts or Illustrator freezing (PARM errors).
*   **Safe Preview State Management:** Eliminated intermittent Illustrator crashes during preview generation. Replaced history-altering undo calls with direct, safe layer removal to maintain perfect COM object pointer integrity.
*   **Intelligent Object Tracking:** Implemented a failsafe selection recovery system to ensure your vector selections are never lost after closing the settings dialog.

---

## 💼 About Mitraphix Design

Mitraphix Design is committed to delivering high-quality visual communication and professional workflow solutions. Logo Blueprint was developed to bridge the gap between creative branding layouts and technical pixel-perfect precision.

**Founder & Developer:** Suman Mitra  
**Brand:** Mitraphix Design  
**Official Repository:** [GitLab Profile](https://gitlab.com/mitraphix)

---

## ❤️ Support the Project

If **Mitraphix Logo Blueprint** saves you time and speeds up your workflow, consider supporting its development! Your contributions help me keep the project open-source and bring new features.

[![PayPal Donate](https://img.shields.io/badge/PayPal-Donate-00457C?style=for-the-badge&logo=paypal&logoColor=white)](https://paypal.me/mitraphix)

---
Copyright (c) 2026 Mitraphix Design. All rights reserved.
