---
name: Stardew Farm
description: A working farm journal in the original Stardew Valley visual world, by day and by night.
colors:
  day-action: "#426329"
  day-action-hover: "#34531f"
  day-on-action: "#fff1c7"
  day-parchment: "#ffe3a8"
  day-canvas: "#f2cc87"
  day-field: "#fff0c8"
  day-ink: "#4d2d20"
  day-secondary-ink: "#735036"
  day-frame: "#86502d"
  day-frame-highlight: "#f8d589"
  day-focus: "#235e89"
  day-plan: "#edc17b"
  night-action: "#c5da8d"
  night-action-hover: "#d6e7a6"
  night-on-action: "#223322"
  night-parchment: "#28334e"
  night-canvas: "#1b253b"
  night-field: "#172238"
  night-ink: "#ffebc2"
  night-secondary-ink: "#c9bea5"
  night-frame: "#96744f"
  night-frame-highlight: "#65718c"
  night-focus: "#ffdb85"
  night-plan: "#34415d"
typography:
  display:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "40px"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "0"
  headline:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "36px"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "0"
  title:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "28px"
    fontWeight: 650
    lineHeight: 1.1
  body:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1.15
  copy:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "23px"
    lineHeight: 1.2
  caption:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "20px"
    lineHeight: 1.15
  label:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "18px"
    fontWeight: 650
    letterSpacing: "0"
  result:
    fontFamily: '"Stardew Valley", "Segoe UI", sans-serif'
    fontSize: "48px"
    letterSpacing: "0"
rounded:
  xs: "2px"
  sm: "3px"
  md: "4px"
spacing:
  tight: "8px"
  control-gap: "12px"
  compact: "16px"
  card: "18px"
  group: "20px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.day-action}"
    textColor: "{colors.day-on-action}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.day-action-hover}"
  button-primary-dark:
    backgroundColor: "{colors.night-action}"
    textColor: "{colors.night-on-action}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  button-primary-dark-hover:
    backgroundColor: "{colors.night-action-hover}"
  button-ghost:
    backgroundColor: "{colors.day-parchment}"
    textColor: "{colors.day-ink}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  button-danger:
    rounded: "{rounded.sm}"
    padding: "8px 14px"
  input:
    backgroundColor: "{colors.day-field}"
    textColor: "{colors.day-ink}"
    rounded: "{rounded.sm}"
    padding: "8px 10px"
  nav-item:
    textColor: "{colors.day-ink}"
    rounded: "{rounded.sm}"
    padding: "7px 4px"
  theme-picker:
    rounded: "{rounded.sm}"
    padding: "8px 10px"
  pill:
    rounded: "{rounded.xs}"
    padding: "3px 7px"
  card:
    backgroundColor: "{colors.day-parchment}"
    textColor: "{colors.day-ink}"
    rounded: "{rounded.md}"
    padding: "{spacing.card}"
---

# Design System: Stardew Farm

## Overview

**Creative North Star: "The Stardew Valley farm journal"**

The user chose the original game's visual world: local item sprites, game-derived Cyrillic glyphs, parchment, and pixel frames.
The day theme uses warm paper and brown ink. The night theme uses blue surfaces and warm, pale text.

This is a working application with compact navigation, labeled controls, and visible calculation results.
The game materials give it character without replacing information or actions with decoration.

**Key Characteristics:**

- Original local game artwork with documented provenance.
- One pixel typeface, sized for its small source glyphs.
- Semantic day and night colors across every screen.
- Framed working surfaces and tactile controls.
- Short Russian labels and clear distinctions between forecast and recorded stock.

The implementation sources are `src/styles/themes.css`, then `src/styles/game.css`, loaded after `src/styles/global.css`.
The later styles define the current visual system. Earlier overridden values are not alternative design tokens.

## Colors

Warm parchment and wood become a blue night palette while meaning and component structure stay consistent.

### Primary

- **Day leaf action:** `day-action`, `day-action-hover`, and `day-on-action` identify the main action.
- **Night leaf action:** `night-action`, `night-action-hover`, and `night-on-action` keep the same role with pale green and dark ink.

### Secondary

- **Day sky focus:** `day-focus` makes keyboard focus visible against warm surfaces.
- **Night golden focus:** `night-focus` separates focus from blue surfaces and green actions.
- Status colors retain leaf, sun, berry, and sky roles for success, warning, danger, and information.
- Seasonal badges use their paired `--color-{season}-bg` and `--color-{season}-fg` properties. Greenhouse uses `any`.

### Neutral

- **Parchment:** the day/night parchment tokens are the shared card, navigation, and dialog surface.
- **Canvas:** the canvas tokens distinguish the workspace from cards.
- **Inset field:** the field tokens identify editable areas.
- **Ink:** primary and secondary ink tokens separate values from supporting information.
- **Wood frame:** frame and frame-highlight tokens create crisp edges. The original outer frame remains a raster asset.
- **Plan surface:** the plan tokens emphasize plan headers and calculation results without changing their semantic status.

### Named Rules

**The Semantic Theme Rule.** Components consume semantic CSS properties; theme changes replace values, not component markup.

**The Visible State Rule.** Pair status color with a label, number, icon, or accessible state.

## Typography

**Display Font:** Stardew Valley, with Segoe UI and sans-serif fallbacks.
**Body Font:** the same local web font.
**Numeric Font:** the same game font, with the existing numeric utility for aligned values.

The WOFF2 is a web conversion of game-derived ASCII and Cyrillic glyphs, not an untouched game font file.
Source details and exclusions are recorded in `ASSET_CREDITS.md`. Font synthesis is disabled.

### Hierarchy

- **Display:** screen titles; the desktop token reduces to (36px) on phones.
- **Headline:** secondary page headings.
- **Title:** section headings; plan titles and crop names use (30px), reducing where needed on phones.
- **Body:** default text and editable fields. General explanatory copy uses the `copy` role.
- **Caption:** supporting values; table headings and calendar labels use (19px).
- **Label:** short field labels and compact badges; no forced uppercase or expanded tracking.
- **Result:** the calculator's main amount. Farm KPIs use (34px), or (32px) on phones.

**The Pixel Legibility Rule.** Size by the rendered glyphs, not conventional UI font numbers; do not restore the old tiny captions.

## Layout

The desktop shell is centered with a maximum width of (1680px), (20px) outer margin, and (20px) horizontal padding.
Its navigation column is (230px), followed by a flexible workspace with an (18px) gap.
The workspace uses a (64px) top bar and content padding of (24px 22px).

At widths up to (1200px), navigation becomes (214px) and the shell gap becomes (14px).
The farm manager places (280px) settings beside the result; this reduces to (250px) before collapsing.
At widths up to (1100px), manager, calculator, and budget use one column. Settings open through a labeled button.

At widths up to (767px), the workspace fills the screen and navigation becomes a (270px) drawer.
The drawer is limited to the viewport minus (40px). Main content uses (23px 12px) padding.
The full-page outer frame is removed on phones, preserving space for controls and results.
Below (500px), the breadcrumb is hidden to preserve the date and actions.
Below (380px), manager tabs use two columns and the plan action moves beneath its heading.

Common spacing steps are recorded in the frontmatter. Controls remain at least (46px) high, with compact buttons at (42px).
Table overflow belongs inside its own wrapper; the page itself must fit the viewport.

## Elevation & Depth

Depth comes from the original wooden menu border, opaque themed surfaces, inset highlights, and a small button edge.
The panorama stays outside the working surfaces and receives a theme tint.
Cards do not lift on hover. Dialogs use a translucent backdrop without blur.

### Shadow Vocabulary

- **Card inset:** `inset 0 0 0 2px var(--color-frame-light)` outlines the inner edge.
- **Field inset:** `inset 0 2px 0 var(--color-border)` recesses editable controls.
- **Button edge:** `inset 0 2px 0 #ffffff29, 0 2px 0 var(--color-frame)` creates tactile depth.
- **Pressed button:** `inset 0 1px 0 #ffffff19` accompanies a downward movement of (2px).
- **Dialog:** `0 12px 40px #00000045` separates an open dialog from the workspace.

**The Game Material Rule.** Wood frames, pixel edges, and small offset control shadows belong to the user-selected game world.

## Shapes

The application uses nearly square corners: small badges and calendar cells use the extra-small radius; controls use the small radius.
Cards use the medium radius. These values replace the old large rounded-card scale.

The outer shell and dialogs use the original menu-border PNG as a nine-slice border with (15px) slices and a square silhouette.
Working cards and controls use (2px) borders. Pixel sprites retain their aspect ratio and use pixelated rendering.

## Components

### Buttons

Tactile, labeled controls with a crisp edge.
Primary buttons use the action pair; ghost and primary-light buttons use the surface and text pair.
Danger uses the danger background and foreground. Disabled buttons lose their edge shadow and cannot move.
Small buttons use (21px) type; regular buttons use (23px); large buttons use (25px).
Hover changes background. Press moves the control down (2px). Keyboard focus uses a (3px) outline with (3px) offset.

### Chips

Compact labels pair color with text. Standard pills use (18px) type, with (20px) for the medium size.
SeasonBadge adds the original seasonal sprite; greenhouse uses its original greenhouse sprite.
These labels are not substitutes for buttons.

### Cards / Containers

Cards group related inputs, actions, or results using the parchment surface, framed edge, and inset highlight.
Standard padding is the card spacing token; compact cards use the compact token.
The planting plan uses a distinct header and divided rows rather than additional nested cards.

### Inputs / Fields

Editable controls use inset field surfaces, visible linked labels, and (24px) type on desktop and phone.
Invalid controls use the danger border. Disabled fields use the secondary surface.
CropSelect preserves the native select, adding a decorative selected crop sprite beside the value.
Hints and errors remain associated with the native field; the sprite is hidden when the description layout requires it.

### Navigation

Desktop navigation uses a framed sidebar, original item sprites, (22px) labels, and a visible selected border and fill.
The active page exposes `aria-current`. Phone navigation opens a drawer with focus containment and an explicit close action.
ThemePicker offers system, light, and dark choices. The top-bar action switches directly between light and dark.
Theme preference persists under its own key and does not change farm saves.

### Original Game Assets

GameIcon resolves IDs through the shared local asset registry and respects Vite's base path.
Use an empty alternative when adjacent text already names the item; otherwise provide a label.
Keep decoded source pixels, transparency, and aspect ratios intact. The logo keeps its original wide proportions.
Asset origins, source hashes, shipping hashes, and embedded provenance are recorded in `ASSET_CREDITS.md` and `sources.json`.

### Motion

State feedback stays brief: buttons and fields transition for (150ms); tabs and calendar states for (120ms).
Dialogs reveal over (160ms) using `var(--ease-ui)`, with opacity and a (5px) vertical offset.
The mobile drawer moves over (200ms) using the same easing. Screens themselves appear without entrance animation.
Loading spinners are reserved for active work. Reduced-motion preference disables animations and transitions.

## Do's and Don'ts

### Do:

- **Do** use the shared semantic theme properties in both themes.
- **Do** use original local sprites through GameIcon and preserve their pixels.
- **Do** retain the game-derived Cyrillic font and its readable size ramp.
- **Do** give controls visible labels, clear focus, and adequate touch targets.
- **Do** keep calculations, costs, dates, and actions visually connected.
- **Do** distinguish forecast values from recorded stock.

### Don't:

- **Don't** restore the superseded Georgia, tiny-caption, or large-radius styling.
- **Don't** replace available item sprites with emoji.
- **Don't** add explanatory or decorative blocks without an action or useful result.
- **Don't** add arbitrary colors that bypass the day/night semantic pairs.
- **Don't** distort game artwork or use it behind readable working content.
